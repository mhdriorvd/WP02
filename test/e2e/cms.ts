// Server CMS palsu untuk e2e admin: semua `/api/cms/*` dijawab di browser lewat `page.route`, jadi tes tidak butuh
// passcode asli dan tidak menulis ke R2 lokal.
import type { Page, Route } from '@playwright/test';
import type { PortfolioContent } from '../../shared';
import { templateContent } from '../fixtures/content';

export type SaveReply = 'ok' | 401 | 409;

export interface MockCmsOptions {
  content?: PortfolioContent;
  authenticated?: boolean;
  writable?: boolean;
  /** Jawaban untuk tiap POST konten, berurutan; setelah habis selalu `'ok'`. */
  save?: SaveReply[];
  supportContact?: string;
}

export interface MockCms {
  /** Body semua POST, per jalur (`/api/cms/content`, `/api/cms/auth`, ...). */
  posts: { path: string; body: unknown }[];
  /** Konten terakhir yang berhasil disimpan. */
  content(): PortfolioContent;
  /** Body POST konten, berurutan (termasuk yang ditolak). */
  contentPosts(): PortfolioContent[];
  /** Body multipart unggahan (teks latin1), berurutan. Id foto ke-n adalah `ph-` + n dengan 12 digit. */
  uploadPosts(): string[];
}

const PASSCODE = 'passcode-tes';

export async function mockCms(page: Page, opts: MockCmsOptions = {}): Promise<MockCms> {
  let content = opts.content ?? templateContent();
  let version = 1;
  let authenticated = opts.authenticated ?? false;
  const saves = [...(opts.save ?? [])];
  const posts: MockCms['posts'] = [];
  let uploads = 0;

  const reply = (route: Route, status: number, body: unknown, headers: Record<string, string> = {}) =>
    route.fulfill({ status, contentType: 'application/json', headers, body: JSON.stringify(body) });
  const expired = (route: Route) =>
    reply(route, 401, { error: 'Your CMS session is invalid or has expired. Sign in again with the passcode.' });

  await page.route('**/api/cms/**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const method = request.method();
    if (method === 'POST') {
      const type = request.headers()['content-type'] ?? '';
      posts.push({
        path,
        body: type.includes('application/json') ? request.postDataJSON() : (request.postDataBuffer()?.toString('latin1') ?? ''),
      });
    }

    if (path === '/api/cms/status') {
      return reply(route, 200, {
        writable: opts.writable ?? true,
        authenticated,
        templateVersion: 'tes',
        supportContact: opts.supportContact ?? '',
        ...(opts.writable === false ? { missingConfig: ['CMS_PASSCODE'] } : {}),
      });
    }
    if (path === '/api/cms/auth') {
      const body = request.postDataJSON() as { passcode?: string };
      if (body.passcode !== PASSCODE) return reply(route, 401, { error: 'Wrong passcode.' });
      authenticated = true;
      return reply(route, 200, { ok: true });
    }
    if (path === '/api/cms/logout') {
      authenticated = false;
      return reply(route, 200, { ok: true });
    }
    if (!authenticated) return expired(route);

    if (path === '/api/cms/content' && method === 'GET') {
      return reply(route, 200, content, { 'X-Content-Etag': `"v${version}"` });
    }
    if (path === '/api/cms/content' && method === 'POST') {
      const next = saves.shift() ?? 'ok';
      if (next === 401) {
        authenticated = false;
        return expired(route);
      }
      if (next === 409) return reply(route, 409, { error: 'The content was changed somewhere else. Reload?' });
      content = request.postDataJSON() as PortfolioContent;
      version += 1;
      return reply(route, 200, { ok: true, etag: `"v${version}"` });
    }
    if (path === '/api/cms/media') {
      return reply(route, 200, {
        items: [],
        count: 0,
        totalBytes: 0,
        maxPhotos: 200,
        truncated: false,
        contentReadable: true,
        starterReadable: true,
      });
    }
    if (path === '/api/cms/media/delete') return reply(route, 200, { deleted: [], skipped: [] });
    if (path === '/api/cms/history') return reply(route, 200, { versions: [] });
    if (path.startsWith('/api/cms/history/')) return reply(route, 404, { error: 'History version not found.' });
    if (path === '/api/cms/reset') {
      version += 1;
      return reply(route, 200, { ok: true, etag: `"v${version}"` });
    }
    if (path === '/api/cms/upload') {
      const form = request.postDataBuffer()?.toString('latin1') ?? '';
      const field = (name: string) => new RegExp(`name="${name}"\\r\\n\\r\\n([^\\r]*)`).exec(form)?.[1] ?? '';
      uploads += 1;
      const id = `ph-${String(uploads).padStart(12, '0')}`;
      const w = Number(field('w'));
      return reply(route, 200, {
        ok: true,
        photo: {
          id,
          src: `/images/uploads/${id}`,
          ext: field('ext'),
          variants: { sm: Number(field('smWidth')), md: Number(field('mdWidth')), lg: w },
          w,
          h: Number(field('h')),
          color: field('color'),
          alt: '',
          caption: '',
          seriesId: null,
          inMarquee: false,
          focusX: 50,
          focusY: 50,
        },
      });
    }
    return reply(route, 404, { error: 'Tidak ditemukan.' });
  });

  return {
    posts,
    content: () => content,
    contentPosts: () =>
      posts.filter((p) => p.path === '/api/cms/content').map((p) => p.body as PortfolioContent),
    uploadPosts: () => posts.filter((p) => p.path === '/api/cms/upload').map((p) => p.body as string),
  };
}

export { PASSCODE };
