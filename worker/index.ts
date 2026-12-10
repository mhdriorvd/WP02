import type { Env } from './env';
import { applySecurityHeaders, describeError, imageBaseFrom, jsonResponse } from './lib/http';
import { isHtmlResponse, rewriteHtml } from './lib/html';
import { handleStatus } from './routes/status';
import { handleLogin, handleLogout } from './routes/auth';
import { handleGetContent, handleSaveContent } from './routes/content';
import { handleUpload } from './routes/upload';
import { handleMediaDelete, handleMediaList } from './routes/media';
import { handleReset } from './routes/reset';
import { handleHistoryList, handleHistoryVersion } from './routes/history';
import { UPLOAD_PATH_PREFIX, handleUploadedImage } from './routes/images';

type Handler = (request: Request, env: Env, ctx: ExecutionContext) => Promise<Response>;
/** Handler rute dengan satu segmen dinamis di akhir path (`param`, masih ter-encode seperti di URL). */
type ParamHandler = (request: Request, env: Env, param: string) => Promise<Response>;

/** Rute CMS: path → (method → handler). `HEAD` otomatis dilayani oleh handler `GET`. */
const CMS_ROUTES = new Map<string, ReadonlyMap<string, Handler>>([
  ['/api/cms/status', new Map<string, Handler>([['GET', handleStatus]])],
  ['/api/cms/auth', new Map<string, Handler>([['POST', handleLogin]])],
  ['/api/cms/logout', new Map<string, Handler>([['POST', handleLogout]])],
  [
    '/api/cms/content',
    new Map<string, Handler>([
      ['GET', handleGetContent],
      ['POST', handleSaveContent],
    ]),
  ],
  ['/api/cms/upload', new Map<string, Handler>([['POST', handleUpload]])],
  ['/api/cms/media', new Map<string, Handler>([['GET', handleMediaList]])],
  ['/api/cms/media/delete', new Map<string, Handler>([['POST', handleMediaDelete]])],
  ['/api/cms/reset', new Map<string, Handler>([['POST', handleReset]])],
  ['/api/cms/history', new Map<string, Handler>([['GET', handleHistoryList]])],
]);

/**
 * Rute CMS berprefix: `prefix + param`, dengan `param` satu segmen tidak kosong (tanpa `/`). Method dipilih lewat
 * `dispatch` yang sama, jadi 405 + `Allow` dan HEAD lewat GET tetap berlaku.
 */
const CMS_PARAM_ROUTES = new Map<string, ReadonlyMap<string, ParamHandler>>([
  ['/api/cms/history/', new Map<string, ParamHandler>([['GET', handleHistoryVersion]])],
]);

/** `/content.json` ada di `run_worker_first`: konten aktif (R2, starter, atau seed), sama dengan GET `/api/cms/content`. */
const CONTENT_JSON_PATH = '/content.json';
const CONTENT_JSON_ROUTE: ReadonlyMap<string, Handler> = new Map<string, Handler>([['GET', handleGetContent]]);

function isCmsPath(pathname: string): boolean {
  return pathname === '/api/cms' || pathname.startsWith('/api/cms/');
}

/** `/api/*` ada di `run_worker_first`; tanpa ini path API yang tidak dikenal jatuh ke fallback SPA (200 HTML). */
function isApiPath(pathname: string): boolean {
  return pathname === '/api' || pathname.startsWith('/api/');
}

/** Handler berprefix yang cocok dengan path, sudah diikat ke `param`-nya, atau `null`. */
function matchParamRoute(pathname: string): ReadonlyMap<string, Handler> | null {
  for (const [prefix, routes] of CMS_PARAM_ROUTES) {
    if (!pathname.startsWith(prefix)) continue;
    const param = pathname.slice(prefix.length);
    if (param === '' || param.includes('/')) return null;
    const bound = new Map<string, Handler>();
    for (const [method, handler] of routes) bound.set(method, (request, env) => handler(request, env, param));
    return bound;
  }
  return null;
}

async function routeCms(request: Request, env: Env, ctx: ExecutionContext, pathname: string): Promise<Response> {
  const methods = CMS_ROUTES.get(pathname) ?? matchParamRoute(pathname);
  if (!methods) return jsonResponse({ error: 'Endpoint CMS tidak dikenal.' }, 404);
  return dispatch(methods, request, env, ctx);
}

/** Pilih handler menurut method: 405 + `Allow` bila tidak ada, `HEAD` lewat handler `GET` tanpa body. */
async function dispatch(
  methods: ReadonlyMap<string, Handler>,
  request: Request,
  env: Env,
  ctx: ExecutionContext,
): Promise<Response> {
  const isHead = request.method === 'HEAD';
  const handler = methods.get(isHead ? 'GET' : request.method);
  if (!handler) {
    const allow = [...methods.keys()];
    if (methods.has('GET')) allow.push('HEAD');
    return jsonResponse({ error: 'Metode tidak didukung untuk endpoint ini.' }, 405, { Allow: allow.join(', ') });
  }
  const response = await handler(request, env, ctx);
  if (!isHead) return response;
  // Body yang tidak dikirim (bisa stream R2) dibatalkan, bukan dibiarkan menggantung.
  await response.body?.cancel();
  return new Response(null, { status: response.status, statusText: response.statusText, headers: response.headers });
}

/** Salin respons dan pasang header keamanan; header respons dari binding bisa immutable. */
function withSecurityHeaders(response: Response, imageBaseUrl: string): Response {
  const headers = new Headers(response.headers);
  applySecurityHeaders(headers, imageBaseUrl);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

/**
 * Header permintaan yang bisa membuat ASSETS menjawab 304, 206, atau 412. HTML yang ditulis ulang berubah bersama
 * konten di R2, bukan bersama aset, jadi ASSETS tidak boleh memutuskan bahwa salinan browser masih segar.
 */
const CONDITIONAL_HEADERS = ['If-None-Match', 'If-Modified-Since', 'If-Match', 'If-Unmodified-Since', 'If-Range', 'Range'];
const HAS_FILE_EXTENSION = /\.[a-z0-9]+$/i;

/**
 * Salinan GET/HEAD tanpa header kondisional dan `Range`, untuk `pathname` lain bila diberikan (tanpa query).
 * `redirect: 'manual'`: 3xx dari ASSETS (misalnya `/index.html` → `/`) diteruskan ke browser, tidak diikuti di sini.
 */
function assetRequest(request: Request, pathname?: string): Request {
  const headers = new Headers(request.headers);
  for (const name of CONDITIONAL_HEADERS) headers.delete(name);
  const url = pathname === undefined ? request.url : new URL(pathname, request.url).href;
  return new Request(url, { method: request.method, headers, redirect: 'manual' });
}

/**
 * Aset statis untuk rute `run_worker_first` yang tersisa: `/`, `/index.html`, `/admin`, dan `/admin/*`. Pola SPA
 * WP01: navigasi tanpa ekstensi file yang 404 dijawab dengan index.html (diambil lewat `/`, karena ASSETS
 * mengalihkan `/index.html` ke `/`). Respons 200 `text/html` ditulis ulang oleh `rewriteHtml`; respons lain
 * diteruskan apa adanya plus header keamanan. Header kondisional selalu dibuang: di produksi hanya rute HTML di
 * atas yang sampai di sini, jadi aset lain tidak kehilangan 304.
 */
async function serveAsset(request: Request, env: Env): Promise<Response> {
  const imageBase = imageBaseFrom(env);
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return withSecurityHeaders(await env.ASSETS.fetch(request), imageBase);
  }
  let response = await env.ASSETS.fetch(assetRequest(request));
  if (response.status === 404 && !HAS_FILE_EXTENSION.test(new URL(request.url).pathname)) {
    await response.body?.cancel();
    response = await env.ASSETS.fetch(assetRequest(request, '/'));
  }
  if (response.status !== 200 || !isHtmlResponse(response)) return withSecurityHeaders(response, imageBase);
  return rewriteHtml(response, request, env);
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const { pathname } = new URL(request.url);
    try {
      if (isCmsPath(pathname)) {
        return withSecurityHeaders(await routeCms(request, env, ctx, pathname), imageBaseFrom(env));
      }
      if (isApiPath(pathname)) {
        return withSecurityHeaders(jsonResponse({ error: 'Endpoint API tidak dikenal.' }, 404), imageBaseFrom(env));
      }
      if (pathname === CONTENT_JSON_PATH) {
        return withSecurityHeaders(await dispatch(CONTENT_JSON_ROUTE, request, env, ctx), imageBaseFrom(env));
      }
      // Semua path di bawah `/images/uploads/` dijawab di sini (404 bila bukan foto unggahan), tidak pernah
      // jatuh ke fallback SPA.
      if (pathname.startsWith(UPLOAD_PATH_PREFIX)) {
        return withSecurityHeaders(await handleUploadedImage(request, env, pathname), imageBaseFrom(env));
      }
      return await serveAsset(request, env);
    } catch (error) {
      console.error(JSON.stringify({ message: 'Unhandled error in fetch', path: pathname, error: describeError(error) }));
      return withSecurityHeaders(jsonResponse({ error: 'Terjadi kesalahan di server.' }, 500), '');
    }
  },
} satisfies ExportedHandler<Env>;
