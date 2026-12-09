/// <reference types="vite/client" />
import { env } from 'cloudflare:workers';
import { createExecutionContext, waitOnExecutionContext } from 'cloudflare:test';
import worker from '../../worker/index';
import type { Env } from '../../worker/env';
import type { Photo, PortfolioContent } from '../../shared';
import seedJson from '../../public/content.json';

export const ORIGIN = 'https://site.test';
export const PASSCODE = 'test-passcode-123';

/** Kerangka HTML seperti index.html: semua tag meta yang ditulis ulang Worker (Task 9). */
export const INDEX_HTML = `<!doctype html>
<html lang="id">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="theme-color" content="#0E0E0E" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <title>Portfolio Fotografer</title>
    <meta name="description" content="" />
    <meta property="og:type" content="website" />
    <meta property="og:title" content="" />
    <meta property="og:description" content="" />
    <meta property="og:image" content="" />
    <meta property="og:image:alt" content="" />
    <meta property="og:url" content="" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="" />
    <meta name="twitter:description" content="" />
    <meta name="twitter:image" content="" />
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/assets/index.js"></script>
  </body>
</html>
`;

// public/content.json baru dibuat skrip demo (Task 4). Glob mengembalikan objek kosong bila
// file belum ada, sehingga /content.json di aset palsu menjadi 404 sampai saat itu.
const seedFiles = import.meta.glob<string>('../../public/content.json', {
  eager: true,
  query: '?raw',
  import: 'default',
});
const SEED_JSON: string | undefined = Object.values(seedFiles)[0];

/** ETag aset INDEX_HTML di `fakeAssets()`. */
export const INDEX_HTML_ETAG = '"asset-index-v1"';

/**
 * Pengganti binding ASSETS: `/` dan `/index.html` dari INDEX_HTML, `/content.json` dari public/. Seperti ASSETS
 * sungguhan, HTML membawa `ETag` dan menjawab 304 bila `If-None-Match` cocok.
 */
export function fakeAssets(): Fetcher {
  const fetchAsset = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const request = new Request(input, init);
    const { pathname } = new URL(request.url);
    if (pathname === '/' || pathname === '/index.html') {
      const headers = {
        'Content-Type': 'text/html; charset=utf-8',
        ETag: INDEX_HTML_ETAG,
        'Last-Modified': 'Wed, 09 Dec 2026 00:00:00 GMT',
      };
      if (request.headers.get('If-None-Match') === INDEX_HTML_ETAG) return new Response(null, { status: 304, headers });
      return new Response(request.method === 'HEAD' ? null : INDEX_HTML, { headers });
    }
    if (pathname === '/content.json' && SEED_JSON !== undefined) {
      return new Response(SEED_JSON, { headers: { 'Content-Type': 'application/json' } });
    }
    return new Response('Not found', { status: 404 });
  };
  return { fetch: fetchAsset } as unknown as Fetcher;
}

/** Salinan baru konten seed (`public/content.json`); aman diubah per tes. */
export function seedContent(): PortfolioContent {
  return structuredClone(seedJson) as PortfolioContent;
}

/** Hapus semua objek R2. Dipanggil lewat `beforeEach(resetBucket)` di setiap file tes Worker. */
export async function resetBucket(): Promise<void> {
  for (;;) {
    const page = await env.CMS_BUCKET.list();
    if (page.objects.length === 0) return;
    await env.CMS_BUCKET.delete(page.objects.map((o) => o.key));
  }
}

/** Panggil Worker langsung dengan env tes, ASSETS palsu, dan Origin otomatis untuk method selain GET. */
export async function call(path: string, init: RequestInit = {}, overrides: Partial<Env> = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  const method = (init.method ?? 'GET').toUpperCase();
  if (method !== 'GET' && !headers.has('Origin')) headers.set('Origin', ORIGIN);
  const request = new Request(ORIGIN + path, { ...init, headers });
  const testEnv: Env = { ...(env as Env), ASSETS: fakeAssets(), ...overrides };
  const ctx = createExecutionContext();
  const response = await worker.fetch(request, testEnv, ctx);
  await waitOnExecutionContext(ctx);
  return response;
}

/** Login dengan PASSCODE dan kembalikan cookie sesi dalam bentuk `name=value`. */
export async function login(): Promise<string> {
  const res = await call('/api/cms/auth', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ passcode: PASSCODE }),
  });
  const setCookie = res.headers.get('Set-Cookie');
  if (res.status !== 200 || !setCookie) throw new Error(`Login tes gagal: HTTP ${res.status}`);
  return setCookie.split(';')[0];
}

/**
 * Gambar palsu sepanjang `bytes` byte: header magic byte yang benar untuk `kind`, sisanya nol.
 * WebP: `RIFF` + ukuran (LE) + `WEBP`. JPEG: SOI + APP0 (`FF D8 FF E0`).
 */
export function fakeImage(kind: 'webp' | 'jpg', bytes: number): Uint8Array {
  const out = new Uint8Array(bytes);
  if (kind === 'webp') {
    out.set([0x52, 0x49, 0x46, 0x46], 0);
    new DataView(out.buffer).setUint32(4, Math.max(0, bytes - 8), true);
    out.set([0x57, 0x45, 0x42, 0x50], 8);
  } else {
    out.set([0xff, 0xd8, 0xff, 0xe0], 0);
  }
  return out;
}

/** Ukuran varian foto dari `uploadPhoto` (byte), supaya total per foto bisa diuji. */
export const UPLOADED_SIZES = { lg: 2000, md: 1000, sm: 500 } as const;

/** Unggah satu foto lewat rute upload sungguhan (Task 7) dan kembalikan `photo` dari respons. */
export async function uploadPhoto(ext: 'webp' | 'jpg' = 'webp'): Promise<Photo> {
  const form = new FormData();
  for (const v of ['lg', 'md', 'sm'] as const) form.set(v, new Blob([fakeImage(ext, UPLOADED_SIZES[v])]));
  for (const [k, v] of Object.entries({ ext, w: '2400', h: '1600', mdWidth: '1200', smWidth: '480', color: '#2B2622' })) form.set(k, v);
  const res = await call('/api/cms/upload', { method: 'POST', headers: { Cookie: await login() }, body: form });
  if (res.status !== 200) throw new Error(`Upload tes gagal: HTTP ${res.status}`);
  return ((await res.json()) as { photo: Photo }).photo;
}
