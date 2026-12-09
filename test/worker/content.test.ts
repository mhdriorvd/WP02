// test/worker/content.test.ts
import { describe, it, expect } from 'vitest';
import { env } from 'cloudflare:workers';
import { beforeEach } from 'vitest';
import { call, login, seedContent, resetBucket } from './helpers';
import { afterEach, vi } from 'vitest';
import type { Env } from '../../worker/env';
import { archiveCurrent, maxHistoryFrom, maxPhotosFrom, readHistoryIndex, writeContent } from '../../worker/lib/store';
beforeEach(resetBucket);

async function save(body: unknown, ifMatch: string | null, cookie: string) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json', Cookie: cookie };
  if (ifMatch !== null) headers['If-Match'] = ifMatch;
  return call('/api/cms/content', { method: 'POST', headers, body: JSON.stringify(body) });
}

describe('content', () => {
  it('serves seed when R2 empty', async () => {
    const r = await call('/api/cms/content');
    expect(r.headers.get('ETag')).toBe('"seed"');
    expect(r.headers.get('X-Content-Source')).toBe('seed');
  });
  it('serves seed when R2 JSON is corrupt (review focus 1)', async () => {
    await env.CMS_BUCKET.put('cms/content.json', '{"schemaVersion":1,"meta":');
    const r = await call('/content.json');
    expect(r.status).toBe(200);
    expect(r.headers.get('X-Content-Source')).toBe('seed');
  });
  it('401 without session', async () => expect((await save(seedContent(), '"seed"', '')).status).toBe(401));
  it('428 without If-Match', async () => expect((await save(seedContent(), null, await login())).status).toBe(428));
  it('422 with Indonesian path error', async () => {
    const c = seedContent(); c.hero.nameLine1 = 'X'.repeat(17);
    const r = await save(c, '"seed"', await login());
    expect(r.status).toBe(422);
    expect(((await r.json()) as any).error).toBe('hero.nameLine1: maksimal 16 karakter.');
  });
  it('saves, then rejects stale etag with 409', async () => {
    const cookie = await login();
    const c = seedContent(); c.hero.tagline = 'Versi satu';
    const first = await save(c, '"seed"', cookie);
    expect(first.status).toBe(200);
    const { etag } = (await first.json()) as any;
    c.hero.tagline = 'Versi dua';
    expect((await save(c, '"seed"', cookie)).status).toBe(409);
    expect((await save(c, etag, cookie)).status).toBe(200);
    const live: any = await (await call('/api/cms/content')).json();
    expect(live.hero.tagline).toBe('Versi dua');
  });
  it('archives previous version into history index', async () => {
    const cookie = await login();
    let etag = '"seed"';
    for (const t of ['a', 'b', 'c']) {
      const c = seedContent(); c.hero.tagline = t;
      etag = ((await (await save(c, etag, cookie)).json()) as any).etag;
    }
    const idx: any = await (await env.CMS_BUCKET.get('cms/history/index.json'))!.json();
    expect(idx.versions).toHaveLength(2);
    expect(idx.versions[0].photoIds).toContain('ph-demo-hero01');
  });
  it('prunes history to MAX_HISTORY', async () => {
    const cookie = await login();
    let etag = '"seed"';
    for (let i = 0; i < 14; i++) {
      const c = seedContent(); c.hero.tagline = `v${i}`;
      etag = ((await (await save(c, etag, cookie)).json()) as any).etag;
    }
    const list = await env.CMS_BUCKET.list({ prefix: 'cms/history/' });
    expect(list.objects.filter((o) => o.key !== 'cms/history/index.json')).toHaveLength(10);
  });
  it('rebuilds a corrupt history index (review focus 4)', async () => {
    const cookie = await login();
    let etag = ((await (await save(seedContent(), '"seed"', cookie)).json()) as any).etag;
    etag = ((await (await save(seedContent(), etag, cookie)).json()) as any).etag;
    await env.CMS_BUCKET.put('cms/history/index.json', 'not json');
    expect((await save(seedContent(), etag, cookie)).status).toBe(200);
    const idx: any = await (await env.CMS_BUCKET.get('cms/history/index.json'))!.json();
    expect(idx.versions.length).toBe(2);
  });
});

// ---------- tambahan: kasus tepi dari Interfaces Task 6 ----------

const baseEnv = (over: Partial<Env> = {}): Env => ({ ...(env as Env), ...over });
const putSeed = async (tagline = 'live') => {
  const c = seedContent(); c.hero.tagline = tagline;
  return (await env.CMS_BUCKET.put('cms/content.json', JSON.stringify(c)))!;
};

describe('content route edges', () => {
  it('/content.json gets security headers, HEAD has no body, POST is 405', async () => {
    const r = await call('/content.json');
    expect(r.headers.get('Content-Security-Policy')).toContain("default-src 'self'");
    expect(r.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(r.headers.get('Cache-Control')).toBe('no-store');
    const head = await call('/content.json', { method: 'HEAD' });
    expect(head.status).toBe(200);
    expect(head.headers.get('ETag')).toBe('"seed"');
    expect(await head.text()).toBe('');
    const post = await call('/content.json', { method: 'POST', body: '{}' });
    expect(post.status).toBe(405);
    expect(post.headers.get('Allow')).toBe('GET, HEAD');
  });
  it('serves R2 content with its etag', async () => {
    const put = await putSeed('dari R2');
    const r = await call('/content.json');
    expect(r.headers.get('ETag')).toBe(put.httpEtag);
    expect(r.headers.get('X-Content-Source')).toBe('r2');
    expect(((await r.json()) as any).hero.tagline).toBe('dari R2');
  });
  it('serves seed when R2 content is valid JSON but fails validation', async () => {
    const c: any = seedContent(); c.hero.nameLine1 = 'X'.repeat(40);
    await env.CMS_BUCKET.put('cms/content.json', JSON.stringify(c));
    expect((await call('/api/cms/content')).headers.get('X-Content-Source')).toBe('seed');
  });
  it('saves over corrupt R2 content with If-Match "seed" and archives the corrupt text', async () => {
    await env.CMS_BUCKET.put('cms/content.json', '{"rusak":');
    const r = await save(seedContent(), '"seed"', await login());
    expect(r.status).toBe(200);
    const [entry] = await readHistoryIndex(baseEnv());
    expect(entry.photoIds).toEqual([]);
    expect(await (await env.CMS_BUCKET.get(`cms/history/${entry.id}.json`))!.text()).toBe('{"rusak":');
  });
  it('409 when If-Match is an R2 etag but R2 is empty', async () =>
    expect((await save(seedContent(), '"abc"', await login())).status).toBe(409));
  it('415 without JSON content type', async () => {
    const r = await call('/api/cms/content', { method: 'POST', headers: { Cookie: await login(), 'Content-Type': 'text/plain', 'If-Match': '"seed"' }, body: '{}' });
    expect(r.status).toBe(415);
  });
  it('413 above 512 KB', async () => {
    const r = await call('/api/cms/content', { method: 'POST', headers: { Cookie: await login(), 'Content-Type': 'application/json', 'If-Match': '"seed"' }, body: 'x'.repeat(512 * 1024 + 1) });
    expect(r.status).toBe(413);
  });
  it('400 on invalid JSON body', async () => {
    const r = await call('/api/cms/content', { method: 'POST', headers: { Cookie: await login(), 'Content-Type': 'application/json', 'If-Match': '"seed"' }, body: '{' });
    expect(r.status).toBe(400);
  });
  it('403 cross-origin save', async () => {
    const r = await call('/api/cms/content', { method: 'POST', headers: { Cookie: await login(), Origin: 'https://evil.test', 'Content-Type': 'application/json', 'If-Match': '"seed"' }, body: JSON.stringify(seedContent()) });
    expect(r.status).toBe(403);
  });
  it('validation uses MAX_PHOTOS', async () => {
    const c = seedContent();
    const r = await call('/api/cms/content', { method: 'POST', headers: { Cookie: await login(), 'Content-Type': 'application/json', 'If-Match': '"seed"' }, body: JSON.stringify(c) }, { MAX_PHOTOS: String(c.photos.length - 1) });
    expect(r.status).toBe(422);
  });
  it('rebuilds a missing history index', async () => {
    const cookie = await login();
    let etag = ((await (await save(seedContent(), '"seed"', cookie)).json()) as any).etag;
    etag = ((await (await save(seedContent(), etag, cookie)).json()) as any).etag;
    await env.CMS_BUCKET.delete('cms/history/index.json');
    expect((await save(seedContent(), etag, cookie)).status).toBe(200);
    const idx: any = await (await env.CMS_BUCKET.get('cms/history/index.json'))!.json();
    expect(idx.versions.length).toBe(2);
    expect(idx.versions[1].photoIds).toContain('ph-demo-hero01');
  });
});

describe('store', () => {
  afterEach(() => vi.useRealTimers());

  it('maxPhotosFrom / maxHistoryFrom fall back when not numeric', () => {
    expect(maxPhotosFrom(baseEnv())).toBe(200);
    expect(maxPhotosFrom(baseEnv({ MAX_PHOTOS: '50' }))).toBe(50);
    expect(maxPhotosFrom(baseEnv({ MAX_PHOTOS: '-5' }))).toBe(200);
    expect(maxPhotosFrom(baseEnv({ MAX_PHOTOS: '' }))).toBe(200);
    expect(maxHistoryFrom(baseEnv())).toBe(10);
    expect(maxHistoryFrom(baseEnv({ MAX_HISTORY: '20' }))).toBe(20);
    expect(maxHistoryFrom(baseEnv({ MAX_HISTORY: 'sepuluh' }))).toBe(10);
    expect(maxHistoryFrom(baseEnv({ MAX_HISTORY: '1.5' }))).toBe(10);
  });
  it('prunes to a smaller MAX_HISTORY from env', async () => {
    await putSeed();
    const small = baseEnv({ MAX_HISTORY: '2' });
    for (let i = 0; i < 4; i++) await archiveCurrent(small);
    expect(await readHistoryIndex(small)).toHaveLength(2);
    const list = await env.CMS_BUCKET.list({ prefix: 'cms/history/' });
    expect(list.objects.filter((o) => o.key !== 'cms/history/index.json')).toHaveLength(2);
  });
  it('MAX_HISTORY 0 keeps no history', async () => {
    await putSeed();
    await archiveCurrent(baseEnv({ MAX_HISTORY: '0' }));
    const list = await env.CMS_BUCKET.list({ prefix: 'cms/history/' });
    expect(list.objects.map((o) => o.key)).toEqual(['cms/history/index.json']);
  });
  it('archiveCurrent does nothing when content is absent', async () => {
    await archiveCurrent(baseEnv());
    expect((await env.CMS_BUCKET.list({ prefix: 'cms/history/' })).objects).toEqual([]);
  });
  it('same-millisecond archives get -1, -2 suffixes, newest first, also after a rebuild', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-09T10:00:00.000Z'));
    await putSeed();
    for (let i = 0; i < 3; i++) await archiveCurrent(baseEnv());
    const ids = ['2026-12-09T10-00-00.000Z-2', '2026-12-09T10-00-00.000Z-1', '2026-12-09T10-00-00.000Z'];
    const index = await readHistoryIndex(baseEnv());
    expect(index.map((e) => e.id)).toEqual(ids);
    expect(index[0].savedAt).toBe('2026-12-09T10:00:00.000Z');
    await env.CMS_BUCKET.put('cms/history/index.json', '{"versions":[{"id":"../x"}]}');
    const rebuilt = await readHistoryIndex(baseEnv());
    expect(rebuilt.map((e) => e.id)).toEqual(ids);
    expect(rebuilt[0]).toMatchObject({ savedAt: '2026-12-09T10:00:00.000Z' });
    expect(rebuilt[0].photoIds).toContain('ph-demo-hero01');
  });
  it('writeContent: 409 when R2 changes between read and put', async () => {
    const first = await putSeed('awal');
    const real = env.CMS_BUCKET;
    let raced = false;
    const racing: any = {
      get: async (key: string) => {
        const obj = await real.get(key);
        if (key !== 'cms/content.json' || obj === null || raced) return obj;
        const text = await obj.text();
        raced = true;
        await real.put(key, 'diubah tab lain');
        return { key, etag: obj.etag, httpEtag: obj.httpEtag, text: async () => text };
      },
      put: (...args: any[]) => (real.put as any)(...args),
      list: (opts: any) => real.list(opts),
      delete: (keys: any) => real.delete(keys),
      head: (key: string) => real.head(key),
    };
    const result = await writeContent(baseEnv({ CMS_BUCKET: racing }), seedContent(), first.httpEtag);
    expect(result).toEqual({ ok: false, status: 409 });
    expect(await (await real.get('cms/content.json'))!.text()).toBe('diubah tab lain');
  });
  it('writeContent stores 2-space JSON with no-store', async () => {
    const result = await writeContent(baseEnv(), seedContent(), '"seed"');
    expect(result.ok).toBe(true);
    const obj = (await env.CMS_BUCKET.get('cms/content.json'))!;
    expect(obj.httpMetadata!.cacheControl).toBe('no-store');
    expect(await obj.text()).toBe(JSON.stringify(seedContent(), null, 2));
  });
});
