import type { Env } from './env';
import { applySecurityHeaders, imageBaseFrom, jsonResponse } from './lib/http';
import { handleStatus } from './routes/status';
import { handleLogin, handleLogout } from './routes/auth';
import { handleGetContent, handleSaveContent } from './routes/content';
import { handleUpload } from './routes/upload';

type Handler = (request: Request, env: Env, ctx: ExecutionContext) => Promise<Response>;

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
]);

/** `/content.json` ada di `run_worker_first`: konten aktif dari R2 (atau seed), sama dengan GET `/api/cms/content`. */
const CONTENT_JSON_PATH = '/content.json';
const CONTENT_JSON_ROUTE: ReadonlyMap<string, Handler> = new Map<string, Handler>([['GET', handleGetContent]]);

function isCmsPath(pathname: string): boolean {
  return pathname === '/api/cms' || pathname.startsWith('/api/cms/');
}

/** `/api/*` ada di `run_worker_first`; tanpa ini path API yang tidak dikenal jatuh ke fallback SPA (200 HTML). */
function isApiPath(pathname: string): boolean {
  return pathname === '/api' || pathname.startsWith('/api/');
}

async function routeCms(request: Request, env: Env, ctx: ExecutionContext, pathname: string): Promise<Response> {
  const methods = CMS_ROUTES.get(pathname);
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
  return new Response(null, { status: response.status, statusText: response.statusText, headers: response.headers });
}

/** Salin respons dan pasang header keamanan; header respons dari binding bisa immutable. */
function withSecurityHeaders(response: Response, imageBaseUrl: string): Response {
  const headers = new Headers(response.headers);
  applySecurityHeaders(headers, imageBaseUrl);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

/**
 * Aset statis (rute `run_worker_first` lain dan fallback SPA). Seam Task 9: respons `text/html` untuk `/`,
 * `/index.html`, `/admin`, dan `/admin/*` akan dilewatkan ke `rewriteHtml` di sini.
 */
async function serveAsset(request: Request, env: Env): Promise<Response> {
  return env.ASSETS.fetch(request);
}

function describeError(error: unknown): string {
  return error instanceof Error ? `${error.name}: ${error.message}` : 'Non-Error value thrown';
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
      return await serveAsset(request, env);
    } catch (error) {
      console.error(JSON.stringify({ message: 'Unhandled error in fetch', path: pathname, error: describeError(error) }));
      return withSecurityHeaders(jsonResponse({ error: 'Terjadi kesalahan di server.' }, 500), '');
    }
  },
} satisfies ExportedHandler<Env>;
