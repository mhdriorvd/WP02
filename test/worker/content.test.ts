// test/worker/content.test.ts
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { env } from 'cloudflare:workers';
import { call, fakeAssets, login, ORIGIN, seedContent, resetBucket } from './helpers';
import type { Env } from '../../worker/env';
import { CURRENT_SCHEMA_VERSION } from '../../shared';
import {
  archiveCurrent,
  maxHistoryFrom,
  maxPhotosFrom,
  readContent,
  readHistoryIndex,
  writeContent,
} from '../../worker/lib/store';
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
    expect(((await r.json()) as any).error).toBe('hero.nameLine1: must be at most 16 characters.');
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
    expect(maxHistoryFrom(baseEnv({ MAX_HISTORY: '100' }))).toBe(20);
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
    const put = await putSeed();
    for (let i = 0; i < 3; i++) await archiveCurrent(baseEnv());
    const ids = ['2026-12-09T10-00-00.000Z-2', '2026-12-09T10-00-00.000Z-1', '2026-12-09T10-00-00.000Z'];
    const index = await readHistoryIndex(baseEnv());
    expect(index.map((e) => e.id)).toEqual(ids);
    // savedAt = kapan versi itu disimpan ke R2, bukan kapan diarsipkan (review Task 6).
    expect(index[0].savedAt).toBe(put.uploaded.toISOString());
    await env.CMS_BUCKET.put('cms/history/index.json', '{"versions":[{"id":"../x"}]}');
    const rebuilt = await readHistoryIndex(baseEnv());
    expect(rebuilt.map((e) => e.id)).toEqual(ids);
    expect(rebuilt[0]).toMatchObject({ savedAt: put.uploaded.toISOString() });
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
        return { key, etag: obj.etag, httpEtag: obj.httpEtag, uploaded: obj.uploaded, text: async () => text };
      },
      put: (...args: any[]) => (real.put as any)(...args),
      list: (opts: any) => real.list(opts),
      delete: (keys: any) => real.delete(keys),
      head: (key: string) => real.head(key),
    };
    const result = await writeContent(baseEnv({ CMS_BUCKET: racing }), seedContent(), first.httpEtag);
    expect(result).toEqual({ ok: false, status: 409 });
    expect(await (await real.get('cms/content.json'))!.text()).toBe('diubah tab lain');
    // Arsip-lalu-tulis: versi yang dibandingkan tetap ada di riwayat walau put gagal (tidak ada versi hilang).
    const [entry] = await readHistoryIndex(baseEnv());
    expect(entry.savedAt).toBe(first.uploaded.toISOString());
    expect(JSON.parse(await (await real.get(`cms/history/${entry.id}.json`))!.text()).hero.tagline).toBe('awal');
  });
  it('writeContent stores 2-space JSON with no-store', async () => {
    const result = await writeContent(baseEnv(), seedContent(), '"seed"');
    expect(result.ok).toBe(true);
    const obj = (await env.CMS_BUCKET.get('cms/content.json'))!;
    expect(obj.httpMetadata!.cacheControl).toBe('no-store');
    expect(await obj.text()).toBe(JSON.stringify(seedContent(), null, 2));
  });
});

describe('review fixes (Task 6)', () => {
  it('a weakened W/ etag from the edge still saves; etag is mirrored in X-Content-Etag', async () => {
    const got = await call('/api/cms/content');
    expect(got.headers.get('X-Content-Etag')).toBe(got.headers.get('ETag'));
    const cookie = await login();
    const first = await save(seedContent(), 'W/"seed"', cookie);
    expect(first.status).toBe(200);
    const live = await call('/content.json');
    expect(live.headers.get('X-Content-Etag')).toBe(((await first.json()) as any).etag);
    expect((await save(seedContent(), `W/${live.headers.get('ETag')}`, cookie)).status).toBe(200);
  });
  it('MAX_PHOTOS below the photo count never breaks the live site', async () => {
    const few = { MAX_PHOTOS: '5' };
    const seedRes = await call('/content.json', {}, few);
    expect(seedRes.status).toBe(200);
    expect(seedRes.headers.get('X-Content-Source')).toBe('seed');
    await putSeed('banyak foto');
    const r2Res = await call('/content.json', {}, few);
    expect(r2Res.headers.get('X-Content-Source')).toBe('r2');
    expect(((await r2Res.json()) as any).hero.tagline).toBe('banyak foto');
  });
  it('the quota still applies when saving over R2 content', async () => {
    const put = await putSeed('awal');
    const r = await call('/api/cms/content', { method: 'POST', headers: { Cookie: await login(), 'Content-Type': 'application/json', 'If-Match': put.httpEtag }, body: JSON.stringify(seedContent()) }, { MAX_PHOTOS: '5' });
    expect(r.status).toBe(422);
  });
  it('R2 content from a newer schema falls back to seed', async () => {
    const c: any = seedContent(); c.schemaVersion = CURRENT_SCHEMA_VERSION + 1;
    await env.CMS_BUCKET.put('cms/content.json', JSON.stringify(c));
    expect((await call('/content.json')).headers.get('X-Content-Source')).toBe('seed');
  });
  it('readContent reports whether cms/content.json exists, even when unreadable', async () => {
    const withAssets = baseEnv({ ASSETS: fakeAssets() });
    expect(await readContent(withAssets, ORIGIN)).toMatchObject({ source: 'seed', r2Present: false });
    await env.CMS_BUCKET.put('cms/content.json', '{"rusak":');
    expect(await readContent(withAssets, ORIGIN)).toMatchObject({ source: 'seed', r2Present: true });
    await putSeed();
    expect(await readContent(withAssets, ORIGIN)).toMatchObject({ source: 'r2', r2Present: true });
  });
  it('a rebuild keeps the newest MAX_HISTORY files and deletes the older ones', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    await putSeed();
    for (let i = 0; i < 4; i++) {
      vi.setSystemTime(new Date(Date.UTC(2026, 11, 9, 10, i)));
      await archiveCurrent(baseEnv());
    }
    vi.useRealTimers();
    await env.CMS_BUCKET.put('cms/history/index.json', 'rusak');
    const kept = await readHistoryIndex(baseEnv({ MAX_HISTORY: '2' }));
    expect(kept.map((e) => e.id)).toEqual(['2026-12-09T10-03-00.000Z', '2026-12-09T10-02-00.000Z']);
    const keys = (await env.CMS_BUCKET.list({ prefix: 'cms/history/' })).objects.map((o) => o.key).sort();
    expect(keys).toEqual(['cms/history/2026-12-09T10-02-00.000Z.json', 'cms/history/2026-12-09T10-03-00.000Z.json', 'cms/history/index.json']);
  });
  it('a history file that disappears during a rebuild is skipped', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    await putSeed();
    for (let i = 0; i < 3; i++) {
      vi.setSystemTime(new Date(Date.UTC(2026, 11, 9, 11, i)));
      await archiveCurrent(baseEnv());
    }
    vi.useRealTimers();
    await env.CMS_BUCKET.put('cms/history/index.json', 'rusak');
    const real = env.CMS_BUCKET;
    const gone = 'cms/history/2026-12-09T11-01-00.000Z.json';
    const vanishing: any = {
      get: async (key: string) => (key === gone ? null : real.get(key)),
      put: (...args: any[]) => (real.put as any)(...args),
      list: (opts: any) => real.list(opts),
      delete: (keys: any) => real.delete(keys),
      head: (key: string) => real.head(key),
    };
    const rebuilt = await readHistoryIndex(baseEnv({ CMS_BUCKET: vanishing }));
    expect(rebuilt.map((e) => e.id)).toEqual(['2026-12-09T11-02-00.000Z', '2026-12-09T11-00-00.000Z']);
  });
  it('an old history file without savedAt metadata falls back to its archive time', async () => {
    await env.CMS_BUCKET.put('cms/history/2026-12-01T08-30-00.000Z.json', JSON.stringify(seedContent()));
    const [entry] = await readHistoryIndex(baseEnv());
    expect(entry).toMatchObject({ id: '2026-12-01T08-30-00.000Z', savedAt: '2026-12-01T08:30:00.000Z' });
  });
});

describe('starter fallback (keputusan lead Task 8, PRD §12.4 langkah 7)', () => {
  afterEach(() => vi.restoreAllMocks());

  const putStarter = async (tagline = 'Starter klien') => {
    const c = seedContent(); c.hero.tagline = tagline;
    await env.CMS_BUCKET.put('cms/starter.json', JSON.stringify(c));
  };
  const taglineOf = async (r: Response) => ((await r.json()) as any).hero.tagline;

  it('corrupt cms/content.json + valid starter → starter, etag "seed"', async () => {
    await env.CMS_BUCKET.put('cms/content.json', '{"schemaVersion":1,"meta":');
    await putStarter();
    const r = await call('/content.json');
    expect(r.status).toBe(200);
    expect(r.headers.get('X-Content-Source')).toBe('starter');
    expect(r.headers.get('ETag')).toBe('"seed"');
    expect(await taglineOf(r)).toBe('Starter klien');
    expect(await readContent(baseEnv({ ASSETS: fakeAssets() }), ORIGIN)).toMatchObject({ source: 'starter', etag: '"seed"', r2Present: true });
  });
  it('missing cms/content.json + valid starter → starter; saving over it uses If-Match "seed"', async () => {
    await putStarter();
    const r = await call('/api/cms/content');
    expect(r.headers.get('X-Content-Source')).toBe('starter');
    expect(r.headers.get('X-Content-Etag')).toBe('"seed"');
    expect(await taglineOf(r)).toBe('Starter klien');
    expect(await readContent(baseEnv({ ASSETS: fakeAssets() }), ORIGIN)).toMatchObject({ source: 'starter', r2Present: false });
    expect((await save(seedContent(), '"seed"', await login())).status).toBe(200);
    expect((await call('/content.json')).headers.get('X-Content-Source')).toBe('r2');
  });
  it('corrupt starter → bundled seed with a structured warning', async () => {
    const warned: string[] = [];
    vi.spyOn(console, 'warn').mockImplementation((line: string) => void warned.push(line));
    await env.CMS_BUCKET.put('cms/starter.json', '{"rusak":');
    const r = await call('/content.json');
    expect(r.status).toBe(200);
    expect(r.headers.get('X-Content-Source')).toBe('seed');
    expect(await taglineOf(r)).toBe(seedContent().hero.tagline);
    expect(warned).toHaveLength(1);
    expect(JSON.parse(warned[0])).toEqual({ message: 'cms starter in R2 unreadable, serving bundled seed', key: 'cms/starter.json', reason: 'Invalid JSON' });
  });
  it('a starter that fails validation also falls back to the bundled seed', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const c: any = seedContent(); c.hero.nameLine1 = 'X'.repeat(40);
    await env.CMS_BUCKET.put('cms/starter.json', JSON.stringify(c));
    expect((await call('/content.json')).headers.get('X-Content-Source')).toBe('seed');
  });
  it('corrupt content.json and corrupt starter log one warning each', async () => {
    const warned: string[] = [];
    vi.spyOn(console, 'warn').mockImplementation((line: string) => void warned.push(line));
    await env.CMS_BUCKET.put('cms/content.json', 'x');
    await env.CMS_BUCKET.put('cms/starter.json', 'y');
    expect((await call('/content.json')).headers.get('X-Content-Source')).toBe('seed');
    expect(warned.map((w) => JSON.parse(w).key)).toEqual(['cms/content.json', 'cms/starter.json']);
  });
  it('the starter read ignores MAX_PHOTOS (read paths never apply the quota)', async () => {
    await putStarter();
    const r = await call('/content.json', {}, { MAX_PHOTOS: '1' });
    expect(r.headers.get('X-Content-Source')).toBe('starter');
  });
  it('GET /content.json makes exactly one R2 call when cms/content.json is valid', async () => {
    await putSeed('dari R2');
    await putStarter();
    const real = env.CMS_BUCKET;
    const touched: string[] = [];
    const counting: any = {
      get: (key: string) => (touched.push(`get ${key}`), real.get(key)),
      head: (key: string) => (touched.push(`head ${key}`), real.head(key)),
      list: (opts: any) => (touched.push('list'), real.list(opts)),
      put: (...args: any[]) => (touched.push('put'), (real.put as any)(...args)),
      delete: (keys: any) => (touched.push('delete'), real.delete(keys)),
    };
    const r = await call('/content.json', {}, { CMS_BUCKET: counting });
    expect(r.headers.get('X-Content-Source')).toBe('r2');
    expect(touched).toEqual(['get cms/content.json']);
  });
});
