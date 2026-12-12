import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  deleteMedia,
  getStatus,
  loadContent,
  loadHistoryVersion,
  login,
  resetContent,
  saveContent,
  uploadPhoto,
} from '../../../src/admin/api';
import { templateContent } from '../../fixtures/content';

type Call = { url: string; init: RequestInit };

function stubFetch(respond: (url: string, init: RequestInit) => Response | Promise<Response>): Call[] {
  const calls: Call[] = [];
  vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
    calls.push({ url, init });
    return respond(url, init);
  });
  return calls;
}

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } });

afterEach(() => vi.unstubAllGlobals());

describe('CMS api client', () => {
  it('saveContent sends If-Match and the content as JSON', async () => {
    const calls = stubFetch(() => json({ ok: true, etag: '"v2"' }));
    const content = templateContent();
    const result = await saveContent(content, '"v1"');
    expect(result).toEqual({ ok: true, value: { etag: '"v2"' } });
    expect(calls[0].url).toBe('/api/cms/content');
    expect(calls[0].init.method).toBe('POST');
    expect(new Headers(calls[0].init.headers).get('If-Match')).toBe('"v1"');
    expect(new Headers(calls[0].init.headers).get('Content-Type')).toBe('application/json');
    expect(JSON.parse(String(calls[0].init.body))).toEqual(content);
  });

  it('maps HTTP failures to kinds with the server message', async () => {
    stubFetch(() => json({ error: 'The content was changed somewhere else. Reload?' }, 409));
    expect(await saveContent(templateContent(), '"v1"')).toEqual({
      ok: false,
      kind: 'conflict',
      message: 'The content was changed somewhere else. Reload?',
    });
    stubFetch(() => json({ error: 'Your CMS session is invalid.' }, 401));
    expect(await saveContent(templateContent(), '"v1"')).toMatchObject({ ok: false, kind: 'unauthorized' });
    stubFetch(() => json({ error: 'hero.tagline: must be at most 140 characters.' }, 422));
    expect(await saveContent(templateContent(), '"v1"')).toMatchObject({ ok: false, kind: 'invalid' });
    stubFetch(() => json({ error: 'Too many attempts.' }, 429));
    expect(await login('salah')).toMatchObject({ ok: false, kind: 'rateLimited', message: 'Too many attempts.' });
    stubFetch(() => json({ error: 'The CMS is not configured yet.' }, 503));
    expect(await login('x')).toMatchObject({ ok: false, kind: 'notConfigured' });
    stubFetch(() => new Response('oops', { status: 500 }));
    expect(await getStatus()).toMatchObject({ ok: false, kind: 'server' });
  });

  it('reports a network failure when fetch throws', async () => {
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('Failed to fetch');
    });
    expect(await getStatus()).toMatchObject({ ok: false, kind: 'network' });
  });

  it('loadContent reads the etag from X-Content-Etag', async () => {
    const content = templateContent();
    stubFetch(() => json(content, 200, { ETag: 'W/"weak"', 'X-Content-Etag': '"strong"' }));
    const result = await loadContent();
    expect(result.ok && result.value.etag).toBe('"strong"');
    expect(result.ok && result.value.content.meta.fullName).toBe(content.meta.fullName);
  });

  it('uploadPhoto sends the three variants and their numbers as multipart fields', async () => {
    const photo = templateContent().photos[0];
    const calls = stubFetch(() => json({ ok: true, photo }));
    const blob = (n: number) => new Blob([new Uint8Array(n)], { type: 'image/webp' });
    const result = await uploadPhoto({
      lg: blob(3),
      md: blob(2),
      sm: blob(1),
      ext: 'webp',
      w: 2400,
      h: 1600,
      mdWidth: 1200,
      smWidth: 480,
      color: '#112233',
    });
    expect(result).toEqual({ ok: true, value: photo });
    const form = calls[0].init.body as FormData;
    expect([...form.keys()].sort()).toEqual(['color', 'ext', 'h', 'lg', 'md', 'mdWidth', 'sm', 'smWidth', 'w']);
    expect(form.get('mdWidth')).toBe('1200');
    expect(form.get('lg')).toBeInstanceOf(Blob);
  });

  it('loadHistoryVersion rejects a version that is not valid content', async () => {
    stubFetch(() => new Response('{"nope":true}', { status: 200 }));
    const result = await loadHistoryVersion('2026-12-11T00-00-00-000Z');
    expect(result).toMatchObject({ ok: false, kind: 'invalid' });
    expect(!result.ok && result.message).toMatch(/^This version cannot be loaded: /);
  });

  it('resetContent and deleteMedia post JSON bodies', async () => {
    const calls = stubFetch((url) => (url.endsWith('/reset') ? json({ ok: true, etag: '"r"' }) : json({ deleted: ['ph-1'], skipped: [] })));
    expect(await resetContent()).toEqual({ ok: true, value: { etag: '"r"' } });
    expect(JSON.parse(String(calls[0].init.body))).toEqual({ confirm: 'RESET' });
    expect(await deleteMedia(['ph-1'])).toEqual({ ok: true, value: { deleted: ['ph-1'], skipped: [] } });
    expect(JSON.parse(String(calls[1].init.body))).toEqual({ ids: ['ph-1'] });
  });
});
