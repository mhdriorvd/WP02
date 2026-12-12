// test/worker/html.test.ts
import { describe, it, expect, vi, afterEach } from 'vitest';
import { env } from 'cloudflare:workers';
import { beforeEach } from 'vitest';
import { call, seedContent, resetBucket, fakeAssets, INDEX_HTML, INDEX_HTML_ETAG } from './helpers';
import { escapeAttr, safeJson } from '../../worker/lib/html';
import type { Env } from '../../worker/env';
beforeEach(resetBucket);

const html = async (path = '/', overrides = {}) => { const r = await call(path, {}, overrides); return { r, t: await r.text() }; };
const inline = (t: string, id: string) => JSON.parse(t.match(new RegExp(`<script type="application/json" id="${id}">(.*?)</script>`, 's'))![1]);

describe('html rewrite', () => {
  it('injects lang, accent, title, og image (absolute md)', async () => {
    const { r, t } = await html();
    expect(t).toContain('<html lang="en" data-accent="tungsten">');
    // HTMLRewriter mempertahankan ` />` dari tag aslinya; hanya penutup tag yang disesuaikan (Task 9 Step 4).
    expect(t).toMatch(/<meta property="og:image" content="https:\/\/site\.test\/images\/demo\/ph-demo-hero01-md\.webp" \/>/);
    expect(r.headers.get('Cache-Control')).toBe('no-cache');
  });
  it('inlines content and site config', async () => {
    const { t } = await html('/', { IMAGE_BASE_URL: 'https://img.raka.my.id' });
    expect(inline(t, 'cms-content').hero.photoId).toBe('ph-demo-hero01');
    expect(inline(t, 'site-config')).toEqual({ imageBaseUrl: 'https://img.raka.my.id', templateVersion: '0.1.0', supportContact: '' });
  });
  it('preloads hero srcset', async () => expect((await html()).t).toContain('imagesrcset="/images/demo/ph-demo-hero01-md.webp 1200w, /images/demo/ph-demo-hero01-lg.webp 2400w"'));
  it('escapes hostile user text (review focus 2)', async () => {
    const c = seedContent();
    c.hero.tagline = '</script><script>alert(1)</script> \u2028 "kutip" 📷';
    c.meta.siteTitle = 'Raka "The" <Fotografer>';
    await env.CMS_BUCKET.put('cms/content.json', JSON.stringify(c));
    const { t } = await html();
    expect(t).not.toContain('<script>alert(1)</script>');
    expect(inline(t, 'cms-content').hero.tagline).toBe(c.hero.tagline);
    expect(t).toContain('&lt;Fotografer&gt;</title>');
    expect(t).not.toContain('<Fotografer>');
  });
  it('falls back to seed when R2 content is corrupt (review focus 1)', async () => {
    await env.CMS_BUCKET.put('cms/content.json', '{broken');
    const { r, t } = await html();
    expect(r.status).toBe(200);
    expect(inline(t, 'cms-content').meta.fullName).toBe('M. Rio Rivalda');
  });
  it('admin is noindex', async () => {
    const { r, t } = await html('/admin');
    expect(r.headers.get('X-Robots-Tag')).toBe('noindex');
    expect(t).toContain('<meta name="robots" content="noindex">');
  });
  it('CSP allows the image host only when configured', async () => {
    expect((await html('/', { IMAGE_BASE_URL: 'https://img.raka.my.id' })).r.headers.get('Content-Security-Policy')).toContain('img-src \'self\' data: blob: https://img.raka.my.id');
    expect((await html()).r.headers.get('Content-Security-Policy')).toContain("img-src 'self' data: blob:;");
  });
  it('uses uploaded photo with IMAGE_BASE_URL for og:image', async () => {
    const c = seedContent();
    c.photos.push({ ...c.photos[0], id: 'ph-0123456789ab', src: '/images/uploads/ph-0123456789ab', seriesId: null });
    c.meta.ogPhotoId = 'ph-0123456789ab';
    await env.CMS_BUCKET.put('cms/content.json', JSON.stringify(c));
    expect((await html('/', { IMAGE_BASE_URL: 'https://img.raka.my.id' })).t).toContain('content="https://img.raka.my.id/images/uploads/ph-0123456789ab-md.webp"');
  });
});

// ---------- tambahan di luar plan (keputusan lead Task 9) ----------

/** Nilai atribut `content` dari `<meta {attr}="{key}" …>`, atau `null`. */
const metaContent = (t: string, attr: 'name' | 'property', key: string): string | null =>
  t.match(new RegExp(`<meta ${attr}="${key}" content="([^"]*)"`))?.[1] ?? null;
/** Isi mentah (belum di-parse) sebuah `<script>` inline. */
const rawScript = (t: string, open: string): string => t.match(new RegExp(`${open}(.*?)</script>`, 's'))![1];
const ldJson = (t: string) => JSON.parse(rawScript(t, '<script type="application/ld\\+json">'));

async function putContent(c: unknown): Promise<void> {
  await env.CMS_BUCKET.put('cms/content.json', JSON.stringify(c));
}

/** Pembungkus CMS_BUCKET yang mencatat setiap panggilan binding R2. */
function countingBucket(log: string[]): R2Bucket {
  const real = env.CMS_BUCKET;
  const wrapped = {
    head: (key: string) => { log.push(`head ${key}`); return real.head(key); },
    get: (key: string, options?: any) => { log.push(`get ${key}`); return real.get(key, options); },
    put: (key: string, value: any, options?: any) => { log.push(`put ${key}`); return real.put(key, value, options); },
    delete: (keys: string | string[]) => { log.push('delete'); return real.delete(keys); },
    list: (options?: R2ListOptions) => { log.push('list'); return real.list(options); },
  };
  return wrapped as unknown as R2Bucket;
}

/** Pembungkus ASSETS yang mencatat setiap request (setelah dinormalisasi jadi `Request`). */
function recordingAssets(log: Request[], inner: Fetcher = fakeAssets()): Fetcher {
  const fetchAsset = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const request = new Request(input, init);
    log.push(request);
    return inner.fetch(request);
  };
  return { fetch: fetchAsset } as unknown as Fetcher;
}

/** ASSETS dengan rute tambahan di atas `fakeAssets()`. */
function assetsWith(routes: Record<string, (request: Request) => Response | Promise<Response>>): Fetcher {
  const inner = fakeAssets();
  const fetchAsset = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const request = new Request(input, init);
    const route = routes[new URL(request.url).pathname];
    return route ? route(request) : inner.fetch(request);
  };
  return { fetch: fetchAsset } as unknown as Fetcher;
}

describe('safeJson and escapeAttr', () => {
  it('safeJson escapes <, >, &, U+2028, U+2029 and round-trips', () => {
    const value = { s: '</script><!-- a & b \u2028 c \u2029 "q" 📷' };
    const out = safeJson(value);
    expect(out).not.toMatch(/[<>&\u2028\u2029]/);
    expect(out).toContain('\\u003c/script\\u003e');
    expect(out).toContain('\\u0026');
    expect(out).toContain('\\u2028');
    expect(out).toContain('\\u2029');
    expect(JSON.parse(out)).toEqual(value);
  });
  it('escapeAttr escapes &, ", <, >', () => {
    expect(escapeAttr('a & "b" <c> &amp;')).toBe('a &amp; &quot;b&quot; &lt;c&gt; &amp;amp;');
  });
  it('inline JSON in the page has no raw U+2028, U+2029 or &', async () => {
    const c = seedContent();
    c.hero.tagline = 'Wedding & potret \u2028 baris \u2029 akhir';
    await putContent(c);
    const { t } = await html();
    const raw = rawScript(t, '<script type="application/json" id="cms-content">');
    expect(raw).not.toMatch(/[<>&\u2028\u2029]/);
    expect(JSON.parse(raw).hero.tagline).toBe(c.hero.tagline);
  });
});

describe('html rewrite: meta tags and structured data', () => {
  it('fills title, description, og:* and twitter:* from content', async () => {
    const c = seedContent();
    const { t } = await html();
    const ogImage = 'https://site.test/images/demo/ph-demo-hero01-md.webp';
    expect(t).toContain(`<title>${c.meta.siteTitle}</title>`);
    expect(metaContent(t, 'name', 'description')).toBe(c.meta.siteDescription);
    expect(metaContent(t, 'property', 'og:title')).toBe(c.meta.siteTitle);
    expect(metaContent(t, 'property', 'og:description')).toBe(c.meta.siteDescription);
    expect(metaContent(t, 'name', 'twitter:title')).toBe(c.meta.siteTitle);
    expect(metaContent(t, 'name', 'twitter:description')).toBe(c.meta.siteDescription);
    expect(metaContent(t, 'property', 'og:image')).toBe(ogImage);
    expect(metaContent(t, 'name', 'twitter:image')).toBe(ogImage);
    expect(metaContent(t, 'property', 'og:image:alt')).toBe('M. Rio Rivalda, portfolio');
    expect(metaContent(t, 'property', 'og:url')).toBe('https://site.test/');
    expect(metaContent(t, 'property', 'og:type')).toBe('website');
  });
  it('og:url and og:image follow meta.siteUrl; og:image follows meta.ogPhotoId', async () => {
    const c = seedContent();
    const other = c.photos.find((p) => p.id !== c.hero.photoId)!;
    c.meta.siteUrl = 'https://raka.my.id';
    c.meta.ogPhotoId = other.id;
    await putContent(c);
    let { t } = await html();
    expect(metaContent(t, 'property', 'og:url')).toBe('https://raka.my.id/');
    expect(metaContent(t, 'property', 'og:image')).toBe(`https://raka.my.id${other.src}-md.${other.ext}`);
    c.meta.siteUrl = 'https://raka.my.id/';
    await putContent(c);
    ({ t } = await html());
    expect(metaContent(t, 'property', 'og:url')).toBe('https://raka.my.id/');
    expect(metaContent(t, 'property', 'og:image')).toBe(`https://raka.my.id${other.src}-md.${other.ext}`);
  });
  it('og:url is the clean site root even when meta.siteUrl has a path, query or fragment', async () => {
    const c = seedContent();
    c.meta.siteUrl = 'https://raka.my.id/?ref=ig#top';
    await putContent(c);
    let { t } = await html();
    expect(metaContent(t, 'property', 'og:url')).toBe('https://raka.my.id/');
    expect(metaContent(t, 'property', 'og:image')).toBe('https://raka.my.id/images/demo/ph-demo-hero01-md.webp');
    c.meta.siteUrl = 'https://raka.my.id/portfolio/';
    await putContent(c);
    ({ t } = await html());
    expect(metaContent(t, 'property', 'og:url')).toBe('https://raka.my.id/');
  });
  it('description tags fall back to hero.tagline when meta.siteDescription is empty', async () => {
    const c = seedContent();
    c.meta.siteDescription = '';
    c.hero.tagline = 'Tagline hero sebagai deskripsi';
    await putContent(c);
    const { t } = await html();
    expect(metaContent(t, 'name', 'description')).toBe('Tagline hero sebagai deskripsi');
    expect(metaContent(t, 'property', 'og:description')).toBe('Tagline hero sebagai deskripsi');
    expect(metaContent(t, 'name', 'twitter:description')).toBe('Tagline hero sebagai deskripsi');
  });
  it('escapes & in <title>', async () => {
    const c = seedContent();
    c.meta.siteTitle = 'A & B &amp;';
    await putContent(c);
    const { t } = await html();
    expect(t).toContain('<title>A &amp; B &amp;amp;</title>');
    expect(metaContent(t, 'property', 'og:title')).toBe('A &amp; B &amp;amp;');
  });
  it('uploaded og photo without IMAGE_BASE_URL is absolute on the site origin', async () => {
    const c = seedContent();
    c.photos.push({ ...c.photos[0], id: 'ph-0123456789ab', src: '/images/uploads/ph-0123456789ab', seriesId: null });
    c.meta.ogPhotoId = 'ph-0123456789ab';
    await putContent(c);
    expect(metaContent((await html()).t, 'property', 'og:image')).toBe('https://site.test/images/uploads/ph-0123456789ab-md.webp');
  });
  it('escapes quotes, <, > and & in meta attributes', async () => {
    const c = seedContent();
    c.meta.siteDescription = 'Foto "terbaik" <b>& bersih</b> &amp;';
    c.meta.fullName = 'Raka "R" <Pradipta>';
    await putContent(c);
    const { t } = await html();
    const escaped = 'Foto &quot;terbaik&quot; &lt;b&gt;&amp; bersih&lt;/b&gt; &amp;amp;';
    expect(metaContent(t, 'name', 'description')).toBe(escaped);
    expect(metaContent(t, 'property', 'og:description')).toBe(escaped);
    expect(metaContent(t, 'name', 'twitter:description')).toBe(escaped);
    expect(metaContent(t, 'property', 'og:image:alt')).toBe('Raka &quot;R&quot; &lt;Pradipta&gt;, portfolio');
    expect(t).not.toContain('<b>');
    expect(t).not.toContain('<Pradipta>');
  });
  it('preload link carries imagesizes and fetchpriority', async () => {
    expect((await html()).t).toContain(
      '<link rel="preload" as="image" imagesrcset="/images/demo/ph-demo-hero01-md.webp 1200w, /images/demo/ph-demo-hero01-lg.webp 2400w" imagesizes="100vw" fetchpriority="high">',
    );
  });
  it('JSON-LD Person from meta, hero eyebrow and the Instagram handle', async () => {
    // Handle contoh dipasang agar sameAs dari handle teruji; LinkedIn dan Website seed dikosongkan supaya hanya Instagram yang diuji.
    const c = seedContent();
    c.contact.instagramHandle = 'contoh.demo';
    c.contact.linkedinUrl = '';
    c.contact.websiteUrl = '';
    expect(c.contact.instagramUrl).toBe('');
    await putContent(c);
    let { t } = await html();
    expect(ldJson(t)).toEqual({
      '@context': 'https://schema.org',
      '@type': 'Person',
      name: c.meta.fullName,
      jobTitle: c.hero.eyebrow,
      address: { '@type': 'PostalAddress', addressLocality: c.meta.location },
      sameAs: [`https://www.instagram.com/${c.contact.instagramHandle}/`],
    });
    c.contact.instagramUrl = 'https://instagram.com/contoh.demo';
    c.hero.eyebrow = '</script> & co';
    await putContent(c);
    ({ t } = await html());
    expect(ldJson(t).sameAs).toEqual(['https://instagram.com/contoh.demo']);
    expect(ldJson(t).jobTitle).toBe('</script> & co');
    expect(rawScript(t, '<script type="application/ld\\+json">')).not.toMatch(/[<>&]/);
  });
  it('JSON-LD sameAs lists LinkedIn, website, TikTok and YouTube, drops empty ones, and is omitted when none', async () => {
    const c = seedContent();
    c.contact.instagramHandle = '';
    c.contact.linkedinUrl = 'https://www.linkedin.com/in/raka';
    c.contact.websiteUrl = 'https://raka.my.id';
    c.contact.tiktokUrl = 'https://www.tiktok.com/@raka.demo';
    c.contact.youtubeUrl = 'https://www.youtube.com/@rakademo';
    await putContent(c);
    let { t } = await html();
    expect(ldJson(t).sameAs).toEqual([
      'https://www.linkedin.com/in/raka',
      'https://raka.my.id',
      'https://www.tiktok.com/@raka.demo',
      'https://www.youtube.com/@rakademo',
    ]);
    c.contact.linkedinUrl = '';
    c.contact.websiteUrl = '';
    c.contact.tiktokUrl = '';
    c.contact.youtubeUrl = '';
    await putContent(c);
    ({ t } = await html());
    expect(ldJson(t)).not.toHaveProperty('sameAs');
  });
  it('public pages are not noindex; /admin/* (SPA fallback) is', async () => {
    const home = await html();
    expect(home.r.headers.get('X-Robots-Tag')).toBeNull();
    expect(home.t).not.toContain('name="robots"');
    const nested = await html('/admin/media');
    expect(nested.r.status).toBe(200);
    expect(nested.r.headers.get('X-Robots-Tag')).toBe('noindex');
    expect(nested.t).toContain('<meta name="robots" content="noindex">');
    expect(inline(nested.t, 'cms-content').meta.fullName).toBe('M. Rio Rivalda');
  });
});

describe('html rewrite: caching and conditional requests', () => {
  it('fake ASSETS would answer 304 to a matching If-None-Match', async () => {
    const r = await fakeAssets().fetch('https://site.test/', { headers: { 'If-None-Match': INDEX_HTML_ETAG } });
    expect(r.status).toBe(304);
  });
  it('strips conditional and range headers: stale If-None-Match still gets 200 with current content', async () => {
    const c = seedContent();
    c.meta.siteTitle = 'Judul baru setelah simpan';
    await putContent(c);
    const seen: Request[] = [];
    const r = await call(
      '/',
      { headers: { 'If-None-Match': INDEX_HTML_ETAG, 'If-Modified-Since': 'Wed, 09 Dec 2026 00:00:00 GMT', Range: 'bytes=0-10' } },
      { ASSETS: recordingAssets(seen) },
    );
    const t = await r.text();
    expect(r.status).toBe(200);
    expect(t).toContain('<title>Judul baru setelah simpan</title>');
    expect(inline(t, 'cms-content').meta.siteTitle).toBe('Judul baru setelah simpan');
    expect(seen).toHaveLength(1);
    for (const name of ['If-None-Match', 'If-Modified-Since', 'Range']) expect(seen[0].headers.get(name)).toBeNull();
    expect(r.headers.get('ETag')).toBeNull();
    expect(r.headers.get('Last-Modified')).toBeNull();
    expect(r.headers.get('Content-Length')).toBeNull();
    expect(r.headers.get('Cache-Control')).toBe('no-cache');
  });
});

describe('html rewrite: R2 and ASSETS budget', () => {
  const run = async (path: string, init: RequestInit = {}) => {
    const r2: string[] = [];
    const assets: Request[] = [];
    const r = await call(path, init, { CMS_BUCKET: countingBucket(r2), ASSETS: recordingAssets(assets) });
    return { r, t: await r.text(), r2, assets: assets.map((a) => new URL(a.url).pathname) };
  };
  it('happy path: one R2 get and one ASSETS fetch', async () => {
    await putContent(seedContent());
    const { r, r2, assets } = await run('/');
    expect(r.status).toBe(200);
    expect(r2).toEqual(['get cms/content.json']);
    expect(assets).toEqual(['/']);
  });
  it('empty bucket: content and starter gets, then the bundled seed', async () => {
    const { r2, assets } = await run('/');
    expect(r2).toEqual(['get cms/content.json', 'get cms/starter.json']);
    expect(assets).toEqual(['/', '/content.json']);
  });
  it('HEAD returns the HTML headers without a body and without touching R2', async () => {
    const { r, t, r2, assets } = await run('/admin', { method: 'HEAD' });
    expect(r.status).toBe(200);
    expect(t).toBe('');
    expect(r.headers.get('Content-Type')).toContain('text/html');
    expect(r.headers.get('Cache-Control')).toBe('no-cache');
    expect(r.headers.get('X-Robots-Tag')).toBe('noindex');
    expect(r.headers.get('Content-Security-Policy')).toContain("default-src 'self'");
    expect(r.headers.get('ETag')).toBeNull();
    expect(r.headers.get('Content-Length')).toBeNull();
    expect(r2).toEqual([]);
    expect(assets).toEqual(['/admin', '/']);
  });
});

describe('html rewrite: client sites never show the demo persona', () => {
  it('corrupt cms/content.json + valid cms/starter.json serves the starter everywhere', async () => {
    const s = seedContent();
    s.meta.fullName = 'Sinta Maharani';
    s.meta.siteTitle = 'Sinta Maharani, fotografer keluarga di Surabaya';
    s.meta.siteDescription = 'Foto keluarga yang santai, di rumah atau di taman kota.';
    s.meta.location = 'Surabaya, Indonesia';
    s.meta.footerText = '© {year} Sinta Maharani.';
    expect(JSON.stringify(s)).not.toContain('Raka Pradipta');
    await env.CMS_BUCKET.put('cms/starter.json', JSON.stringify(s));
    await env.CMS_BUCKET.put('cms/content.json', '{broken');
    const r2: string[] = [];
    const r = await call('/', {}, { CMS_BUCKET: countingBucket(r2) });
    const t = await r.text();
    expect(r.status).toBe(200);
    expect(t).not.toContain('Raka Pradipta');
    expect(t).toContain('<title>Sinta Maharani, fotografer keluarga di Surabaya</title>');
    expect(metaContent(t, 'property', 'og:title')).toBe(s.meta.siteTitle);
    expect(metaContent(t, 'name', 'description')).toBe(s.meta.siteDescription);
    expect(metaContent(t, 'property', 'og:image:alt')).toBe('Sinta Maharani, portfolio');
    expect(ldJson(t)).toMatchObject({ name: 'Sinta Maharani', address: { addressLocality: 'Surabaya, Indonesia' } });
    expect(inline(t, 'cms-content').meta.fullName).toBe('Sinta Maharani');
    expect(r2).toEqual(['get cms/content.json', 'get cms/starter.json']);
  });
});

describe('html rewrite: fallbacks and pass-through', () => {
  afterEach(() => vi.restoreAllMocks());

  it('content unreadable even from the seed: original HTML, security headers, no-cache, structured warning', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const assets = assetsWith({ '/content.json': () => new Response('Not found', { status: 404 }) });
    const r = await call('/', {}, { ASSETS: assets });
    expect(r.status).toBe(200);
    expect(await r.text()).toBe(INDEX_HTML);
    expect(r.headers.get('Cache-Control')).toBe('no-cache');
    expect(r.headers.get('Content-Security-Policy')).toContain("default-src 'self'");
    expect(r.headers.get('X-Content-Type-Options')).toBe('nosniff');
    const logged = warn.mock.calls.map((args) => JSON.parse(String(args[0])));
    expect(logged).toContainEqual(expect.objectContaining({ message: expect.stringContaining('html rewrite skipped'), path: '/' }));
  });
  it('non-200 asset responses pass through untouched with security headers', async () => {
    const missing = await call('/missing.js');
    expect(missing.status).toBe(404);
    expect(await missing.text()).toBe('Not found');
    expect(missing.headers.get('Cache-Control')).toBeNull();
    expect(missing.headers.get('Content-Security-Policy')).toContain("default-src 'self'");

  });
  it('3xx from ASSETS (/index.html → /) reaches the client untouched instead of being followed', async () => {
    // Seperti `fetch`: redirect diikuti kecuali request meminta `redirect: 'manual'`.
    const assets = assetsWith({
      '/index.html': (request) =>
        request.redirect === 'manual'
          ? new Response(null, { status: 307, headers: { Location: '/' } })
          : fakeAssets().fetch(new URL('/', request.url), { method: request.method, headers: request.headers }),
    });
    const r2: string[] = [];
    const redirect = await call('/index.html', {}, { ASSETS: assets, CMS_BUCKET: countingBucket(r2) });
    expect(redirect.status).toBe(307);
    expect(redirect.headers.get('Location')).toBe('/');
    expect(await redirect.text()).toBe('');
    expect(redirect.headers.get('Cache-Control')).toBeNull();
    expect(redirect.headers.get('X-Frame-Options')).toBe('DENY');
    expect(r2).toEqual([]);
  });
  it('R2 get throwing on GET /: original HTML, security headers, no-cache, structured warning', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const failing = {
      get: async () => {
        throw new Error('R2 unavailable');
      },
    } as unknown as R2Bucket;
    const r = await call('/', {}, { CMS_BUCKET: failing });
    expect(r.status).toBe(200);
    expect(await r.text()).toBe(INDEX_HTML);
    expect(r.headers.get('Cache-Control')).toBe('no-cache');
    expect(r.headers.get('Content-Security-Policy')).toContain("default-src 'self'");
    const logged = warn.mock.calls.map((args) => JSON.parse(String(args[0])));
    expect(logged).toContainEqual(
      expect.objectContaining({ message: expect.stringContaining('html rewrite skipped'), path: '/', error: 'Error: R2 unavailable' }),
    );
  });
  it('non-HTML 200 asset responses pass through untouched with security headers', async () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg"><title>x</title></svg>';
    const assets = assetsWith({
      '/admin/logo.svg': () =>
        new Response(svg, { headers: { 'Content-Type': 'image/svg+xml', ETag: '"svg1"', 'Cache-Control': 'public, max-age=3600' } }),
    });
    const r2: string[] = [];
    const overrides: Partial<Env> = { ASSETS: assets, CMS_BUCKET: countingBucket(r2) };
    const r = await call('/admin/logo.svg', {}, overrides);
    expect(r.status).toBe(200);
    expect(await r.text()).toBe(svg);
    expect(r.headers.get('ETag')).toBe('"svg1"');
    expect(r.headers.get('Cache-Control')).toBe('public, max-age=3600');
    expect(r.headers.get('X-Robots-Tag')).toBeNull();
    expect(r.headers.get('Content-Security-Policy')).toContain("default-src 'self'");
    expect(r2).toEqual([]);
  });
});
