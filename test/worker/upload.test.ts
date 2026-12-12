// test/worker/upload.test.ts
import { afterEach, describe, it, expect, vi } from 'vitest';
import { env } from 'cloudflare:workers';
import { beforeEach } from 'vitest';
import { call, login, fakeImage, resetBucket, seedContent, ORIGIN } from './helpers';
import { validateContent } from '../../shared';
import { readBoundedBytes } from '../../worker/lib/http';
import { UPLOAD_QUOTA_MAX_PAGES } from '../../worker/routes/upload';
beforeEach(resetBucket);
afterEach(() => vi.restoreAllMocks());

function form(over: Partial<Record<'lg'|'md'|'sm', Uint8Array>> = {}, fields: Record<string, string> = {}) {
  const f = new FormData();
  f.set('lg', new Blob([over.lg ?? fakeImage('webp', 900_000)]));
  f.set('md', new Blob([over.md ?? fakeImage('webp', 250_000)]));
  f.set('sm', new Blob([over.sm ?? fakeImage('webp', 40_000)]));
  for (const [k, v] of Object.entries({ ext: 'webp', w: '2400', h: '1600', mdWidth: '1200', smWidth: '480', color: '#2B2622', ...fields })) f.set(k, v);
  return f;
}
const upload = async (f: FormData) => call('/api/cms/upload', { method: 'POST', headers: { Cookie: await login() }, body: f });
const stored = async () => (await env.CMS_BUCKET.list({ prefix: 'images/uploads/' })).objects.map((o) => o.key);

describe('upload', () => {
  it('stores three variants and returns a photo', async () => {
    const r = await upload(form());
    expect(r.status).toBe(200);
    const { photo } = (await r.json()) as any;
    expect(photo.id).toMatch(/^ph-[0-9a-f]{12}$/);
    expect(photo).toMatchObject({ src: `/images/uploads/${photo.id}`, ext: 'webp', w: 2400, h: 1600, variants: { sm: 480, md: 1200, lg: 2400 }, inMarquee: false });
    expect((await stored()).sort()).toEqual(['lg', 'md', 'sm'].map((v) => `images/uploads/${photo.id}-${v}.webp`).sort());
    const head = await env.CMS_BUCKET.head(`images/uploads/${photo.id}-lg.webp`);
    expect(head!.httpMetadata!.cacheControl).toBe('public, max-age=31536000, immutable');
  });
  it('rejects oversize md and writes nothing (review focus 3)', async () => {
    const r = await upload(form({ md: fakeImage('webp', 1_600_000) }));
    expect(r.status).toBe(413);
    expect(await stored()).toEqual([]);
  });
  it('rejects wrong magic bytes and writes nothing', async () => {
    const r = await upload(form({ sm: fakeImage('jpg', 40_000) }));
    expect(r.status).toBe(422);
    expect(await stored()).toEqual([]);
  });
  it('rejects bad dimensions', async () => expect((await upload(form({}, { w: '6000' }))).status).toBe(400));
  it('401 without session', async () => expect((await call('/api/cms/upload', { method: 'POST', body: form() })).status).toBe(401));
  it('409 at photo quota', async () => {
    const r = await call('/api/cms/upload', { method: 'POST', headers: { Cookie: await login() }, body: form() }, { MAX_PHOTOS: '0' });
    expect(r.status).toBe(409);
  });
});

// Tes tambahan

const MB = 1024 * 1024;
const errorOf = async (r: Response) => ((await r.json()) as { error: string }).error;
const enc = new TextEncoder();

/**
 * Body multipart sebagai stream tanpa `Content-Length`: satu field file `lg` berisi `fileBytes` byte
 * (chunk 64 KiB), mencatat berapa chunk yang sudah ditarik.
 */
function streamedMultipart(fileBytes: number) {
  const boundary = 'wp02-test-boundary';
  const head = enc.encode(`--${boundary}\r\nContent-Disposition: form-data; name="lg"; filename="lg.webp"\r\nContent-Type: image/webp\r\n\r\n`);
  const tail = enc.encode(`\r\n--${boundary}--\r\n`);
  const chunk = 64 * 1024;
  const total = Math.ceil(fileBytes / chunk);
  const counter = { pulled: 0, total };
  let sentHead = false;
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (!sentHead) {
        sentHead = true;
        controller.enqueue(head);
        return;
      }
      if (counter.pulled >= total) {
        controller.enqueue(tail);
        controller.close();
        return;
      }
      counter.pulled += 1;
      controller.enqueue(new Uint8Array(chunk));
    },
  });
  return { stream, counter, contentType: `multipart/form-data; boundary=${boundary}` };
}

/** Bungkus bucket R2 tes: catat panggilan, dengan `list`/`put` yang bisa diganti. */
function spyBucket(over: { list?: (opts: any) => Promise<any>; put?: (n: number, args: any[]) => Promise<any> } = {}) {
  const real = env.CMS_BUCKET;
  const calls = { list: 0, put: 0, putKeys: [] as string[], delete: [] as any[] };
  const bucket: any = {
    get: (key: string) => real.get(key),
    head: (key: string) => real.head(key),
    list: (opts: any) => {
      calls.list += 1;
      return over.list ? over.list(opts) : real.list(opts);
    },
    put: (...args: any[]) => {
      calls.put += 1;
      calls.putKeys.push(args[0]);
      return over.put ? over.put(calls.put, args) : (real.put as any)(...args);
    },
    delete: (keys: any) => {
      calls.delete.push(keys);
      return real.delete(keys);
    },
  };
  return { bucket, calls };
}

describe('upload: bounded body', () => {
  it('413 for a streamed multipart body over 6 MB without Content-Length; stops reading early, writes nothing', async () => {
    const { stream, counter, contentType } = streamedMultipart(7 * MB);
    const probe = new Request(ORIGIN + '/x', { method: 'POST', body: streamedMultipart(1).stream });
    expect(probe.headers.get('Content-Length')).toBeNull();
    const r = await call('/api/cms/upload', { method: 'POST', headers: { Cookie: await login(), 'Content-Type': contentType }, body: stream });
    expect(r.status).toBe(413);
    expect(await errorOf(r)).toBe('The upload is too large.');
    expect(counter.pulled).toBeLessThan(counter.total);
    expect(await stored()).toEqual([]);
  });
  it('413 when Content-Length lies (small declared, big actual)', async () => {
    const body = fakeImage('webp', 6 * MB + 1);
    const r = await call('/api/cms/upload', {
      method: 'POST',
      headers: { Cookie: await login(), 'Content-Type': 'multipart/form-data; boundary=x', 'Content-Length': '100' },
      body,
    });
    expect(r.status).toBe(413);
    expect(await errorOf(r)).toBe('The upload is too large.');
    expect(await stored()).toEqual([]);
  });
  it('413 on a declared Content-Length over 6 MB, before reading', async () => {
    const { stream, counter, contentType } = streamedMultipart(1024);
    const r = await call('/api/cms/upload', {
      method: 'POST',
      headers: { Cookie: await login(), 'Content-Type': contentType, 'Content-Length': String(6 * MB + 1) },
      body: stream,
    });
    expect(r.status).toBe(413);
    expect(counter.pulled).toBe(0);
  });
  it('accepts every variant at exactly its size limit (body still under 6 MB)', async () => {
    const r = await upload(form({ lg: fakeImage('webp', 4_194_304), md: fakeImage('webp', 1_572_864), sm: fakeImage('webp', 307_200) }));
    expect(r.status).toBe(200);
    expect(await stored()).toHaveLength(3);
  });
});

describe('upload: field checks', () => {
  it('415 when the body is not multipart/form-data', async () => {
    const r = await call('/api/cms/upload', { method: 'POST', headers: { Cookie: await login(), 'Content-Type': 'application/json' }, body: '{}' });
    expect(r.status).toBe(415);
    expect(await errorOf(r)).toBe('Uploads must be multipart/form-data.');
  });
  it('400 on a malformed multipart body', async () => {
    const r = await call('/api/cms/upload', {
      method: 'POST',
      headers: { Cookie: await login(), 'Content-Type': 'multipart/form-data; boundary=abc' },
      body: 'bukan multipart sama sekali',
    });
    expect(r.status).toBe(400);
    expect(await errorOf(r)).toBe('The upload is incomplete.');
  });
  it('400 for missing, string-instead-of-file, and invalid fields; nothing written', async () => {
    const missing = form();
    missing.delete('color');
    const noFile = form();
    noFile.delete('sm');
    const stringFile = form();
    stringFile.set('md', 'bukan file');
    const fileText = form();
    fileText.set('ext', new Blob(['webp']));
    const cases: FormData[] = [
      missing,
      noFile,
      stringFile,
      fileText,
      form({}, { ext: 'png' }),
      form({}, { color: '#2B262' }),
      form({}, { color: 'red' }),
      form({}, { h: '0' }),
      form({}, { h: '2401' }),
      form({}, { w: '1.5' }),
      form({}, { w: '-1' }),
      form({}, { w: '' }),
      form({}, { smWidth: '1300' }), // sm > md
      form({}, { mdWidth: '2500', w: '2400' }), // md > w
      form({}, { smWidth: '0' }),
    ];
    for (const f of cases) {
      const r = await upload(f);
      expect(r.status).toBe(400);
      expect(await errorOf(r)).toBe('The upload is incomplete.');
    }
    expect(await stored()).toEqual([]);
  });
  it('413 names the oversize variant', async () => {
    const lg = await upload(form({ lg: fakeImage('webp', 4_194_305) }));
    expect(lg.status).toBe(413);
    expect(await errorOf(lg)).toBe('File lg is too large.');
    const sm = await upload(form({ sm: fakeImage('webp', 307_201) }));
    expect(await errorOf(sm)).toBe('File sm is too large.');
    expect(await stored()).toEqual([]);
  });
  it('422 names the variant and ext; empty, PNG, and too-short files are rejected', async () => {
    const r = await upload(form({ sm: fakeImage('jpg', 40_000) }));
    expect(await errorOf(r)).toBe('File sm does not match the webp format.');
    const png = new Uint8Array(1000);
    png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const bad of [new Uint8Array(0), png, fakeImage('webp', 12).slice(0, 11)]) {
      const res = await upload(form({ lg: bad }));
      expect(res.status).toBe(422);
      expect(await errorOf(res)).toBe('File lg does not match the webp format.');
    }
    const jpgExt = await upload(form({}, { ext: 'jpg' }));
    expect(await errorOf(jpgExt)).toBe('File lg does not match the jpg format.');
    expect(await stored()).toEqual([]);
  });
  it('size is checked before magic bytes (oversize md with wrong bytes → 413)', async () => {
    expect((await upload(form({ md: fakeImage('jpg', 1_600_000) }))).status).toBe(413);
  });
  it('403 cross-origin, 405 with Allow on GET', async () => {
    const cross = await call('/api/cms/upload', { method: 'POST', headers: { Cookie: await login(), Origin: 'https://evil.test' }, body: form() });
    expect(cross.status).toBe(403);
    const get = await call('/api/cms/upload', { headers: { Cookie: await login() } });
    expect(get.status).toBe(405);
    expect(get.headers.get('Allow')).toBe('POST');
    expect(await stored()).toEqual([]);
  });
});

describe('upload: result', () => {
  it('jpg upload stores image/jpeg files with immutable cache', async () => {
    const r = await upload(form({ lg: fakeImage('jpg', 5000), md: fakeImage('jpg', 3000), sm: fakeImage('jpg', 1000) }, { ext: 'jpg' }));
    expect(r.status).toBe(200);
    const { photo } = (await r.json()) as any;
    expect(photo.ext).toBe('jpg');
    for (const v of ['sm', 'md', 'lg']) {
      const head = await env.CMS_BUCKET.head(`images/uploads/${photo.id}-${v}.jpg`);
      expect(head!.httpMetadata).toMatchObject({ contentType: 'image/jpeg', cacheControl: 'public, max-age=31536000, immutable' });
      expect(head!.size).toBe({ sm: 1000, md: 3000, lg: 5000 }[v]);
    }
    const webp = (await (await upload(form())).json()) as any;
    expect((await env.CMS_BUCKET.head(`images/uploads/${webp.photo.id}-sm.webp`))!.httpMetadata!.contentType).toBe('image/webp');
  });
  it('returns the full photo shape with fresh ids per upload', async () => {
    const a = ((await (await upload(form({}, { color: '#a1b2c3' }))).json()) as any).photo;
    const b = ((await (await upload(form())).json()) as any).photo;
    expect(a).toEqual({
      id: a.id,
      src: `/images/uploads/${a.id}`,
      ext: 'webp',
      variants: { sm: 480, md: 1200, lg: 2400 },
      w: 2400,
      h: 1600,
      color: '#a1b2c3',
      alt: '',
      caption: '',
      seriesId: null,
      inMarquee: false,
      focusX: 50,
      focusY: 50,
    });
    expect(b.id).not.toBe(a.id);
  });
  it('the returned photo passes the shared content validator', async () => {
    const cases: Record<string, string>[] = [{}, { w: '1600', h: '2400', mdWidth: '1600', smWidth: '1600' }, { w: '1', h: '1', mdWidth: '1', smWidth: '1' }];
    for (const fields of cases) {
      const { photo } = (await (await upload(form({}, fields))).json()) as any;
      const c = seedContent();
      c.photos.push(photo);
      const result = validateContent(c, { maxPhotos: 200 });
      expect(result.ok ? 'ok' : result.error).toBe('ok');
    }
  });
});

describe('upload: quota', () => {
  it('counts only -lg files; 409 message names the limit and nothing is written', async () => {
    const cookie = await login();
    const limited = (f: FormData) => call('/api/cms/upload', { method: 'POST', headers: { Cookie: cookie }, body: f }, { MAX_PHOTOS: '1' });
    // File sisa tanpa lg (misalnya upload yang terputus) tidak dihitung.
    await env.CMS_BUCKET.put('images/uploads/ph-000000000000-md.webp', 'x');
    await env.CMS_BUCKET.put('images/uploads/ph-000000000000-sm.webp', 'x');
    expect((await limited(form())).status).toBe(200);
    const before = (await stored()).sort();
    const r = await limited(form());
    expect(r.status).toBe(409);
    expect(await errorOf(r)).toBe('The limit of 1 photos has been reached. Delete old photos first.');
    expect((await stored()).sort()).toEqual(before);
  });
  it('the 409 at MAX_PHOTOS 0 writes nothing', async () => {
    const r = await call('/api/cms/upload', { method: 'POST', headers: { Cookie: await login() }, body: form() }, { MAX_PHOTOS: '0' });
    expect(await errorOf(r)).toBe('The limit of 0 photos has been reached. Delete old photos first.');
    expect(await stored()).toEqual([]);
  });
  it('list paging is bounded: an endless listing fails closed with 409 and no put', async () => {
    const { bucket, calls } = spyBucket({
      list: async () => ({ objects: [], truncated: true, cursor: 'next', delimitedPrefixes: [] }),
    });
    const r = await call('/api/cms/upload', { method: 'POST', headers: { Cookie: await login() }, body: form() }, { CMS_BUCKET: bucket });
    expect(r.status).toBe(409);
    expect(calls.list).toBe(UPLOAD_QUOTA_MAX_PAGES);
    expect(calls.put).toBe(0);
    // Free: 50 subrequest per invocation. Kasus terburuk = halaman list + 3 put + 1 delete rollback.
    expect(UPLOAD_QUOTA_MAX_PAGES + 3 + 1).toBeLessThanOrEqual(25);
  });
  it('stops listing as soon as the quota is reached', async () => {
    const lgPage = { objects: [{ key: 'images/uploads/ph-aaaaaaaaaaaa-lg.webp' }], truncated: true, cursor: 'next', delimitedPrefixes: [] };
    const { bucket, calls } = spyBucket({ list: async () => lgPage });
    const r = await call('/api/cms/upload', { method: 'POST', headers: { Cookie: await login() }, body: form() }, { CMS_BUCKET: bucket, MAX_PHOTOS: '2' });
    expect(r.status).toBe(409);
    expect(calls.list).toBe(2);
  });
});

describe('upload: failed write', () => {
  it('a failing put rolls back every variant with one batch delete and returns JSON 500 without request data in the log', async () => {
    const real = env.CMS_BUCKET;
    const { bucket, calls } = spyBucket({
      put: async (n, args) => {
        if (n === 2) throw new Error('R2 put failed');
        return (real.put as any)(...args);
      },
    });
    const logged: string[] = [];
    const spy = vi.spyOn(console, 'error').mockImplementation((line: string) => void logged.push(line));
    const r = await call('/api/cms/upload', { method: 'POST', headers: { Cookie: await login() }, body: form() }, { CMS_BUCKET: bucket });
    spy.mockRestore();
    expect(r.status).toBe(500);
    expect(r.headers.get('Content-Type')).toContain('application/json');
    expect(await errorOf(r)).toBe('The upload could not be saved. Try again.');
    expect(calls.delete).toHaveLength(1);
    expect(calls.delete[0]).toHaveLength(3);
    expect(await stored()).toEqual([]);
    expect(logged).toHaveLength(1);
    const entry = JSON.parse(logged[0]);
    expect(entry).toMatchObject({ message: 'cms upload write failed, rolled back', rolledBack: true });
    expect(entry.id).toMatch(/^ph-[0-9a-f]{12}$/);
    expect(logged[0]).not.toContain('wp02_cms_session');
    expect(logged[0]).not.toContain('2B2622');
  });
  it('a failing rollback is logged and still answers JSON 500', async () => {
    const { bucket } = spyBucket({
      put: async () => {
        throw new Error('R2 put failed');
      },
    });
    bucket.delete = async () => {
      throw new Error('R2 delete failed');
    };
    const logged: string[] = [];
    const spy = vi.spyOn(console, 'error').mockImplementation((line: string) => void logged.push(line));
    const r = await call('/api/cms/upload', { method: 'POST', headers: { Cookie: await login() }, body: form() }, { CMS_BUCKET: bucket });
    spy.mockRestore();
    expect(r.status).toBe(500);
    expect(JSON.parse(logged[0])).toMatchObject({ message: 'cms upload write failed, rolled back', rolledBack: false });
  });
});

describe('readBoundedBytes', () => {
  it('joins chunks and allows exactly max bytes; empty body is zero bytes', async () => {
    const stream = new ReadableStream<Uint8Array>({
      start(c) {
        c.enqueue(new Uint8Array([1, 2]));
        c.enqueue(new Uint8Array([3]));
        c.close();
      },
    });
    const r = await readBoundedBytes(new Request(ORIGIN + '/x', { method: 'POST', body: stream }), 3);
    expect(r.ok && [...r.bytes]).toEqual([1, 2, 3]);
    const empty = await readBoundedBytes(new Request(ORIGIN + '/x', { method: 'POST' }), 3);
    expect(empty.ok && empty.bytes.byteLength).toBe(0);
  });
  it('413 while streaming without Content-Length, and on a declared length over max before reading', async () => {
    const { stream, counter } = streamedMultipart(1 * MB);
    expect(await readBoundedBytes(new Request(ORIGIN + '/x', { method: 'POST', body: stream }), 128 * 1024)).toMatchObject({ ok: false, status: 413 });
    expect(counter.pulled).toBeLessThan(counter.total);
    const declared = new Request(ORIGIN + '/x', { method: 'POST', headers: { 'Content-Length': '9999' }, body: 'x' });
    expect(await readBoundedBytes(declared, 4096)).toMatchObject({ ok: false, status: 413 });
    expect(declared.bodyUsed).toBe(false);
  });
});

describe('upload: review fixes (Task 7)', () => {
  it('writes sm, md, then lg, so an interrupted upload never counts against the quota', async () => {
    const { bucket, calls } = spyBucket();
    const r = await call('/api/cms/upload', { method: 'POST', headers: { Cookie: await login() }, body: form() }, { CMS_BUCKET: bucket });
    expect(r.status).toBe(200);
    expect(calls.putKeys.map((k) => k.replace(/^images\/uploads\/ph-[0-9a-f]{12}-/, ''))).toEqual(['sm.webp', 'md.webp', 'lg.webp']);
  });
  it('422 when only md has the wrong format (under its size limit)', async () => {
    const r = await upload(form({ md: fakeImage('jpg', 250_000) }));
    expect(r.status).toBe(422);
    expect(await errorOf(r)).toBe('File md does not match the webp format.');
    expect(await stored()).toEqual([]);
  });
  it('a throwing list() gives JSON 500 and writes nothing', async () => {
    const { bucket, calls } = spyBucket({
      list: async () => {
        throw new Error('R2 list failed');
      },
    });
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const r = await call('/api/cms/upload', { method: 'POST', headers: { Cookie: await login() }, body: form() }, { CMS_BUCKET: bucket });
    expect(r.status).toBe(500);
    expect(r.headers.get('Content-Type')).toContain('application/json');
    expect(calls.put).toBe(0);
    expect(await stored()).toEqual([]);
  });
  it('400 for multipart/form-data without a boundary', async () => {
    const r = await call('/api/cms/upload', {
      method: 'POST',
      headers: { Cookie: await login(), 'Content-Type': 'multipart/form-data' },
      body: 'ini bukan multipart',
    });
    expect(r.status).toBe(400);
    expect(await errorOf(r)).toBe('The upload is incomplete.');
    expect(await stored()).toEqual([]);
  });
});
