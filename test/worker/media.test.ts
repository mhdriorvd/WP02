// test/worker/media.test.ts
import { describe, it, expect } from 'vitest';
import { env } from 'cloudflare:workers';
import { beforeEach } from 'vitest';
import { call, login, seedContent, uploadPhoto, resetBucket } from './helpers';
import { afterEach, vi } from 'vitest';
import { UPLOADED_SIZES } from './helpers';
import { isHistoryId } from '../../worker/lib/store';
import { MEDIA_LIST_MAX_PAGES } from '../../worker/routes/media';
import { UPLOAD_QUOTA_MAX_PAGES } from '../../worker/routes/upload';
import { fakeAssets } from './helpers';
import { archiveCurrent, readHistoryIndex } from '../../worker/lib/store';
import type { Env } from '../../worker/env';
beforeEach(resetBucket);

const authed = async (path: string, body?: unknown) => call(path, body === undefined
  ? { headers: { Cookie: await login() } }
  : { method: 'POST', headers: { Cookie: await login(), 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
async function saveWith(photos: any[], etag = '"seed"') {
  const c = seedContent(); c.photos.push(...photos);
  const r = await call('/api/cms/content', { method: 'POST', headers: { Cookie: await login(), 'Content-Type': 'application/json', 'If-Match': etag }, body: JSON.stringify(c) });
  return ((await r.json()) as any).etag as string;
}

describe('images route', () => {
  it('serves uploaded file with immutable cache and 304', async () => {
    const p = await uploadPhoto();
    const r = await call(`/images/uploads/${p.id}-md.webp`);
    expect(r.status).toBe(200);
    expect(r.headers.get('Cache-Control')).toBe('public, max-age=31536000, immutable');
    const again = await call(`/images/uploads/${p.id}-md.webp`, { headers: { 'If-None-Match': r.headers.get('ETag')! } });
    expect(again.status).toBe(304);
  });
  it('404 on traversal and foreign names', async () => {
    expect((await call('/images/uploads/..%2Fcms%2Fcontent.json')).status).toBe(404);
    expect((await call('/images/uploads/photo.png')).status).toBe(404);
  });
});

describe('media', () => {
  it('lists referenced flags and totals', async () => {
    const used = await uploadPhoto(); const orphan = await uploadPhoto();
    await saveWith([used]);
    const j: any = await (await authed('/api/cms/media')).json();
    expect(j.count).toBe(2);
    expect(j.items.find((i: any) => i.id === used.id).referenced).toBe(true);
    expect(j.items.find((i: any) => i.id === orphan.id).referenced).toBe(false);
    expect(j.maxPhotos).toBe(200);
  });
  it('deletes orphans, skips photos referenced only by history (review focus 5)', async () => {
    const old = await uploadPhoto(); const orphan = await uploadPhoto();
    const etag = await saveWith([old]);
    await saveWith([], etag); // `old` sekarang hanya ada di riwayat
    const j: any = await (await authed('/api/cms/media/delete', { ids: [old.id, orphan.id] })).json();
    expect(j).toEqual({ deleted: [orphan.id], skipped: [old.id] });
    expect(await env.CMS_BUCKET.head(`images/uploads/${orphan.id}-lg.webp`)).toBeNull();
  });
});

describe('reset & history', () => {
  it('requires typed RESET', async () => expect((await authed('/api/cms/reset', { confirm: 'reset' })).status).toBe(400));
  it('reset restores seed and keeps uploads; previous version is in history', async () => {
    const p = await uploadPhoto();
    await saveWith([p]);
    const r = await authed('/api/cms/reset', { confirm: 'RESET' });
    expect(r.status).toBe(200);
    expect((await call('/api/cms/content')).headers.get('X-Content-Source')).toBe('seed');
    expect(await env.CMS_BUCKET.head(`images/uploads/${p.id}-lg.webp`)).not.toBeNull();
    const h: any = await (await authed('/api/cms/history')).json();
    expect(h.versions).toHaveLength(1);
    const old: any = await (await authed(`/api/cms/history/${h.versions[0].id}`)).json();
    expect(old.photos.some((x: any) => x.id === p.id)).toBe(true);
  });
  it('reset works when history index is missing (review focus 4)', async () => {
    await saveWith([]);
    await env.CMS_BUCKET.delete('cms/history/index.json');
    expect((await authed('/api/cms/reset', { confirm: 'RESET' })).status).toBe(200);
  });
});

// ---------- Tes tambahan (keputusan lead Task 8) ----------

afterEach(() => vi.restoreAllMocks());

const IMMUTABLE = 'public, max-age=31536000, immutable';
const STARTER_KEY = 'cms/starter.json';
const errorOf = async (r: Response) => ((await r.json()) as { error: string }).error;
const uploadKeys = async () => (await env.CMS_BUCKET.list({ prefix: 'images/uploads/' })).objects.map((o) => o.key).sort();
const keysOf = (id: string, ext = 'webp', vs = ['lg', 'md', 'sm']) => vs.map((v) => `images/uploads/${id}-${v}.${ext}`);
const post = async (path: string, body: string, headers: Record<string, string> = {}) =>
  call(path, { method: 'POST', headers: { Cookie: await login(), 'Content-Type': 'application/json', ...headers }, body });

/** Konten awal klien yang valid: seed dengan tagline lain, plus foto unggahan bila diberikan. */
async function putStarter(photos: any[] = [], tagline = 'Starter klien') {
  const c = seedContent(); c.hero.tagline = tagline; c.photos.push(...photos);
  await env.CMS_BUCKET.put(STARTER_KEY, JSON.stringify(c));
  return c;
}

const UPLOADS = 'images/uploads/';

/**
 * Bungkus bucket R2 tes: catat panggilan. `uploadList` menggantikan `list` hanya untuk prefix foto unggahan
 * (pemulihan indeks riwayat juga memanggil `list`, dengan prefix `cms/history/`).
 */
function spyBucket(over: { uploadList?: (opts: any) => Promise<any> } = {}) {
  const real = env.CMS_BUCKET;
  const calls = { get: [] as string[], head: [] as string[], uploadLists: 0, put: [] as string[], delete: [] as any[] };
  const bucket: any = {
    get: (key: string, opts?: any) => {
      calls.get.push(key);
      return real.get(key, opts);
    },
    head: (key: string) => {
      calls.head.push(key);
      return real.head(key);
    },
    list: (opts: any) => {
      if (opts?.prefix !== UPLOADS) return real.list(opts);
      calls.uploadLists += 1;
      return over.uploadList ? over.uploadList(opts) : real.list(opts);
    },
    put: (...args: any[]) => {
      calls.put.push(args[0]);
      return (real.put as any)(...args);
    },
    delete: (keys: any) => {
      calls.delete.push(keys);
      return real.delete(keys);
    },
  };
  return { bucket, calls };
}

/** Listing tanpa akhir: tiap halaman satu file `lg` dengan id berbeda (atau `key(n)` bila diberikan). */
const endlessListing = (key = (n: number) => `images/uploads/ph-${String(n).padStart(12, '0')}-lg.webp`) => {
  let n = 0;
  return async () => {
    n += 1;
    return { objects: [{ key: key(n), size: 1 }], truncated: true, cursor: `c${n}`, delimitedPrefixes: [] };
  };
};

describe('images route: details', () => {
  it('streams the stored bytes with ETag, image content type, nosniff, and security headers', async () => {
    const p = await uploadPhoto();
    const head = (await env.CMS_BUCKET.head(`images/uploads/${p.id}-lg.webp`))!;
    const r = await call(`/images/uploads/${p.id}-lg.webp`);
    expect(r.status).toBe(200);
    expect(r.headers.get('Content-Type')).toBe('image/webp');
    expect(r.headers.get('ETag')).toBe(head.httpEtag);
    expect(r.headers.get('Cache-Control')).toBe(IMMUTABLE);
    expect(r.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(r.headers.get('Content-Security-Policy')).toContain("default-src 'self'");
    expect((await r.arrayBuffer()).byteLength).toBe(UPLOADED_SIZES.lg);
    const jpg = await uploadPhoto('jpg');
    const rj = await call(`/images/uploads/${jpg.id}-sm.jpg`);
    expect(rj.headers.get('Content-Type')).toBe('image/jpeg');
    expect((await rj.arrayBuffer()).byteLength).toBe(UPLOADED_SIZES.sm);
  });
  it('content type falls back to the extension when stored metadata is missing or not an image type', async () => {
    await env.CMS_BUCKET.put('images/uploads/ph-aaaaaaaaaaaa-lg.jpg', 'x');
    await env.CMS_BUCKET.put('images/uploads/ph-aaaaaaaaaaaa-md.jpg', 'x', { httpMetadata: { contentType: 'text/html' } });
    expect((await call('/images/uploads/ph-aaaaaaaaaaaa-lg.jpg')).headers.get('Content-Type')).toBe('image/jpeg');
    expect((await call('/images/uploads/ph-aaaaaaaaaaaa-md.jpg')).headers.get('Content-Type')).toBe('image/jpeg');
  });
  it('304 for a weak, listed, or wildcard If-None-Match (no body, keeps ETag and cache); 200 when nothing matches', async () => {
    const p = await uploadPhoto();
    const path = `/images/uploads/${p.id}-sm.webp`;
    const etag = (await env.CMS_BUCKET.head(`images/uploads/${p.id}-sm.webp`))!.httpEtag;
    for (const value of [etag, `W/${etag}`, `"zzz", ${etag}`, `"nope" ,W/${etag}`, '*']) {
      const r = await call(path, { headers: { 'If-None-Match': value } });
      expect(r.status, value).toBe(304);
      expect(await r.text()).toBe('');
      expect(r.headers.get('ETag')).toBe(etag);
      expect(r.headers.get('Cache-Control')).toBe(IMMUTABLE);
    }
    // `""x""` tetap diapit kutip setelah dikupas sekali; workerd menolak etag seperti itu di `onlyIf` (TypeError).
    for (const value of ['"nope"', '"a"b', '""x""', 'W/"x", "y"', '', ',']) {
      const r = await call(path, { headers: { 'If-None-Match': value } });
      expect(r.status, value).toBe(200);
      expect((await r.arrayBuffer()).byteLength).toBe(UPLOADED_SIZES.sm);
    }
  });
  it('If-Match or If-Modified-Since never turn a GET into a 304', async () => {
    const p = await uploadPhoto();
    const r = await call(`/images/uploads/${p.id}-sm.webp`, { headers: { 'If-Match': '"other"', 'If-Modified-Since': new Date(Date.now() + 86_400_000).toUTCString() } });
    expect(r.status).toBe(200);
  });
  it('HEAD uses head(), never get(); 304 on a match; 404 without body when missing', async () => {
    const p = await uploadPhoto();
    const { bucket, calls } = spyBucket();
    const path = `/images/uploads/${p.id}-lg.webp`;
    const r = await call(path, { method: 'HEAD' }, { CMS_BUCKET: bucket });
    expect(r.status).toBe(200);
    expect(await r.text()).toBe('');
    expect(r.headers.get('Content-Type')).toBe('image/webp');
    expect(r.headers.get('Cache-Control')).toBe(IMMUTABLE);
    expect(calls.get).toEqual([]);
    expect(calls.head).toEqual([`images/uploads/${p.id}-lg.webp`]);
    const hit = await call(path, { method: 'HEAD', headers: { 'If-None-Match': r.headers.get('ETag')! } }, { CMS_BUCKET: bucket });
    expect(hit.status).toBe(304);
    const missing = await call('/images/uploads/ph-aaaaaaaaaaaa-lg.webp', { method: 'HEAD' });
    expect(missing.status).toBe(404);
    expect(await missing.text()).toBe('');
  });
  it('404 JSON for missing files and every name that is not an upload file, never the SPA fallback', async () => {
    const p = await uploadPhoto();
    await env.CMS_BUCKET.put('cms/content.json', JSON.stringify(seedContent()));
    await env.CMS_BUCKET.put('images/uploads/photo.png', 'x');
    await env.CMS_BUCKET.put('images/uploads/ph-aaaaaaaaaaaa-xl.webp', 'x');
    const { bucket, calls } = spyBucket();
    const paths = [
      '/images/uploads/ph-aaaaaaaaaaaa-lg.webp',
      '/images/uploads/',
      '/images/uploads/photo.png',
      '/images/uploads/ph-aaaaaaaaaaaa-xl.webp',
      '/images/uploads/..%2Fcms%2Fcontent.json',
      '/images/uploads/%2e%2e%2fcms%2fcontent.json',
      '/images/uploads/..%5Ccms%5Ccontent.json',
      `/images/uploads/${p.id}-lg.webp%2F`,
      `/images/uploads/${p.id}-lg.webp/x`,
      `/images/uploads/x/${p.id}-lg.webp`,
      `/images/uploads/${p.id.toUpperCase()}-LG.WEBP`,
      `/images/uploads/${p.id}-lg.webp.json`,
      `/images/uploads/${p.id}-lg.webp%00`,
      '/images/uploads/%E0%A4%A',
    ];
    for (const path of paths) {
      const r = await call(path, {}, { CMS_BUCKET: bucket });
      expect(r.status, path).toBe(404);
      expect(r.headers.get('Content-Type'), path).toContain('application/json');
      expect(r.headers.get('Cache-Control'), path).toBe('no-store');
      expect(r.headers.get('X-Content-Type-Options'), path).toBe('nosniff');
    }
    // Hanya nama yang lolos parse yang menyentuh R2, dengan key yang disusun dari hasil parse.
    expect(calls.get).toEqual(['images/uploads/ph-aaaaaaaaaaaa-lg.webp']);
  });
  it('a percent-encoded valid name is decoded and served', async () => {
    const p = await uploadPhoto();
    const r = await call(`/images/uploads/${p.id}%2Dmd.webp`);
    expect(r.status).toBe(200);
    expect((await r.arrayBuffer()).byteLength).toBe(UPLOADED_SIZES.md);
  });
  it('other methods get 405 with Allow: GET, HEAD and change nothing', async () => {
    const p = await uploadPhoto();
    for (const method of ['POST', 'PUT', 'DELETE']) {
      const r = await call(`/images/uploads/${p.id}-lg.webp`, { method, headers: { Cookie: await login() } });
      expect(r.status, method).toBe(405);
      expect(r.headers.get('Allow')).toBe('GET, HEAD');
    }
    expect(await uploadKeys()).toEqual(keysOf(p.id).sort());
  });
});

describe('media list: details', () => {
  it('count = ids with an lg file; partial uploads are listed; bytes and totals; foreign keys ignored; no-store', async () => {
    const p = await uploadPhoto();
    await env.CMS_BUCKET.put('images/uploads/ph-000000000000-md.webp', 'x'.repeat(10));
    await env.CMS_BUCKET.put('images/uploads/ph-000000000000-sm.webp', 'x'.repeat(5));
    await env.CMS_BUCKET.put('images/uploads/readme.txt', 'x'.repeat(7));
    const r = await authed('/api/cms/media');
    expect(r.status).toBe(200);
    expect(r.headers.get('Cache-Control')).toBe('no-store');
    const j: any = await r.json();
    expect(j.count).toBe(1);
    expect(j.truncated).toBe(false);
    expect(j.items).toHaveLength(2);
    expect(j.items.find((i: any) => i.id === 'ph-000000000000')).toEqual({
      id: 'ph-000000000000',
      files: ['ph-000000000000-md.webp', 'ph-000000000000-sm.webp'],
      bytes: 15,
      referenced: false,
      historyOnly: false,
    });
    const full = j.items.find((i: any) => i.id === p.id);
    expect([...full.files].sort()).toEqual([`${p.id}-lg.webp`, `${p.id}-md.webp`, `${p.id}-sm.webp`]);
    expect(full.bytes).toBe(UPLOADED_SIZES.lg + UPLOADED_SIZES.md + UPLOADED_SIZES.sm);
    expect(j.totalBytes).toBe(full.bytes + 15);
    const limited: any = await (await call('/api/cms/media', { headers: { Cookie: await login() } }, { MAX_PHOTOS: '7' })).json();
    expect(limited.maxPhotos).toBe(7);
  });
  it('referenced through active content, the starter, or history; historyOnly only for history', async () => {
    const active = await uploadPhoto(); const starter = await uploadPhoto(); const old = await uploadPhoto(); const orphan = await uploadPhoto();
    await putStarter([starter]);
    const etag = await saveWith([old, active]);
    await saveWith([active], etag); // `old` hanya di riwayat; `active` di riwayat dan konten aktif
    const j: any = await (await authed('/api/cms/media')).json();
    const flags = (id: string) => {
      const item = j.items.find((i: any) => i.id === id);
      return { referenced: item.referenced, historyOnly: item.historyOnly };
    };
    expect(flags(active.id)).toEqual({ referenced: true, historyOnly: false });
    expect(flags(starter.id)).toEqual({ referenced: true, historyOnly: false });
    expect(flags(old.id)).toEqual({ referenced: true, historyOnly: true });
    expect(flags(orphan.id)).toEqual({ referenced: false, historyOnly: false });
  });
  it('the starter served as fallback counts as active content', async () => {
    const p = await uploadPhoto();
    await putStarter([p]);
    const j: any = await (await authed('/api/cms/media')).json();
    expect(j.items[0]).toMatchObject({ id: p.id, referenced: true, historyOnly: false });
  });
  it('an unreadable starter still protects the photo ids it names', async () => {
    const p = await uploadPhoto();
    await env.CMS_BUCKET.put(STARTER_KEY, JSON.stringify({ schemaVersion: 1, photos: [{ id: p.id }] }));
    const j: any = await (await authed('/api/cms/media')).json();
    expect(j.items[0]).toMatchObject({ id: p.id, referenced: true });
    const del: any = await (await authed('/api/cms/media/delete', { ids: [p.id] })).json();
    expect(del).toEqual({ deleted: [], skipped: [p.id] });
  });
  it('401 without a session, 405 with Allow on POST', async () => {
    expect((await call('/api/cms/media')).status).toBe(401);
    const r = await authed('/api/cms/media', {});
    expect(r.status).toBe(405);
    expect(r.headers.get('Allow')).toBe('GET, HEAD');
  });
  it('listing is bounded: an endless listing stops at the page cap and reports truncated', async () => {
    const { bucket, calls } = spyBucket({ uploadList: endlessListing() });
    const r = await call('/api/cms/media', { headers: { Cookie: await login() } }, { CMS_BUCKET: bucket });
    expect(r.status).toBe(200);
    const j: any = await r.json();
    expect(calls.uploadLists).toBe(MEDIA_LIST_MAX_PAGES);
    expect(j.truncated).toBe(true);
    // Id terakhir yang terlihat dianggap belum terlihat (varian lainnya bisa ada di luar batas halaman).
    expect(j.count).toBe(MEDIA_LIST_MAX_PAGES - 1);
    // Sama dengan kuota upload, supaya hitungan di layar media dan 409 upload selalu sepakat.
    expect(MEDIA_LIST_MAX_PAGES).toBe(UPLOAD_QUOTA_MAX_PAGES);
  });
});

describe('media delete: details', () => {
  const INVALID = 'The list of photos to delete is not valid.';

  it('400 for a missing, empty, oversized, or malformed id list; nothing deleted', async () => {
    const p = await uploadPhoto();
    const many = Array.from({ length: 101 }, (_, i) => `ph-${String(i).padStart(12, '0')}`);
    const bodies = [
      '{}',
      '[]',
      'null',
      'bukan json',
      JSON.stringify({ ids: [] }),
      JSON.stringify({ ids: p.id }),
      JSON.stringify({ ids: many }),
      JSON.stringify({ ids: [p.id.toUpperCase()] }),
      JSON.stringify({ ids: [123] }),
      JSON.stringify({ ids: [`${p.id}-lg.webp`] }),
      JSON.stringify({ ids: ['../cms/content'] }),
      JSON.stringify({ ids: [p.id, 'ph-xyz'] }),
    ];
    for (const body of bodies) {
      const r = await post('/api/cms/media/delete', body);
      expect(r.status, body.slice(0, 40)).toBe(400);
      expect(await errorOf(r)).toBe(INVALID);
    }
    expect(await uploadKeys()).toEqual(keysOf(p.id).sort());
  });
  it('accepts exactly 100 ids', async () => {
    const ids = Array.from({ length: 100 }, (_, i) => `ph-${String(i).padStart(12, '0')}`);
    const j: any = await (await authed('/api/cms/media/delete', { ids })).json();
    expect(j.deleted).toEqual(ids);
  });
  it('415 without JSON, 401 without session, 403 cross-origin, 413 for a large body, 405 on GET', async () => {
    const p = await uploadPhoto();
    const body = JSON.stringify({ ids: [p.id] });
    expect((await post('/api/cms/media/delete', body, { 'Content-Type': 'text/plain' })).status).toBe(415);
    expect((await call('/api/cms/media/delete', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body })).status).toBe(401);
    expect((await post('/api/cms/media/delete', body, { Origin: 'https://evil.test' })).status).toBe(403);
    expect((await post('/api/cms/media/delete', JSON.stringify({ ids: [p.id], pad: 'x'.repeat(20_000) }))).status).toBe(413);
    const get = await authed('/api/cms/media/delete');
    expect(get.status).toBe(405);
    expect(get.headers.get('Allow')).toBe('POST');
    expect(await uploadKeys()).toEqual(keysOf(p.id).sort());
  });
  it('409 when cms/content.json exists but is unreadable, also with a valid starter; nothing deleted', async () => {
    const orphan = await uploadPhoto();
    await env.CMS_BUCKET.put('cms/content.json', '{"schemaVersion":1,"meta":');
    const r = await authed('/api/cms/media/delete', { ids: [orphan.id] });
    expect(r.status).toBe(409);
    expect(await errorOf(r)).toBe('The site content cannot be read. Restore it from history before deleting photos.');
    await putStarter();
    expect((await authed('/api/cms/media/delete', { ids: [orphan.id] })).status).toBe(409);
    expect(await uploadKeys()).toEqual(keysOf(orphan.id).sort());
  });
  it('skips photos in active content or the starter; deletes the rest with one batch of listed keys; request order', async () => {
    const active = await uploadPhoto(); const starter = await uploadPhoto();
    const webp = await uploadPhoto(); const jpg = await uploadPhoto('jpg');
    const partial = 'ph-0000000000aa';
    await env.CMS_BUCKET.put(`images/uploads/${partial}-md.webp`, 'x');
    await env.CMS_BUCKET.put(`images/uploads/${partial}-sm.webp`, 'x');
    const never = 'ph-0000000000bb'; // tidak pernah diunggah: hapus idempoten → `deleted`
    await putStarter([starter]);
    await saveWith([active]);
    const { bucket, calls } = spyBucket();
    const r = await call(
      '/api/cms/media/delete',
      { method: 'POST', headers: { Cookie: await login(), 'Content-Type': 'application/json' }, body: JSON.stringify({ ids: [jpg.id, active.id, never, partial, starter.id, webp.id, jpg.id] }) },
      { CMS_BUCKET: bucket },
    );
    expect(r.status).toBe(200);
    expect(r.headers.get('Cache-Control')).toBe('no-store');
    expect(await r.json()).toEqual({ deleted: [jpg.id, never, partial, webp.id], skipped: [active.id, starter.id] });
    expect(calls.delete).toHaveLength(1);
    expect([...calls.delete[0]].sort()).toEqual(
      [...keysOf(jpg.id, 'jpg'), ...keysOf(partial, 'webp', ['md', 'sm']), ...keysOf(webp.id)].sort(),
    );
    expect(await uploadKeys()).toEqual([...keysOf(active.id), ...keysOf(starter.id)].sort());
  });
  it('skips the listing and the delete when every id is referenced', async () => {
    const p = await uploadPhoto();
    await saveWith([p]);
    const { bucket, calls } = spyBucket();
    const r = await call('/api/cms/media/delete', { method: 'POST', headers: { Cookie: await login(), 'Content-Type': 'application/json' }, body: JSON.stringify({ ids: [p.id] }) }, { CMS_BUCKET: bucket });
    expect(await r.json()).toEqual({ deleted: [], skipped: [p.id] });
    expect(calls.uploadLists).toBe(0);
    expect(calls.delete).toEqual([]);
  });
  it('a capped listing never reports unseen ids as deleted', async () => {
    const { bucket, calls } = spyBucket({ uploadList: endlessListing() });
    const target = 'ph-ffffffffffff';
    const r = await call('/api/cms/media/delete', { method: 'POST', headers: { Cookie: await login(), 'Content-Type': 'application/json' }, body: JSON.stringify({ ids: [target, 'ph-000000000001'] }) }, { CMS_BUCKET: bucket });
    expect(await r.json()).toEqual({ deleted: ['ph-000000000001'], skipped: [target] });
    expect(calls.uploadLists).toBe(MEDIA_LIST_MAX_PAGES);
    expect(calls.delete).toEqual([['images/uploads/ph-000000000001-lg.webp']]);
  });
});

describe('reset: details', () => {
  const CONFIRM = 'Type RESET to confirm.';
  const reset = () => authed('/api/cms/reset', { confirm: 'RESET' });

  it('with a valid starter: writes it as cms/content.json, archives the old version, keeps uploads', async () => {
    const p = await uploadPhoto(); const fromStarter = await uploadPhoto();
    const starter = await putStarter([fromStarter]);
    await saveWith([p]);
    const r = await reset();
    expect(r.status).toBe(200);
    const { ok, etag } = (await r.json()) as any;
    expect(ok).toBe(true);
    const live = await call('/api/cms/content');
    expect(live.headers.get('X-Content-Source')).toBe('r2');
    expect(live.headers.get('ETag')).toBe(etag);
    expect(((await live.json()) as any).hero.tagline).toBe('Starter klien');
    const stored = (await env.CMS_BUCKET.get('cms/content.json'))!;
    expect(stored.httpMetadata).toMatchObject({ contentType: 'application/json; charset=utf-8', cacheControl: 'no-store' });
    expect(await stored.text()).toBe(JSON.stringify(starter, null, 2));
    expect(await env.CMS_BUCKET.head(STARTER_KEY)).not.toBeNull();
    const h: any = await (await authed('/api/cms/history')).json();
    expect(h.versions).toHaveLength(1);
    const old: any = await (await authed(`/api/cms/history/${h.versions[0].id}`)).json();
    expect(old.photos.some((x: any) => x.id === p.id)).toBe(true);
    expect(await uploadKeys()).toEqual([...keysOf(p.id), ...keysOf(fromStarter.id)].sort());
    // Etag dari reset langsung bisa dipakai editor untuk menyimpan.
    const c = seedContent(); c.hero.tagline = 'sesudah reset';
    const saved = await post('/api/cms/content', JSON.stringify(c), { 'If-Match': etag });
    expect(saved.status).toBe(200);
  });
  it('with a valid starter and no cms/content.json yet: writes the starter, nothing to archive', async () => {
    await putStarter();
    const r = await reset();
    expect(r.status).toBe(200);
    expect((await call('/api/cms/content')).headers.get('X-Content-Source')).toBe('r2');
    expect((await env.CMS_BUCKET.list({ prefix: 'cms/history/' })).objects.filter((o) => o.key !== 'cms/history/index.json')).toEqual([]);
  });
  it('with an unreadable starter: 409, content unchanged, nothing archived', async () => {
    for (const bad of ['{"rusak":', JSON.stringify({ ...seedContent(), hero: { ...seedContent().hero, nameLine1: 'X'.repeat(40) } })]) {
      await resetBucket();
      const etag = await saveWith([]);
      await env.CMS_BUCKET.put(STARTER_KEY, bad);
      const before = await (await env.CMS_BUCKET.get('cms/content.json'))!.text();
      const r = await reset();
      expect(r.status).toBe(409);
      expect(await errorOf(r)).toBe('The starter content cannot be read. Contact the person who manages this site.');
      const after = (await env.CMS_BUCKET.get('cms/content.json'))!;
      expect(after.httpEtag).toBe(etag);
      expect(await after.text()).toBe(before);
      expect((await env.CMS_BUCKET.list({ prefix: 'cms/history/' })).objects).toEqual([]);
    }
  });
  it('without a starter: deletes cms/content.json and returns the seed etag', async () => {
    await saveWith([]);
    const r = await reset();
    expect(await r.json()).toEqual({ ok: true, etag: '"seed"' });
    expect(await env.CMS_BUCKET.head('cms/content.json')).toBeNull();
    expect((await call('/api/cms/content')).headers.get('ETag')).toBe('"seed"');
  });
  it('on an empty bucket it succeeds without writing anything', async () => {
    expect(await (await reset()).json()).toEqual({ ok: true, etag: '"seed"' });
    expect(await env.CMS_BUCKET.head('cms/content.json')).toBeNull();
  });
  it('400 unless the body is exactly { confirm: "RESET" }; 415, 401, 403, 413; content untouched', async () => {
    const etag = await saveWith([]);
    for (const body of ['bukan json', '{}', '[]', 'null', '"RESET"', JSON.stringify({ confirm: 'RESET ' }), JSON.stringify({ confirm: true })]) {
      const r = await post('/api/cms/reset', body);
      expect(r.status, body).toBe(400);
      expect(await errorOf(r)).toBe(CONFIRM);
    }
    const ok = JSON.stringify({ confirm: 'RESET' });
    expect((await post('/api/cms/reset', ok, { 'Content-Type': 'text/plain' })).status).toBe(415);
    expect((await call('/api/cms/reset', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: ok })).status).toBe(401);
    expect((await post('/api/cms/reset', ok, { Origin: 'https://evil.test' })).status).toBe(403);
    expect((await post('/api/cms/reset', JSON.stringify({ confirm: 'RESET', pad: 'x'.repeat(5000) }))).status).toBe(413);
    expect((await env.CMS_BUCKET.head('cms/content.json'))!.httpEtag).toBe(etag);
  });
});

describe('history API: details', () => {
  const NOT_FOUND = 'History version not found.';

  it('lists only id and savedAt, newest first, no-store; needs a session', async () => {
    let etag = await saveWith([]);
    etag = await saveWith([], etag);
    await saveWith([], etag);
    const r = await authed('/api/cms/history');
    expect(r.status).toBe(200);
    expect(r.headers.get('Cache-Control')).toBe('no-store');
    const { versions } = (await r.json()) as any;
    expect(versions).toHaveLength(2);
    for (const v of versions) expect(Object.keys(v).sort()).toEqual(['id', 'savedAt']);
    const index: any = await (await env.CMS_BUCKET.get('cms/history/index.json'))!.json();
    expect(versions.map((v: any) => v.id)).toEqual(index.versions.map((v: any) => v.id));
    expect(versions[0].savedAt >= versions[1].savedAt).toBe(true);
    expect((await call('/api/cms/history')).status).toBe(401);
  });
  it('an empty history is an empty list', async () => {
    expect(await (await authed('/api/cms/history')).json()).toEqual({ versions: [] });
  });
  it('returns the stored text of a version as JSON with no-store, even text that is not valid content', async () => {
    await env.CMS_BUCKET.put('cms/content.json', '{"rusak":');
    await saveWith([]);
    const { versions } = (await (await authed('/api/cms/history')).json()) as any;
    const r = await authed(`/api/cms/history/${versions[0].id}`);
    expect(r.status).toBe(200);
    expect(r.headers.get('Content-Type')).toBe('application/json; charset=utf-8');
    expect(r.headers.get('Cache-Control')).toBe('no-store');
    expect(r.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(await r.text()).toBe('{"rusak":');
  });
  it('404 for unknown or malformed ids, but 401 first without a session', async () => {
    await env.CMS_BUCKET.put('cms/history/index.json', JSON.stringify({ versions: [] }));
    const ids = ['index', 'abc', '2026-12-09T10-00-00.000Z.json', '..%2Findex.json', '2026-12-09T10:00:00.000Z', '2026-01-01T00-00-00.000Z', '%32026-01-01T00-00-00.000Z'];
    for (const id of ids) {
      const r = await authed(`/api/cms/history/${id}`);
      expect(r.status, id).toBe(404);
      expect(await errorOf(r)).toBe(NOT_FOUND);
      expect(r.headers.get('Cache-Control')).toBe('no-store');
      expect((await call(`/api/cms/history/${id}`)).status, id).toBe(401);
    }
  });
  it('router: HEAD works, other methods 405 with Allow, nested or empty ids are unknown endpoints', async () => {
    await env.CMS_BUCKET.put('cms/content.json', JSON.stringify(seedContent()));
    await saveWith([], (await env.CMS_BUCKET.head('cms/content.json'))!.httpEtag);
    const { versions } = (await (await authed('/api/cms/history')).json()) as any;
    const path = `/api/cms/history/${versions[0].id}`;
    const head = await call(path, { method: 'HEAD', headers: { Cookie: await login() } });
    expect(head.status).toBe(200);
    expect(await head.text()).toBe('');
    for (const p of [path, '/api/cms/history']) {
      const r = await authed(p, {});
      expect(r.status, p).toBe(405);
      expect(r.headers.get('Allow')).toBe('GET, HEAD');
    }
    for (const p of ['/api/cms/history/', `${path}/x`, '/api/cms/history/a/b']) {
      const r = await authed(p);
      expect(r.status, p).toBe(404);
      expect(await errorOf(r)).toBe('Unknown CMS endpoint.');
    }
  });
  it('isHistoryId matches the store format only', () => {
    for (const ok of ['2026-12-09T10-00-00.000Z', '2026-12-09T10-00-00.000Z-1', '2026-12-09T10-00-00.000Z-9999']) expect(isHistoryId(ok), ok).toBe(true);
    for (const bad of ['', 'index', '2026-12-09T10:00:00.000Z', '2026-12-09T10-00-00.000Z-', '2026-12-09T10-00-00.000Z-12345', '2026-12-09T10-00-00Z', '../2026-12-09T10-00-00.000Z', '2026-12-09T10-00-00.000Z.json']) {
      expect(isHistoryId(bad), bad).toBe(false);
    }
  });
});

// ---------- Review fixes (Task 8) ----------

const INDEX_KEY = 'cms/history/index.json';
const CONFLICT = 'The content was changed somewhere else. Reload?';
const uploadId = (n: number) => `ph-${String(n).padStart(12, '0')}`;
const resetNow = (over: Partial<Env> = {}) =>
  login().then((cookie) => call('/api/cms/reset', { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/json' }, body: JSON.stringify({ confirm: 'RESET' }) }, over));
const mediaList = async (over: Partial<Env> = {}) => call('/api/cms/media', { headers: { Cookie: await login() } }, over);
const mediaDelete = async (ids: string[], over: Partial<Env> = {}) =>
  call('/api/cms/media/delete', { method: 'POST', headers: { Cookie: await login(), 'Content-Type': 'application/json' }, body: JSON.stringify({ ids }) }, over);
const historyIds = async () => ((await (await env.CMS_BUCKET.get(INDEX_KEY))!.json()) as any).versions.map((v: any) => v.id) as string[];
const silence = () => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
};

/**
 * Listing foto yang terpotong di tengah foto: halaman 1 = id 1 lengkap + lg id 2; halaman n = md, sm id n + lg id
 * n+1. Setelah batas halaman, id 1…cap lengkap dan id cap+1 hanya lg-nya yang terlihat.
 */
const midPhotoListing = () => {
  let page = 0;
  return async () => {
    page += 1;
    const names =
      page === 1
        ? [`${uploadId(1)}-lg.webp`, `${uploadId(1)}-md.webp`, `${uploadId(1)}-sm.webp`, `${uploadId(2)}-lg.webp`]
        : [`${uploadId(page)}-md.webp`, `${uploadId(page)}-sm.webp`, `${uploadId(page + 1)}-lg.webp`];
    return { objects: names.map((n) => ({ key: UPLOADS + n, size: 1 })), truncated: true, cursor: `c${page}`, delimitedPrefixes: [] };
  };
};

/** Bucket yang menulis `cms/content.json` dari "tab lain" tepat sebelum `put` atau `head` pertama ke key itu. */
function racingBucket(trigger: 'put' | 'head') {
  const real = env.CMS_BUCKET;
  let raced = false;
  const deleted: any[] = [];
  const race = async (key: string, at: 'put' | 'head') => {
    if (at !== trigger || key !== 'cms/content.json' || raced) return;
    raced = true;
    await real.put('cms/content.json', 'diubah tab lain');
  };
  const bucket: any = {
    get: (key: string, opts?: any) => real.get(key, opts),
    list: (opts: any) => real.list(opts),
    head: async (key: string) => {
      await race(key, 'head');
      return real.head(key);
    },
    put: async (...args: any[]) => {
      await race(args[0], 'put');
      return (real.put as any)(...args);
    },
    delete: (keys: any) => {
      deleted.push(keys);
      return real.delete(keys);
    },
  };
  return { bucket, deleted, raced: () => raced };
}

describe('review fix 1: reset race', () => {
  it('starter branch: content.json changed between archive and put → 409, the other write survives', async () => {
    await putStarter();
    await saveWith([]);
    const { bucket, raced } = racingBucket('put');
    const r = await resetNow({ CMS_BUCKET: bucket });
    expect(raced()).toBe(true);
    expect(r.status).toBe(409);
    expect(await errorOf(r)).toBe(CONFLICT);
    expect(await (await env.CMS_BUCKET.get('cms/content.json'))!.text()).toBe('diubah tab lain');
  });
  it('no-starter branch: content.json changed between archive and delete → 409, nothing deleted', async () => {
    await saveWith([]);
    const { bucket, deleted, raced } = racingBucket('head');
    const r = await resetNow({ CMS_BUCKET: bucket });
    expect(raced()).toBe(true);
    expect(r.status).toBe(409);
    expect(await errorOf(r)).toBe(CONFLICT);
    expect(await (await env.CMS_BUCKET.get('cms/content.json'))!.text()).toBe('diubah tab lain');
    expect(deleted.flat()).not.toContain('cms/content.json');
  });
  it('archiveCurrent returns the archived etag, or null when content.json is absent', async () => {
    const e: Env = { ...(env as Env) };
    expect(await archiveCurrent(e)).toBeNull();
    const put = (await env.CMS_BUCKET.put('cms/content.json', JSON.stringify(seedContent())))!;
    expect(await archiveCurrent(e)).toBe(put.etag);
  });
  it('reset over a corrupt content.json archives the corrupt text, then writes the starter', async () => {
    const starter = await putStarter();
    await env.CMS_BUCKET.put('cms/content.json', '{"rusak":');
    const r = await reset();
    expect(r.status).toBe(200);
    const [id] = await historyIds();
    expect(await (await env.CMS_BUCKET.get(`cms/history/${id}.json`))!.text()).toBe('{"rusak":');
    expect(await (await env.CMS_BUCKET.get('cms/content.json'))!.text()).toBe(JSON.stringify(starter, null, 2));
  });
});

function reset() {
  return resetNow();
}

describe('review fix 2: review focus 4 × 5 (history index missing or corrupt)', () => {
  for (const mode of ['missing', 'corrupt'] as const) {
    const breakIndex = async () => {
      if (mode === 'missing') await env.CMS_BUCKET.delete(INDEX_KEY);
      else await env.CMS_BUCKET.put(INDEX_KEY, 'not json');
    };
    /** `old` hanya dirujuk riwayat; indeks lalu dirusak. */
    const historyOnlyPhoto = async () => {
      const old = await uploadPhoto();
      const etag = await saveWith([old]);
      await saveWith([], etag);
      await breakIndex();
      return old;
    };

    it(`index ${mode}: media list still marks a history-only photo`, async () => {
      silence();
      const old = await historyOnlyPhoto();
      const j: any = await (await mediaList()).json();
      expect(j.items.find((i: any) => i.id === old.id)).toMatchObject({ referenced: true, historyOnly: true });
    });
    it(`index ${mode}: media delete skips a history-only photo and keeps its files`, async () => {
      silence();
      const old = await historyOnlyPhoto();
      expect(await (await mediaDelete([old.id])).json()).toEqual({ deleted: [], skipped: [old.id] });
      expect(await uploadKeys()).toEqual(keysOf(old.id).sort());
    });
    it(`index ${mode}: reset succeeds; the rebuilt index holds the earlier versions plus the new one`, async () => {
      silence();
      let etag = await saveWith([]);
      etag = await saveWith([], etag);
      await saveWith([], etag);
      const before = await historyIds();
      expect(before).toHaveLength(2);
      await breakIndex();
      expect((await reset()).status).toBe(200);
      const after = await historyIds();
      expect(after).toHaveLength(3);
      expect(after.slice(1)).toEqual(before);
      expect(isHistoryId(after[0])).toBe(true);
      expect(before).not.toContain(after[0]);
    });
  }
});

describe('review fixes 3–5: starter state in media', () => {
  it('delete → 409 when cms/starter.json exists but is not JSON; files kept', async () => {
    silence();
    const p = await uploadPhoto();
    await env.CMS_BUCKET.put(STARTER_KEY, '{"rusak":');
    const r = await mediaDelete([p.id]);
    expect(r.status).toBe(409);
    expect(await errorOf(r)).toBe('The starter content cannot be read. Fix it before deleting photos.');
    expect(await uploadKeys()).toEqual(keysOf(p.id).sort());
  });
  it('media reads cms/starter.json once, reusing what readContent already read', async () => {
    silence();
    await env.CMS_BUCKET.put(STARTER_KEY, JSON.stringify({ schemaVersion: 1, photos: [] }));
    for (const withContent of [false, true]) {
      if (withContent) await env.CMS_BUCKET.put('cms/content.json', JSON.stringify(seedContent()));
      const { bucket, calls } = spyBucket();
      expect((await mediaList({ CMS_BUCKET: bucket })).status).toBe(200);
      expect(calls.get.filter((k) => k === STARTER_KEY), `content.json present: ${withContent}`).toHaveLength(1);
      const del = spyBucket();
      await mediaDelete([uploadId(1)], { CMS_BUCKET: del.bucket });
      expect(del.calls.get.filter((k) => k === STARTER_KEY)).toHaveLength(1);
    }
  });
  it('media list reports contentReadable and starterReadable', async () => {
    silence();
    const flags = async () => {
      const j: any = await (await mediaList()).json();
      return { contentReadable: j.contentReadable, starterReadable: j.starterReadable };
    };
    expect(await flags()).toEqual({ contentReadable: true, starterReadable: true });
    await env.CMS_BUCKET.put(STARTER_KEY, JSON.stringify({ schemaVersion: 1, photos: [] })); // JSON, tetapi tidak valid
    expect(await flags()).toEqual({ contentReadable: true, starterReadable: true });
    await env.CMS_BUCKET.put(STARTER_KEY, '{"rusak":');
    expect(await flags()).toEqual({ contentReadable: true, starterReadable: false });
    await putStarter();
    await env.CMS_BUCKET.put('cms/content.json', '{"rusak":');
    expect(await flags()).toEqual({ contentReadable: false, starterReadable: true });
    await env.CMS_BUCKET.put('cms/content.json', JSON.stringify(seedContent()));
    expect(await flags()).toEqual({ contentReadable: true, starterReadable: true });
  });
});

describe('review fix 6: a capped listing that ends mid-photo', () => {
  it('list leaves out the last id seen', async () => {
    silence();
    const { bucket } = spyBucket({ uploadList: midPhotoListing() });
    const j: any = await (await mediaList({ CMS_BUCKET: bucket })).json();
    expect(j.truncated).toBe(true);
    expect(j.count).toBe(MEDIA_LIST_MAX_PAGES);
    expect(j.items.map((i: any) => i.id)).toEqual(Array.from({ length: MEDIA_LIST_MAX_PAGES }, (_, i) => uploadId(i + 1)));
    expect(j.totalBytes).toBe(3 * MEDIA_LIST_MAX_PAGES);
  });
  it('delete skips the last id seen and never deletes its visible variant', async () => {
    silence();
    const cut = uploadId(MEDIA_LIST_MAX_PAGES + 1);
    const { bucket, calls } = spyBucket({ uploadList: midPhotoListing() });
    expect(await (await mediaDelete([cut, uploadId(5)], { CMS_BUCKET: bucket })).json()).toEqual({ deleted: [uploadId(5)], skipped: [cut] });
    expect(calls.delete).toHaveLength(1);
    expect([...calls.delete[0]].sort()).toEqual(keysOf(uploadId(5)).sort());
  });
});

describe('review fix 7: If-None-Match: * on GET', () => {
  it('uses head(), never get()', async () => {
    const p = await uploadPhoto();
    const { bucket, calls } = spyBucket();
    const r = await call(`/images/uploads/${p.id}-lg.webp`, { headers: { 'If-None-Match': '*' } }, { CMS_BUCKET: bucket });
    expect(r.status).toBe(304);
    expect(calls.get).toEqual([]);
    expect(calls.head).toEqual([`images/uploads/${p.id}-lg.webp`]);
    const missing = await call('/images/uploads/ph-aaaaaaaaaaaa-lg.webp', { headers: { 'If-None-Match': '*' } }, { CMS_BUCKET: bucket });
    expect(missing.status).toBe(404);
    expect(calls.get).toEqual([]);
  });
});

describe('review fix 8: one delete batch per history rebuild', () => {
  it('deletes at most 1000 stray history files per rebuild, with one call', async () => {
    silence();
    const real = env.CMS_BUCKET;
    const strays = Array.from({ length: 1500 }, (_, i) => `cms/history/2025-01-01T00-00-00.000Z-${i + 1}.json`);
    const deletes: string[][] = [];
    const bucket: any = {
      get: (key: string) => real.get(key),
      put: (...args: any[]) => (real.put as any)(...args),
      head: (key: string) => real.head(key),
      delete: (keys: any) => (deletes.push(keys), real.delete(keys)),
      list: async (opts: any) => {
        const page = opts.cursor === undefined ? 0 : Number(opts.cursor);
        const slice = strays.slice(page * 1000, page * 1000 + 1000);
        const more = (page + 1) * 1000 < strays.length;
        return { objects: slice.map((key) => ({ key })), truncated: more, cursor: more ? String(page + 1) : undefined, delimitedPrefixes: [] };
      },
    };
    await readHistoryIndex({ ...(env as Env), CMS_BUCKET: bucket });
    expect(deletes).toHaveLength(1);
    expect(deletes[0]).toHaveLength(1000);
  });
});

describe('review fix 9: subrequest budget (Free: 50 per invocation)', () => {
  const BUDGET = 45;

  /**
   * Kasus terburuk: `MAX_HISTORY=20`, indeks riwayat hilang, 20 file riwayat sungguhan (terbaru) ditambah file
   * lama lain di 5 halaman listing yang semuanya terpotong, dan listing foto yang terpotong di batas halaman.
   * Setiap panggilan R2 dan fetch ASSETS dihitung.
   */
  async function worstCase() {
    silence();
    const real = env.CMS_BUCKET;
    const recent = Array.from({ length: 20 }, (_, i) => `cms/history/2026-12-09T10-${String(i).padStart(2, '0')}-00.000Z.json`);
    for (const key of recent) await real.put(key, JSON.stringify(seedContent()));
    let historyPage = 0;
    const historyList = async () => {
      historyPage += 1;
      const old = Array.from({ length: 10 }, (_, i) => `cms/history/2025-01-01T00-00-00.000Z-${historyPage * 10 + i}.json`);
      const keys = historyPage === 1 ? [...recent, ...old] : old;
      return { objects: keys.map((key) => ({ key })), truncated: true, cursor: `h${historyPage}`, delimitedPrefixes: [] };
    };
    const uploadList = midPhotoListing();
    const calls: string[] = [];
    const bucket: any = {
      get: (key: string, opts?: any) => (calls.push(`get ${key}`), real.get(key, opts)),
      head: (key: string) => (calls.push(`head ${key}`), real.head(key)),
      put: (...args: any[]) => (calls.push(`put ${args[0]}`), (real.put as any)(...args)),
      delete: (keys: any) => (calls.push('delete'), real.delete(keys)),
      list: (opts: any) => {
        calls.push(`list ${opts?.prefix}`);
        if (opts?.prefix === 'cms/history/') return historyList();
        if (opts?.prefix === UPLOADS) return uploadList();
        return real.list(opts);
      },
    };
    const assets = fakeAssets();
    const countingAssets: any = { fetch: (input: any, init?: any) => (calls.push('assets'), assets.fetch(input, init)) };
    return { over: { CMS_BUCKET: bucket, ASSETS: countingAssets, MAX_HISTORY: '20' } as Partial<Env>, calls };
  }

  it('media list (content.json corrupt, no starter): 41', async () => {
    await env.CMS_BUCKET.put('cms/content.json', '{"rusak":');
    const { over, calls } = await worstCase();
    expect((await mediaList(over)).status).toBe(200);
    expect(calls).toHaveLength(41);
    expect(calls.length).toBeLessThanOrEqual(BUDGET);
  });
  it('media delete (no content.json, no starter): 42', async () => {
    const { over, calls } = await worstCase();
    const r = await mediaDelete([uploadId(1), uploadId(2)], over);
    expect(await r.json()).toEqual({ deleted: [uploadId(1), uploadId(2)], skipped: [] });
    expect(calls.filter((c) => c === 'delete')).toHaveLength(2); // pemulihan riwayat + hapus foto
    expect(calls).toHaveLength(42);
    expect(calls.length).toBeLessThanOrEqual(BUDGET);
  });
  it('reset without a starter: 35; with a starter: 34', async () => {
    for (const withStarter of [false, true]) {
      await resetBucket();
      if (withStarter) await putStarter();
      await env.CMS_BUCKET.put('cms/content.json', JSON.stringify(seedContent()));
      const { over, calls } = await worstCase();
      expect((await resetNow(over)).status).toBe(200);
      expect(calls, `starter: ${withStarter}`).toHaveLength(withStarter ? 34 : 35);
      expect(calls.length).toBeLessThanOrEqual(BUDGET);
    }
  });
});
