// Penulisan ulang index.html untuk `/`, `/index.html`, `/admin`, dan `/admin/*` (PRD §5.1): konten aktif disisipkan
// inline, plus meta SEO/OG, preload foto hero, dan JSON-LD, supaya halaman pertama tampil tanpa menunggu fetch.
//
// Rute ini jalan di setiap kunjungan (paket Free: CPU 10 ms per request), jadi kerjanya dibatasi: satu `readContent`
// (satu `get` R2 di jalur normal), satu loop yang berhenti begitu foto hero dan foto OG ketemu, satu `safeJson` atas
// konten, lalu `HTMLRewriter` yang men-stream body aset tanpa menampungnya.
import type { Env } from '../env';
import { instagramProfileUrl, photoSrcSet, photoVariantUrl, type Photo, type PortfolioContent } from '../../shared';
import { applySecurityHeaders, describeError, imageBaseFrom } from './http';
import { readContent } from './store';

const JSON_ESCAPES: Readonly<Record<string, string>> = {
  '<': '\\u003c',
  '>': '\\u003e',
  '&': '\\u0026',
  '\u2028': '\\u2028',
  '\u2029': '\\u2029',
};

/**
 * JSON yang aman disisipkan di dalam `<script>`: `<`, `>`, `&`, U+2028, dan U+2029 ditulis sebagai escape `\uXXXX`,
 * sehingga teks pengguna tidak bisa menutup tag (`</script>`, `<!--`) dan hasilnya tetap JSON yang setara.
 */
export function safeJson(value: unknown): string {
  return (JSON.stringify(value) ?? 'null').replace(/[<>&\u2028\u2029]/g, (ch) => JSON_ESCAPES[ch]);
}

const ATTR_ESCAPES: Readonly<Record<string, string>> = { '&': '&amp;', '"': '&quot;', '<': '&lt;', '>': '&gt;' };

/** Nilai atribut HTML dalam tanda kutip ganda: `&`, `"`, `<`, `>` di-escape. */
export function escapeAttr(value: string): string {
  return value.replace(/[&"<>]/g, (ch) => ATTR_ESCAPES[ch]);
}

/** `/admin` dan `/admin/*`: halaman CMS, tidak untuk diindeks. */
export function isAdminPath(pathname: string): boolean {
  return pathname === '/admin' || pathname.startsWith('/admin/');
}

export function isHtmlResponse(res: Response): boolean {
  return (res.headers.get('Content-Type') ?? '').toLowerCase().includes('text/html');
}

/** Nilai `content` per tag meta, berkunci `name:<name>` atau `property:<property>`. */
type MetaValues = ReadonlyMap<string, string>;

interface Rewrite {
  lang: string;
  accent: string;
  title: string;
  meta: MetaValues;
  /** Disisipkan di akhir `<head>`. Hanya dibangun dari `safeJson`/`escapeAttr` dan teks tetap. */
  headHtml: string;
}

/**
 * Header respons HTML. Validator (`ETag`, `Last-Modified`) dibuang karena isi halaman ikut berubah bersama konten
 * di R2, sedangkan permintaan ke ASSETS sudah dibersihkan dari header kondisional (lihat `serveAsset`), jadi
 * halaman ini tidak pernah dijawab 304. `Content-Length` dibuang bila body ditulis ulang.
 */
function htmlHeaders(source: Headers, imageBase: string, admin: boolean, rewritten: boolean): Headers {
  const headers = new Headers(source);
  headers.delete('ETag');
  headers.delete('Last-Modified');
  if (rewritten) {
    headers.delete('Content-Length');
    headers.delete('Accept-Ranges');
  }
  headers.set('Cache-Control', 'no-cache');
  if (admin) headers.set('X-Robots-Tag', 'noindex');
  applySecurityHeaders(headers, imageBase);
  return headers;
}

/** URL absolut: path yang diawali `/` diselesaikan terhadap origin situs; URL `IMAGE_BASE_URL` sudah absolut. */
function absoluteUrl(url: string, siteBase: string): string {
  return url.startsWith('/') ? new URL(url, siteBase).href : url;
}

function personJsonLd(content: PortfolioContent): Record<string, unknown> {
  const { meta, hero, contact } = content;
  const person: Record<string, unknown> = { '@context': 'https://schema.org', '@type': 'Person', name: meta.fullName };
  if (hero.eyebrow) person.jobTitle = hero.eyebrow;
  if (meta.location) person.address = { '@type': 'PostalAddress', addressLocality: meta.location };
  // Semua URL sosial sudah divalidasi skema sebagai http(s); yang kosong dibuang.
  const sameAs = [instagramProfileUrl(contact), contact.tiktokUrl, contact.youtubeUrl].filter((link) => link !== '');
  if (sameAs.length > 0) person.sameAs = sameAs;
  return person;
}

function buildRewrite(content: PortfolioContent, url: URL, env: Env, imageBase: string, admin: boolean): Rewrite {
  const { meta, hero, theme } = content;
  const ogPhotoId = meta.ogPhotoId || hero.photoId;
  let heroPhoto: Photo | undefined;
  let ogPhoto: Photo | undefined;
  for (const photo of content.photos) {
    if (photo.id === hero.photoId) heroPhoto = photo;
    if (photo.id === ogPhotoId) ogPhoto = photo;
    if (heroPhoto && ogPhoto) break;
  }

  // Foto demo dan foto unggahan tanpa `IMAGE_BASE_URL` berupa path; diselesaikan terhadap `meta.siteUrl` (origin
  // situs yang dikonfigurasi) atau origin request.
  const siteBase = meta.siteUrl || url.origin;
  // Root situs yang bersih: path, query, dan fragment di `meta.siteUrl` dibuang.
  const ogUrl = new URL('/', siteBase).href;
  const ogImage = ogPhoto ? absoluteUrl(photoVariantUrl(ogPhoto, 'md', imageBase), siteBase) : '';
  const title = meta.siteTitle || meta.fullName;
  const description = meta.siteDescription || hero.tagline;

  const metaValues = new Map<string, string>([
    ['name:description', description],
    ['property:og:title', title],
    ['property:og:description', description],
    ['property:og:url', ogUrl],
    ['property:og:image:alt', `${meta.fullName}, portfolio`],
    ['name:twitter:title', title],
    ['name:twitter:description', description],
  ]);
  if (ogImage) {
    metaValues.set('property:og:image', ogImage);
    metaValues.set('name:twitter:image', ogImage);
  }

  const siteConfig = { imageBaseUrl: imageBase, templateVersion: env.TEMPLATE_VERSION, supportContact: env.SUPPORT_CONTACT };
  const head: string[] = [];
  if (admin) head.push('<meta name="robots" content="noindex">');
  if (heroPhoto) {
    const srcset = escapeAttr(photoSrcSet(heroPhoto, imageBase, ['md', 'lg']));
    head.push(`<link rel="preload" as="image" imagesrcset="${srcset}" imagesizes="100vw" fetchpriority="high">`);
  }
  head.push(`<script type="application/ld+json">${safeJson(personJsonLd(content))}</script>`);
  // Konten tersimpan ≤ 512 KB (batas simpan, PRD §10.2; starter dan seed dibuat dengan batas yang sama), dan
  // JSON ringkas dari konten tervalidasi tidak lebih besar dari body simpan itu. `safeJson` hanya memperpanjang
  // karakter `<`, `>`, `&`, U+2028, dan U+2029.
  head.push(`<script type="application/json" id="cms-content">${safeJson(content)}</script>`);
  head.push(`<script type="application/json" id="site-config">${safeJson(siteConfig)}</script>`);

  return { lang: meta.lang, accent: theme.accent, title, meta: metaValues, headHtml: head.join('\n') };
}

function metaKey(el: Element): string | null {
  const property = el.getAttribute('property');
  if (property !== null) return `property:${property}`;
  const name = el.getAttribute('name');
  return name !== null ? `name:${name}` : null;
}

function rewriter(plan: Rewrite): HTMLRewriter {
  // `setAttribute` di runtime hanya meng-escape `"` (dicek 2026-12-10: `<`, `>`, `&` lolos mentah), jadi nilai
  // di-escape lengkap lebih dulu. Hasil `escapeAttr` tidak berisi `"`, sehingga runtime tidak mengubahnya lagi;
  // tes atribut di html.test.ts menangkap bila perilaku runtime berubah (escape ganda).
  const setAttr = (el: Element, name: string, value: string): void => {
    el.setAttribute(name, escapeAttr(value));
  };
  return new HTMLRewriter()
    .on('html', {
      element(el) {
        setAttr(el, 'lang', plan.lang);
        setAttr(el, 'data-accent', plan.accent);
      },
    })
    .on('head > title', {
      element(el) {
        // Teks di-escape oleh runtime (`&`, `<`, `>`).
        el.setInnerContent(plan.title);
      },
    })
    .on('head > meta', {
      element(el) {
        const key = metaKey(el);
        const value = key === null ? undefined : plan.meta.get(key);
        if (value !== undefined) setAttr(el, 'content', value);
      },
    })
    .on('head', {
      element(el) {
        el.append(plan.headHtml, { html: true });
      },
    });
}

/**
 * Tulis ulang respons HTML aset (status 200, `text/html`) dengan konten aktif. `HEAD` hanya mendapat header (tanpa
 * membaca R2). Bila konten tidak terbaca sama sekali (seed bawaan juga gagal), HTML asli dikirim apa adanya dengan
 * header keamanan dan `no-cache`; loader klien mengambil konten sendiri.
 */
export async function rewriteHtml(res: Response, req: Request, env: Env): Promise<Response> {
  const url = new URL(req.url);
  const imageBase = imageBaseFrom(env);
  const admin = isAdminPath(url.pathname);
  const init = (rewritten: boolean): ResponseInit => ({
    status: res.status,
    statusText: res.statusText,
    headers: htmlHeaders(res.headers, imageBase, admin, rewritten),
  });

  if (req.method === 'HEAD') {
    await res.body?.cancel();
    return new Response(null, init(true));
  }

  let plan: Rewrite;
  try {
    const { content } = await readContent(env, url.origin);
    plan = buildRewrite(content, url, env, imageBase, admin);
  } catch (error) {
    console.warn(JSON.stringify({ message: 'html rewrite skipped, serving original index.html', path: url.pathname, error: describeError(error) }));
    return new Response(res.body, init(false));
  }
  return new Response(rewriter(plan).transform(res).body, init(true));
}
