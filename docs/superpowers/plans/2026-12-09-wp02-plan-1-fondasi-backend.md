# WP02 Plan 1: Fondasi & Backend, Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Repo WP02 berdiri sendiri dengan skema konten baru (satu modul bersama untuk browser dan Worker), seed demo dengan foto placeholder, dan Worker Cloudflare lengkap (auth, konten + ETag + riwayat, upload multipart 3 varian, media, reset, penyajian foto, penulisan ulang HTML). Semuanya teruji, plus frontend stub yang membaca konten inline.

**Architecture:** Satu Worker + static assets (tanpa Pages Functions). `run_worker_first` hanya untuk rute yang perlu, supaya aman di paket Free. Validasi skema ada di `shared/`, dipakai Worker sekarang dan CMS di Plan 4. Logika keamanan dipindahkan dari `WP01/functions/_shared/cms.ts` ke `worker/lib/`. Dev lokal memakai `@cloudflare/vite-plugin` (Worker + R2 lokal di dalam `vite dev`), menggantikan dev plugin 900 baris di WP01.

**Tech Stack:** React 19, Vite, TypeScript strict, Tailwind CSS v4, GSAP ≥ 3.13, Lenis, Cloudflare Workers + R2, Wrangler, `@cloudflare/vite-plugin`, Vitest (`^4.1 || ^5`) + `@cloudflare/vitest-plugin` (`cloudflareTest()`), sharp (hanya untuk skrip placeholder).

**Catatan dokumentasi Cloudflare (dicek 2026-12-09, panduan React + Vite di Workers):** plugin Cloudflare dipasang **setelah** `react()` dengan bentuk `cloudflare({ viteEnvironment: { name: "worker" } })`. `assets.directory` **tidak** diisi, karena plugin mengarahkannya ke output client. `vite build` menghasilkan `dist/client`, kode Worker, dan `wrangler.json` hasil generate; `npx wrangler deploy` otomatis memakai file hasil generate itu. Tes Worker memakai `cloudflareTest()` dari `@cloudflare/vitest-plugin`, dengan `env` diimpor dari `cloudflare:workers` dan `createExecutionContext` dari `cloudflare:test`. Apakah pola `"/"` di `run_worker_first` hanya cocok untuk root dan ikut menangkap navigasi belum dijelaskan dokumentasi, jadi dibuktikan di Task 10 Step 5.

**Spec:** `docs/superpowers/specs/2026-12-09-wp02-fotografer-portfolio-design.md` (PRD, disetujui owner 2026-12-09). Rujukan kode lama: `C:\RIO\WEB\WP01` (baca saja, jangan diubah).

**Urutan plan WP02:** 1 Fondasi & backend (dokumen ini) → 2 Halaman publik statis + responsif → 3 Efek gerak → 4 CMS admin + pipeline upload → 5 Skrip deploy per klien + uji penerimaan. Plan 2–5 ditulis setelah plan sebelumnya selesai.

## Global Constraints

- Runtime: **Worker + static assets**, bukan Pages. Folder `functions/` WP01 tidak dibawa (PRD §7.2, §14.0).
- `run_worker_first` hanya: `/`, `/index.html`, `/admin`, `/admin/*`, `/api/*`, `/content.json`, `/images/uploads/*` (PRD §5.1).
- Tidak ada passcode default di kode, seed, atau bundle. Passcode hanya dari secret `CMS_PASSCODE`; lokal dari `.dev.vars` (PRD §7.2, §10.9).
- Cookie sesi: `HttpOnly; SameSite=Strict; Path=/api/cms; Secure` (bila https), TTL 8 jam, HMAC dengan kunci `SHA-256(CMS_SESSION_SECRET || 0x00 || SHA-256(passcode))`, sehingga mengganti passcode mengeluarkan semua sesi (PRD §10.9; review Task 5).
- Secret yang lemah dianggap belum dipasang (gagal tertutup, muncul di `missingConfig`): `CMS_SESSION_SECRET` < 32 karakter, `CMS_PASSCODE` < 12 karakter, atau masih nilai contoh `.dev.vars.example`. Login hanya lewat https, kecuali host dev lokal (localhost, 127.0.0.0/8, ::1, LAN 10/8, 172.16/12, 192.168/16) (review Task 5).
- Ukuran JSON konten maksimal `512 * 1024` byte (PRD §10.2).
- Upload: lg ≤ 4 MB, md ≤ 1,5 MB, sm ≤ 300 KB; magic byte harus cocok dengan `ext`; id server `ph-<12 hex>`; `Cache-Control: public, max-age=31536000, immutable` (PRD §10.4).
- **Key R2 foto = path tanpa slash depan**: `images/uploads/ph-<12hex>-<sm|md|lg>.<webp|jpg>`. Ini menyelesaikan beda antara PRD §10.4 (`uploads/…`) dan §5.1 (key sama dengan path, agar custom domain `img.<domain>` bisa menyajikan langsung). Konsekuensinya, custom domain R2 juga membuka `cms/content.json` dan `cms/history/*`. Itu aman karena konten tidak berisi rahasia (passcode tidak pernah disimpan di konten).
- **Flake lingkungan yang dikenal:** `npm run test:unit` kadang gagal sebelum tes berjalan dengan `Vitest failed to find the current suite` / "Tests no tests", biasanya pada run pertama setelah file diubah. Pemicu yang terbukti (2026-12-09): menjalankan tes bergantian dari PowerShell (cwd `c:\\…`) dan Git Bash (cwd `C:/…`); beberapa run setelah pindah shell gagal, lalu pulih sendiri. Mematikan `fsModuleCache` tidak menolong. Juga muncul 2–3 run setelah file atau tsconfig berubah, lalu pulih sendiri (Vitest 5.1.2, versi stabil terbaru). **Jalankan semua perintah npm/tes dari Bash saja.** Bila muncul, jalankan ulang sampai tiga kali; bila lolos, itu bukan kegagalan kode.
- `IMAGE_BASE_URL` hanya dipakai untuk `src` yang diawali `/images/uploads/`; foto demo (`/images/demo/`) selalu dari origin situs (PRD §5.1).
- Riwayat: `MAX_HISTORY` dari env (10 di Free); indeks di `cms/history/index.json` (PRD §5.1 aturan 4, §10.8).
- Pesan error API untuk pengguna berbahasa Indonesia (PRD §10.2).
- Batas: seri 8, stat 4, paket 4, foto marquee 36, foto total = `MAX_PHOTOS` (default 200) (PRD §10.2).
- Skrip harus jalan di PowerShell Windows: pakai Node, bukan bash (PRD §5).
- Penggunaan GSAP: versi ≥ 3.13 (PRD §5).
- **`@cloudflare/vite-plugin` ditahan di `^1.72.x`** (keputusan setelah review Task 1, 2026-12-09). Versi 2.x menolak `wrangler.toml` dan meminta migrasi `npx cf migrate` ke `cloudflare.config.ts`. Jalur 1.x tidak menerima perbaikan lagi dan membawa wrangler/miniflare-nya sendiri, jadi **migrasi ke 2.x wajib dilakukan sebelum skrip deploy Plan 5 ditulis**, supaya skrip itu langsung memakai format config akhir.
- Tipe Worker dibuat dengan `npm run cf-typegen` (output `worker/worker-configuration.d.ts`, di-commit, interface global `WranglerEnv`). Jalankan ulang setiap kali `wrangler.toml` berubah. Sejak `[secrets] required` ditambahkan (2026-12-09), `.dev.vars` tidak lagi memengaruhi hasil typegen, jadi hasilnya sama dengan CI. `worker/env.ts` berisi `export type Env = WranglerEnv;`.

## Aturan Workers (dari `/workers-best-practices` + dokumen Cloudflare, 2026-12-09)

Berlaku untuk semua kode di `worker/` (Task 5–9). Implementer **dan** reviewer memeriksa daftar ini. Angka paket Free diambil dari dokumen Cloudflare (`/workers/platform/limits/`, `/observability/pricing/`).

- **Batas paket Free:** CPU **10 ms per request**, memori 128 MB per isolate, 50 subrequest per invocation, 100.000 request/hari, body request maks 100 MB. Rute `/` (setiap kunjungan) harus ringan: parse + migrasi + validasi + HTMLRewriter saja; tanpa hashing lambat (PBKDF2/bcrypt), tanpa loop bersarang atas foto. Bila log produksi (Plan 5) menunjukkan `cpuTime` rute `/` > 5 ms, tambahkan cache per isolate berkunci etag R2.
- **Subrequest:** anggap setiap panggilan binding R2 bisa dihitung sebagai subrequest. Hapus banyak objek dengan **satu** `bucket.delete(keys[])` (≤ 1000 key), bukan loop per objek (hapus media, reset, pemangkasan riwayat). `list` berhalaman dengan batas iterasi.
- **Body tidak dibaca tanpa batas:** `readBoundedText` membaca body sebagai stream dengan penghitung byte dan berhenti (413) begitu melewati batas, termasuk saat `Content-Length` tidak ada; **jangan** memakai `request.text()` lalu mengukur (WP01 melakukan ini). Upload (diputuskan saat Task 7, menggantikan aturan 411 lama): baca paling banyak 6 MB dengan `readBoundedBytes` (stream + penghitung byte, sama seperti `readBoundedText`), lalu parse dengan `new Response(bytes, { headers: { 'Content-Type': ct } }).formData()`; **jangan** memanggil `request.formData()` langsung. `Content-Length` tidak wajib. Foto dari R2 dikirim dengan `object.body` (stream), tidak pernah `arrayBuffer()`.
- **Rahasia:** passcode dibandingkan dengan SHA-256 kedua sisi + `crypto.subtle.timingSafeEqual` (tanpa cek panjang lebih dulu); tanda tangan sesi diverifikasi dengan `crypto.subtle.verify`. Token dan id acak hanya dari `crypto.getRandomValues`/`crypto.randomUUID`, **tidak pernah** `Math.random`.
- **Promise:** setiap promise di-`await`, di-`return`, atau diserahkan ke `ctx.waitUntil(...)`. Jangan destrukturisasi `ctx`. Penulisan yang harus konsisten (konten, arsip riwayat, indeks) di-`await` sebelum respons.
- **Penanganan error:** satu `try/catch` di `fetch` utama → JSON `{ error }` 500 + `console.error(JSON.stringify({ message, path, error }))`. Rute HTML: bila rewrite gagal, kirim `index.html` asli tanpa modifikasi (loader klien mengambil konten sendiri). Tanpa `ctx.passThroughOnException()`.
- **Log:** JSON terstruktur (`console.log(JSON.stringify({...}))`). **Tidak pernah** mencatat passcode, cookie, token sesi, isi body, atau IP mentah.
- **State modul:** tidak ada variabel modul yang menyimpan data per request. Pengecualian yang disengaja: penghitung gagal login per isolate (lihat Task 5), yang hanya menyimpan hash kunci klien dan hitungan.
- **Tipe:** `Env` berasal dari tipe hasil `wrangler types` (`WranglerEnv`), bukan ditulis tangan. Tanpa `any` pada `env`/handler, tanpa `as unknown as`.
- **Tanpa modul `node:`** di `worker/` dan `shared/`. Konfigurasi tidak memakai `nodejs_compat`, dan integrasi Vitest menyuntikkan flag itu otomatis sehingga tes tetap lolos walau deploy akan gagal.
- **Tes:** cakup hasil `null` dari R2 `get`/`head` dan objek yang hilang di tengah operasi.

## Review Focus

1. **`cms/content.json` di R2 rusak** (JSON terpotong): `GET /`, `GET /content.json`, dan `GET /api/cms/content` tetap 200 dengan seed, bukan 500. Tes: Task 6 dan Task 9.
2. **Teks pengguna berisi `</script>`, `"`, `<`, emoji, atau U+2028** di nama, tagline, atau judul situs: JSON inline dan atribut meta di-escape, dan HTML tetap valid. Tes: Task 9.
3. **Upload setengah jadi** (md terlalu besar atau sm magic byte salah): tidak ada satu pun file yang tertinggal di R2. Tes: Task 7.
4. **`cms/history/index.json` hilang atau rusak**: simpan, reset, dan daftar media tetap jalan, dan indeks dibangun ulang dari daftar objek. Tes: Task 6 dan Task 8.
5. **Foto yang hanya dirujuk versi riwayat** ditolak saat dihapus, agar "Muat versi ini" tidak menghasilkan gambar rusak. Tes: Task 8.

---

## File Structure

```
WP02/
  package.json, tsconfig.json, tsconfig.worker.json, tsconfig.test.json, vite.config.ts,
  vitest.config.ts (unit: shared + src/lib), vitest.workers.config.ts (Worker),
  wrangler.toml, .gitignore, .dev.vars.example, index.html, README.md
  shared/
    schema/types.ts      tipe PortfolioContent dan turunannya
    schema/limits.ts     LIMITS, ACCENT_IDS, regex
    schema/validate.ts   validateContent()
    schema/migrate.ts    CURRENT_SCHEMA_VERSION, migrateContent()
    accents.ts           ACCENT_PRESETS (hex) + contrastRatio()
    photos.ts            photoVariantUrl(), photoSrcSet(), collectPhotoIds(), parseUploadFileName()
    index.ts             re-export
  worker/
    index.ts             router
    env.ts               interface Env
    lib/http.ts          jsonResponse, applySecurityHeaders, readBoundedText, isSameOriginRequest, requireJsonContentType
    lib/auth.ts          sesi, passcode, rate limit (port dari WP01)
    lib/store.ts         readContent, writeContent, history index
    lib/html.ts          rewriteHtml()
    routes/{status,auth,content,upload,images,media,reset,history}.ts
  src/
    main.tsx, App.tsx (stub), index.css
    lib/siteData.ts      parseInlineJson, loadContent, getSiteConfig
    hooks/useSmoothScroll.ts, hooks/useModalDialog.ts, components/ErrorBoundary.tsx, utils/url.ts  (disalin dari WP01 apa adanya)
  public/
    content.json         seed demo (dibuat skrip)
    images/demo/*.webp   placeholder (dibuat skrip)
    favicon.svg
  scripts/
    demo-content.mjs     sumber seed (objek konten tanpa daftar foto)
    make-demo.mjs        bikin placeholder + tulis public/content.json
  test/
    shared/*.test.ts, src/*.test.ts
    worker/helpers.ts, worker/*.test.ts
```

---

### Task 1: Bootstrap repo dan toolchain

**Files:**
- Create: `package.json`, `tsconfig.json`, `tsconfig.worker.json`, `vite.config.ts`, `vitest.config.ts`, `vitest.workers.config.ts`, `wrangler.toml`, `.gitignore`, `.dev.vars.example`, `index.html`, `src/main.tsx`, `src/App.tsx`, `src/index.css`, `worker/index.ts`, `worker/env.ts`, `test/worker/helpers.ts`, `test/worker/smoke.test.ts`
- Copy apa adanya dari WP01: `src/hooks/useSmoothScroll.ts`, `src/hooks/useModalDialog.ts`, `src/components/ErrorBoundary.tsx`, `src/utils/url.ts`, `public/favicon.svg`

**Interfaces:**
- Produces: `Env` (di `worker/env.ts`). **Diperbarui 2026-12-09 (workers-best-practices):** `export type Env = WranglerEnv;`, yaitu tipe hasil `npm run cf-typegen`, dengan secret dideklarasikan di `wrangler.toml` lewat `[secrets] required = ["CMS_PASSCODE", "CMS_SESSION_SECRET"]` (deploy gagal bila secret belum di-set). Bentuk lama di bawah hanya sebagai catatan sejarah:
  ```ts
  export interface Env {
    CMS_BUCKET: R2Bucket; ASSETS: Fetcher;
    CMS_PASSCODE?: string; CMS_SESSION_SECRET?: string;
    IMAGE_BASE_URL: string; TEMPLATE_VERSION: string;
    MAX_PHOTOS: string; MAX_HISTORY: string; SUPPORT_CONTACT: string;
  }
  ```
- Produces: test helper `test/worker/helpers.ts`: `ORIGIN = 'https://site.test'`, `PASSCODE = 'test-passcode-123'`, `resetBucket(): Promise<void>` (hapus semua objek R2 lewat `list` + `delete`; setiap file tes Worker memanggil `beforeEach(resetBucket)`, karena isolasi storage per tes tidak dijamin dokumentasi), `call(path: string, init?: RequestInit, overrides?: Partial<Env>): Promise<Response>` (memanggil `worker.fetch(request, env, createExecutionContext())` langsung, dengan `env` dari `cloudflare:workers`, `ASSETS` palsu, dan header `Origin: ORIGIN` otomatis untuk method selain GET), `login(): Promise<string>` (mengembalikan `name=value` cookie), `fakeAssets(): Fetcher` (melayani `/` dan `/index.html` dari string `INDEX_HTML` berisi semua tag meta yang ditulis ulang di Task 9, serta `/content.json` dari `public/content.json`; selain itu 404).

- [ ] **Step 1: Init repo dan salin file yang dipakai ulang**

```powershell
cd C:\RIO\WEB\WP02
git init -b main
```
Salin lima file "copy apa adanya" dari WP01. Jangan salin `functions/`, `src/components/*` lain, `src/data`, `src/types`, `src/context`, `vite.config.ts`, atau gambar WP01.

- [ ] **Step 2: Tulis `package.json`**

`name: "wp02-template"`, `private: true`, `type: "module"`.
- dependencies: `gsap ^3.13.0`, `lenis ^1.2.3`, `react ^19.0.0`, `react-dom ^19.0.0`.
- devDependencies: `@cloudflare/vite-plugin`, `@cloudflare/vitest-plugin`, `@cloudflare/workers-types`, `wrangler`, `vitest` (`^4.1` atau `^5`, sesuai peerDependency `@cloudflare/vitest-plugin`), `@vitejs/plugin-react`, `@tailwindcss/vite`, `tailwindcss ^4`, `typescript ^5.8`, `vite` (major yang diminta `@cloudflare/vite-plugin`; boleh naik dari 6 bila wajib), `@types/react`, `@types/react-dom`, `sharp`.
- scripts:
  `dev: "vite"`, `preview: "vite preview"`, `deploy: "wrangler deploy"`, `typecheck: "tsc -p tsconfig.json && tsc -p tsconfig.worker.json && tsc -p tsconfig.test.json"` (yang ketiga ditambahkan di Task 4), `build: "npm run typecheck && vite build"`, `test: "npm run test:unit && npm run test:worker"`, `test:unit: "vitest run -c vitest.config.ts"`, `test:worker: "vitest run -c vitest.workers.config.ts"`, `demo:build: "node scripts/make-demo.mjs"`.

Run: `npm install`. Expected: selesai tanpa error peer dependency.

- [ ] **Step 3: Tulis config**

- `tsconfig.json`: salin dari WP01, `include: ["src", "shared"]`.
- `tsconfig.worker.json`: sama, tanpa `DOM` di lib, dengan tipe runtime Workers (`@cloudflare/workers-types`, atau file hasil `wrangler types` bila itu yang disarankan versi terpasang) ditambah tipe modul `cloudflare:test`/`cloudflare:workers` dari `@cloudflare/vitest-plugin`. `include: ["worker", "shared", "test/worker"]`.
- `vite.config.ts`: `plugins: [react(), tailwindcss(), cloudflare({ viteEnvironment: { name: 'worker' } })]`, `environments: { worker: { build: { sourcemap: true } } }`. Dev server bind ke `127.0.0.1`.
- `wrangler.toml`:
  ```toml
  name = "wp02-dev"
  main = "worker/index.ts"
  compatibility_date = "2026-12-01"

  [assets]
  binding = "ASSETS"
  not_found_handling = "single-page-application"
  run_worker_first = ["/", "/index.html", "/admin", "/admin/*", "/api/*", "/content.json", "/images/uploads/*"]

  [[r2_buckets]]
  binding = "CMS_BUCKET"
  bucket_name = "wp02-dev-cms"

  [vars]
  TEMPLATE_VERSION = "0.1.0"
  IMAGE_BASE_URL = ""
  MAX_PHOTOS = "200"
  MAX_HISTORY = "10"
  SUPPORT_CONTACT = ""
  ```
  Jangan set `assets.directory`; dokumentasi Cloudflare menyatakan field itu tidak dipakai bersama plugin Vite. Tambahkan juga `upload_source_maps = true`.
- `vitest.config.ts`: environment `node`, include `test/shared/**/*.test.ts` dan `test/src/**/*.test.ts`.
- `vitest.workers.config.ts`:
  ```ts
  import { cloudflareTest } from '@cloudflare/vitest-plugin';
  import { defineConfig } from 'vitest/config';
  export default defineConfig({
    plugins: [cloudflareTest({
      wrangler: { configPath: './wrangler.toml' },
      miniflare: { bindings: { CMS_PASSCODE: 'test-passcode-123', CMS_SESSION_SECRET: 'test-session-secret-0123456789abcdef0123' } },
    })],
    test: { include: ['test/worker/**/*.test.ts'] },
  });
  ```
  Binding `miniflare` menimpa nilai dari `.dev.vars`, yang juga ikut dimuat saat tes.
- `.gitignore`: salin dari WP01 dan hapus baris khusus Mahliza/Nadia. Pastikan ada `.wrangler/` dan `.dev.vars*` beserta pengecualian `!.dev.vars.example`.
- `.dev.vars.example`: `CMS_PASSCODE=ganti-passcode-lokal` dan `CMS_SESSION_SECRET=ganti-dengan-32-karakter-acak-atau-lebih`. Kedua nilai contoh ini ditolak Worker (review Task 5), jadi `.dev.vars` lokal wajib diisi nilai acak sendiri.
- `index.html`: kerangka WP01 tanpa Google Fonts, tanpa preload foto Nadia, `lang="id"`, title "Portfolio Fotografer", lengkap dengan tag `description`, `og:title`, `og:description`, `og:image`, `og:image:alt`, `og:url`, `twitter:card`, `twitter:title`, `twitter:description`, `twitter:image` (content kosong). Tambahkan `<meta name="theme-color" content="#0E0E0E">`.
- `src/index.css`: `@import "tailwindcss";` dan `:root { color-scheme: dark; background: #0E0E0E; color: #ECE8E1; }`.
- `src/App.tsx` sementara: `export function App() { return <main id="main"><h1>WP02</h1></main>; }`.
- `worker/index.ts` sementara: router yang mengembalikan `jsonResponse`-style JSON `{ ok: true }` untuk `/api/cms/status`, dan selain itu `env.ASSETS.fetch(request)`.

- [ ] **Step 4: Tulis tes smoke yang gagal**

```ts
// test/worker/smoke.test.ts
import { describe, it, expect } from 'vitest';
import { call } from './helpers';

describe('smoke', () => {
  it('status endpoint answers JSON', async () => {
    const res = await call('/api/cms/status');
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toContain('application/json');
  });
  it('R2 binding exists', async () => {
    const { env } = await import('cloudflare:workers');
    expect(env.CMS_BUCKET).toBeDefined();
  });
});
```

- [ ] **Step 5: Jalankan tes**

Run: `npm run test:worker`
Expected: PASS (2 tes). Bila gagal karena config plugin tes, perbaiki config, bukan tesnya.

- [ ] **Step 6: Verifikasi build dan dev**

Run: `npm run build`. Expected: selesai, ada output client dan worker di `dist/`.
Run: `npm run dev`, lalu `curl http://127.0.0.1:5173/api/cms/status`. Expected: `{"ok":true}`.

- [ ] **Step 7: Commit**

```powershell
git add -A
git commit -m "chore: bootstrap WP02 from WP01 toolchain (worker-only, vite plugin, vitest pools)"
```

---

### Task 2: Skema konten dan validator bersama

**Files:**
- Create: `shared/schema/types.ts`, `shared/schema/limits.ts`, `shared/schema/validate.ts`, `shared/index.ts`
- Test: `test/shared/validate.test.ts`, `test/shared/fixtures.ts`

**Interfaces:**
- Produces (`shared/schema/types.ts`):
  ```ts
  export type Lang = 'id' | 'en';
  export type AccentId = 'tungsten' | 'safelight' | 'olive' | 'steel' | 'bone';
  export type CtaTarget = 'work' | 'contact' | 'whatsapp';
  export interface Photo { id: string; src: string; ext: 'webp' | 'jpg';
    variants: { sm: number; md: number; lg: number }; w: number; h: number; color: string;
    alt: string; caption: string; seriesId: string | null; inMarquee: boolean; focusX: number; focusY: number; }
  export interface Series { id: string; slug: string; title: string; description: string; meta: string; coverPhotoId: string; }
  export interface Stat { id: string; value: number; suffix: string; label: string; }
  export interface ServicePackage { id: string; name: string; price: string; description: string;
    features: string[]; highlighted: boolean; highlightLabel: string; ctaLabel: string; }
  export interface PortfolioContent {
    schemaVersion: number;
    meta: { lang: Lang; fullName: string; location: string; siteTitle: string; siteDescription: string;
      ogPhotoId: string; siteUrl: string; footerText: string; showFooterAdminLink: boolean;
      cv: { visible: boolean; url: string } };
    theme: { accent: AccentId; grain: boolean };
    intro: { enabled: boolean };
    hero: { photoId: string; eyebrow: string; nameLine1: string; nameLine2: string; tagline: string;
      primaryCta: { label: string; target: CtaTarget };
      secondaryCta: { label: string; target: CtaTarget; visible: boolean }; cornerLabel: string };
    about: { visible: boolean; label: string; heading: string; paragraphs: string[]; portraitPhotoId: string; stats: Stat[] };
    work: { visible: boolean; label: string; heading: string; intro: string; series: Series[] };
    photos: Photo[];
    gallery: { visible: boolean; label: string; heading: string; intro: string; rows: 2 | 3; speed: 'slow' | 'medium' };
    services: { visible: boolean; label: string; heading: string; intro: string; packages: ServicePackage[]; note: string };
    contact: { visible: boolean; label: string; heading: string; intro: string; availability: string; email: string;
      whatsappNumber: string; whatsappMessage: string; instagramHandle: string; instagramUrl: string;
      tiktokUrl: string; youtubeUrl: string; location: string; quickForm: boolean };
  }
  ```
  `meta.cv` adalah default sementara untuk §14 Q17.
- Produces (`limits.ts`): `LIMITS = { series: 8, stats: 4, packages: 4, marquee: 36, photosDefault: 200, paragraphs: 3, features: 8, contentBytes: 512 * 1024 }`, `ACCENT_IDS: readonly AccentId[]`, `PHOTO_ID_RE = /^ph-[a-z0-9-]{1,64}$/`, `PHOTO_SRC_RE = /^\/images\/(demo|uploads)\/[a-z0-9-]{1,64}$/`, `SERIES_ID_RE = /^se-[a-z0-9-]{1,40}$/`, `SLUG_RE = /^[a-z0-9-]{1,40}$/`, `HEX_RE = /^#[0-9A-Fa-f]{6}$/`.
- Produces (`validate.ts`): `validateContent(input: unknown, opts?: { maxPhotos?: number }): { ok: true; content: PortfolioContent } | { ok: false; error: string }`. Hasil `content` dibangun ulang hanya dari field yang dikenal (kunci asing dibuang), semua string di-`trim()`. `error` berformat `"<path>: <pesan Indonesia>"`, misalnya `"hero.nameLine1: maksimal 16 karakter."`.

Aturan per field (batas karakter dari PRD §9–§10; batas yang PRD tidak sebut ditetapkan di sini):

| Field | Aturan |
|---|---|
| `schemaVersion` | harus `=== CURRENT_SCHEMA_VERSION` (Task 3; sementara konstanta `1`) |
| kunci `__proto__`/`constructor`/`prototype` di kedalaman mana pun | tolak: `"(root): berisi nama properti terlarang."` |
| `meta.lang` | `id`/`en` |
| `meta.fullName` ≤ 60 wajib isi; `location` ≤ 60; `siteTitle` ≤ 70; `siteDescription` ≤ 160; `footerText` ≤ 120 | |
| `meta.ogPhotoId` | `''` atau id foto yang ada |
| `meta.siteUrl`, `meta.cv.url`, `contact.instagramUrl/tiktokUrl/youtubeUrl` | `''` atau URL `http(s)` ≤ 2048 tanpa spasi/karakter kontrol |
| `theme.accent` | salah satu `ACCENT_IDS` |
| boolean (`grain`, `intro.enabled`, semua `visible`, `quickForm`, `showFooterAdminLink`, `inMarquee`, `highlighted`) | `typeof === 'boolean'` |
| `hero.photoId`, `about.portraitPhotoId` | id foto yang ada |
| `hero.eyebrow` ≤ 60; `nameLine1` 1–16; `nameLine2` ≤ 16; `tagline` ≤ 140; `cornerLabel` ≤ 24; label CTA 1–24; target CTA di `work/contact/whatsapp` | |
| semua `label` bagian ≤ 24; `heading` ≤ 70 (kontak ≤ 50); `intro` ≤ 240 | |
| `about.paragraphs` | 1–3 item, masing-masing ≤ 600 |
| `about.stats` | 0–4; `value` bilangan berhingga 0…10.000.000; `suffix` ≤ 4; `label` ≤ 24 |
| `work.series` | 0–8; `id` `SERIES_ID_RE` unik; `slug` `SLUG_RE` unik; `title` 1–28; `description` ≤ 160; `meta` ≤ 24; `coverPhotoId` `''` atau foto dengan `seriesId` seri itu |
| `photos` | ≤ `opts.maxPhotos ?? LIMITS.photosDefault`; `id` `PHOTO_ID_RE` unik; `src` `PHOTO_SRC_RE` dan diakhiri `id` (`src` = `/images/<demo|uploads>/<id>`); `ext` `webp/jpg`; `variants.*` bilangan bulat 1…2400 dengan `sm ≤ md ≤ lg`; `w`,`h` bilangan bulat 1…2400 dan `variants.lg === w`; `color` `HEX_RE`; `alt` ≤ 160; `caption` ≤ 80; `seriesId` `null` atau id seri yang ada; `focusX/Y` 0…100; jumlah `inMarquee: true` ≤ 36 |
| `gallery.rows` | 2/3; `speed` `slow`/`medium` |
| `services.packages` | 0–4; `name` 1–28; `price` ≤ 32; `description` ≤ 140; `features` ≤ 8 item masing-masing ≤ 60; maksimal satu `highlighted: true`; `highlightLabel` ≤ 24; `ctaLabel` ≤ 24; `note` ≤ 200 |
| `contact.email` | `''` atau `/^[^\s@]+@[^\s@]+\.[^\s@]+$/`; `whatsappNumber` `''` atau `/^[1-9]\d{7,14}$/` (format wa.me, tanpa 0 di depan); `whatsappMessage` ≤ 300; `instagramHandle` `/^[A-Za-z0-9._]{0,30}$/`; `availability` ≤ 40; `location` ≤ 60 |

- [ ] **Step 1: Tulis fixture dan tes yang gagal**

`test/shared/fixtures.ts` mengekspor `validContent(): PortfolioContent`: konten minimal yang valid dengan 2 foto (`ph-a`, `ph-b`), 1 seri `se-x` (cover `ph-a`, dan `ph-a.seriesId = 'se-x'`), 1 stat, dan 1 paket. Kembalikan salinan baru setiap dipanggil.

```ts
// test/shared/validate.test.ts
import { describe, it, expect } from 'vitest';
import { validateContent } from '../../shared';
import { validContent } from './fixtures';

const bad = (mutate: (c: any) => void) => { const c: any = validContent(); mutate(c); return validateContent(c); };

describe('validateContent', () => {
  it('accepts the fixture', () => expect(validateContent(validContent()).ok).toBe(true));
  it('drops unknown keys and trims strings', () => {
    const r = validateContent({ ...validContent(), extra: 1, hero: { ...validContent().hero, tagline: '  hai  ' } });
    expect(r.ok && 'extra' in r.content).toBe(false);
    expect(r.ok && r.content.hero.tagline).toBe('hai');
  });
  it('rejects prototype keys', () => {
    const r = validateContent(JSON.parse('{"__proto__":{"x":1}}'));
    expect(r).toEqual({ ok: false, error: '(root): berisi nama properti terlarang.' });
  });
  it('enforces nameLine1 max 16', () => expect(bad(c => { c.hero.nameLine1 = 'A'.repeat(17); })).toEqual({ ok: false, error: 'hero.nameLine1: maksimal 16 karakter.' }));
  it('rejects unknown accent', () => expect(bad(c => { c.theme.accent = 'pink'; }).ok).toBe(false));
  it('rejects hero photo that does not exist', () => expect(bad(c => { c.hero.photoId = 'ph-zzz'; })).toMatchObject({ ok: false, error: expect.stringMatching(/^hero\.photoId:/) }));
  it('rejects foreign image path', () => expect(bad(c => { c.photos[0].src = '/images/../secret'; }).ok).toBe(false));
  it('rejects https image src', () => expect(bad(c => { c.photos[0].src = 'https://evil.test/x'; }).ok).toBe(false));
  it('rejects 37 marquee photos', () => expect(bad(c => {
    c.photos = Array.from({ length: 37 }, (_, i) => ({ ...c.photos[1], id: `ph-m${i}`, src: `/images/demo/ph-m${i}`, inMarquee: true, seriesId: null }));
    c.hero.photoId = 'ph-m0'; c.about.portraitPhotoId = 'ph-m0'; c.work.series = [];
  }).ok).toBe(false));
  it('rejects photos above maxPhotos', () => expect(validateContent(validContent(), { maxPhotos: 1 }).ok).toBe(false));
  it('rejects two highlighted packages', () => expect(bad(c => { c.services.packages = [c.services.packages[0], { ...c.services.packages[0], id: 'pk2' }]; c.services.packages.forEach((p: any) => p.highlighted = true); }).ok).toBe(false));
  it('rejects cover photo from another series', () => expect(bad(c => { c.photos[0].seriesId = null; }).ok).toBe(false));
  it('rejects variants where sm > md', () => expect(bad(c => { c.photos[0].variants = { sm: 900, md: 800, lg: c.photos[0].w }; }).ok).toBe(false));
  it('rejects whatsapp with letters', () => expect(bad(c => { c.contact.whatsappNumber = '0812abc'; }).ok).toBe(false));
  it('accepts empty series list (section auto-hides)', () => expect(bad(c => { c.work.series = []; c.photos.forEach((p: any) => p.seriesId = null); }).ok).toBe(true));
});
```

- [ ] **Step 2: Jalankan, pastikan gagal**

Run: `npm run test:unit -- validate`. Expected: FAIL, `validateContent` tidak ditemukan.

- [ ] **Step 3: Implementasikan `types.ts`, `limits.ts`, `validate.ts`, `shared/index.ts`**

Validator ditulis sebagai fungsi kecil per bagian (`readMeta`, `readHero`, …) yang menerima `unknown` dan `path`, lalu melempar `ValidationError(path, pesan)` internal. `validateContent` menangkapnya dan mengembalikan `{ ok: false, error }`. Cek referensi (id foto, seri, cover) dijalankan setelah semua bagian terbaca. Pesan baku: `maksimal N karakter.`, `wajib diisi.`, `harus salah satu dari: a, b.`, `foto tidak ditemukan.`, `maksimal N item.`, `URL harus diawali http:// atau https://.`

- [ ] **Step 4: Jalankan, pastikan lulus**

Run: `npm run test:unit -- validate`. Expected: PASS semua.

- [ ] **Step 5: Commit**

```powershell
git add shared test/shared
git commit -m "feat(shared): content schema types and validator"
```

---

### Task 3: Migrasi, preset aksen, helper foto

**Files:**
- Create: `shared/schema/migrate.ts`, `shared/accents.ts`, `shared/photos.ts`; export di `shared/index.ts`
- Modify: `shared/schema/validate.ts` (pakai `CURRENT_SCHEMA_VERSION`)
- Test: `test/shared/migrate.test.ts`, `test/shared/accents.test.ts`, `test/shared/photos.test.ts`

**Interfaces:**
- Produces: `CURRENT_SCHEMA_VERSION = 1`; `migrateContent(raw: unknown): { ok: true; content: unknown } | { ok: false; error: string }`. Isinya registry `MIGRATIONS: Record<number, (c: Record<string, unknown>) => Record<string, unknown>>` (kunci = versi asal), kosong di v1. Konten tanpa `schemaVersion` numerik ditolak: `"schemaVersion: tidak dikenal."`. Versi lebih tinggi dari `CURRENT` ditolak: `"schemaVersion: versi konten lebih baru dari template."`.
- Produces: `ACCENT_PRESETS: Record<AccentId, { name: string; hex: string }>` dengan nilai dari PRD §8.1 (`tungsten #E8A33D`, `safelight #FF5A3C`, `olive #A3B15A`, `steel #7FA7C9`, `bone #D9CBB0`). `contrastRatio(a: string, b: string): number` disalin dari `WP01/src/utils/theme.ts`.
- Produces (`photos.ts`):
  - `type Variant = 'sm' | 'md' | 'lg'`
  - `photoVariantUrl(photo: Pick<Photo,'src'|'ext'>, v: Variant, imageBaseUrl: string): string`. Mengembalikan `${src}-${v}.${ext}`, diberi prefix `imageBaseUrl` (tanpa slash di akhir) **hanya** bila `src` diawali `/images/uploads/`.
  - `photoSrcSet(photo: Photo, imageBaseUrl: string, vs?: Variant[]): string`. Default `['sm','md','lg']`, format `"<url> <lebar>w, …"`.
  - `collectPhotoIds(content: Pick<PortfolioContent,'photos'>): Set<string>`
  - `parseUploadFileName(name: string): { id: string; variant: Variant; ext: 'webp'|'jpg' } | null` dengan regex `^(ph-[0-9a-f]{12})-(sm|md|lg)\.(webp|jpg)$`.
  - `UPLOAD_KEY_PREFIX = 'images/uploads/'`; `UPLOAD_ID_RE = /^ph-[0-9a-f]{12}$/` (satu sumber pola id unggahan untuk Task 7 dan 8).

- [ ] **Step 1: Tulis tes yang gagal**

```ts
// test/shared/accents.test.ts
import { it, expect } from 'vitest';
import { ACCENT_PRESETS, contrastRatio } from '../../shared';
for (const [id, p] of Object.entries(ACCENT_PRESETS)) {
  it(`${id} contrast >= 4.5 on #0E0E0E and #151515`, () => {
    expect(contrastRatio(p.hex, '#0E0E0E')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(p.hex, '#151515')).toBeGreaterThanOrEqual(4.5);
  });
}
it('dark red fails on both backgrounds (guards the test itself)', () => {
  expect(contrastRatio('#C0392B', '#0E0E0E')).toBeLessThan(4.5); // 3,55
  expect(contrastRatio('#C0392B', '#151515')).toBeLessThan(4.5); // 3,36
});
```
```ts
// test/shared/photos.test.ts
import { it, expect } from 'vitest';
import { photoVariantUrl, photoSrcSet, parseUploadFileName } from '../../shared';
const up = { src: '/images/uploads/ph-0123456789ab', ext: 'webp' as const };
const demo = { src: '/images/demo/ph-demo-w01', ext: 'webp' as const };
it('prefixes uploads with base', () => expect(photoVariantUrl(up, 'md', 'https://img.raka.my.id/')).toBe('https://img.raka.my.id/images/uploads/ph-0123456789ab-md.webp'));
it('never prefixes demo', () => expect(photoVariantUrl(demo, 'lg', 'https://img.raka.my.id')).toBe('/images/demo/ph-demo-w01-lg.webp'));
it('empty base keeps path', () => expect(photoVariantUrl(up, 'sm', '')).toBe('/images/uploads/ph-0123456789ab-sm.webp'));
it('srcset uses actual widths', () => expect(photoSrcSet({ ...up, variants: { sm: 480, md: 1200, lg: 2400 } } as any, '', ['md', 'lg']))
  .toBe('/images/uploads/ph-0123456789ab-md.webp 1200w, /images/uploads/ph-0123456789ab-lg.webp 2400w'));
it('parses upload names', () => expect(parseUploadFileName('ph-0123456789ab-lg.jpg')).toEqual({ id: 'ph-0123456789ab', variant: 'lg', ext: 'jpg' }));
it('rejects traversal', () => expect(parseUploadFileName('../ph-0123456789ab-lg.jpg')).toBeNull());
```
```ts
// test/shared/migrate.test.ts
import { it, expect } from 'vitest';
import { migrateContent, CURRENT_SCHEMA_VERSION } from '../../shared';
it('passes current version through', () => expect(migrateContent({ schemaVersion: CURRENT_SCHEMA_VERSION, a: 1 })).toEqual({ ok: true, content: { schemaVersion: 1, a: 1 } }));
it('rejects missing version', () => expect(migrateContent({})).toEqual({ ok: false, error: 'schemaVersion: tidak dikenal.' }));
it('rejects newer version', () => expect(migrateContent({ schemaVersion: 99 }).ok).toBe(false));
```

- [ ] **Step 2: Jalankan, pastikan gagal.** Run: `npm run test:unit`. Expected: FAIL pada tiga file baru.
- [ ] **Step 3: Implementasikan ketiga modul sesuai Interfaces.** `migrateContent` menjalankan `MIGRATIONS[v]` berulang sampai `v === CURRENT_SCHEMA_VERSION`.
- [ ] **Step 4: Jalankan.** Run: `npm run test:unit`. Expected: PASS semua. Bila ada preset gagal kontras, naikkan kecerahan hex-nya (PRD §8.1 mengizinkan), bukan menurunkan ambang.
- [ ] **Step 5: Commit.** `git commit -am "feat(shared): migrations, accent presets, photo URL helpers"` (tambahkan file baru dengan `git add shared test/shared` lebih dulu).

---

### Task 4: Seed demo dan placeholder foto

**Files:**
- Create: `scripts/demo-content.mjs`, `scripts/make-demo.mjs`, `public/content.json` (hasil skrip), `public/images/demo/*.webp` (hasil skrip)
- Test: `test/shared/seed.test.ts`

**Interfaces:**
- Consumes: `validateContent`, `CURRENT_SCHEMA_VERSION` (Task 2–3).
- Produces: `public/content.json` yang lolos validasi, dengan id foto tetap: `ph-demo-hero01`, `ph-demo-about01`, dan `ph-demo-<w|p|s|c>0<1..6>` untuk seri `se-wedding`, `se-portrait`, `se-street`, `se-commercial`. Total 26 foto; 24 foto seri ber-`inMarquee: true`.

- [ ] **Step 1: Tulis tes yang gagal**

```ts
// test/shared/seed.test.ts
import { it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { validateContent, photoVariantUrl } from '../../shared';
const seed = JSON.parse(readFileSync('public/content.json', 'utf8'));
it('seed is valid', () => expect(validateContent(seed)).toMatchObject({ ok: true }));
it('seed meets acceptance demo minimum (PRD §13)', () => {
  expect(seed.work.series.length).toBeGreaterThanOrEqual(4);
  expect(seed.photos.filter((p: any) => p.inMarquee).length).toBeGreaterThanOrEqual(24);
  expect(seed.services.packages.length).toBeGreaterThanOrEqual(3);
});
it('every variant file exists', () => {
  for (const p of seed.photos) for (const v of ['sm', 'md', 'lg'] as const)
    expect(existsSync('public' + photoVariantUrl(p, v, ''))).toBe(true);
});
it('seed has no passcode-like field', () => expect(JSON.stringify(seed)).not.toMatch(/passcode/i));
```

- [ ] **Step 2: Jalankan, pastikan gagal.** Run: `npm run test:unit -- seed`. Expected: FAIL (file belum ada).

- [ ] **Step 3: Tulis `scripts/demo-content.mjs`**

Ekspor objek konten tanpa `photos`. Persona placeholder yang jelas fiktif (PRD §14 Q16): `fullName "Raka Pradipta"`, `location "Bandung, Indonesia"`, `lang "id"`, `accent "tungsten"`, grain dan intro aktif. Copy demo diambil **apa adanya** dari `docs/superpowers/specs/2026-12-09-wp02-demo-copy.md` (teks yang disetujui owner; aturan teks ada di `DESIGN.md` §8). Isinya 4 seri (Wedding, Portrait, Street, Commercial), 3 stat, 3 paket **tanpa paket yang disorot** (`highlighted: false`, `highlightLabel: ''`, keputusan owner 2026-12-09), id stat dan paket memenuhi `ITEM_ID_RE` (`st1`…, `pk1`…), `footerText` berisi catatan "Situs demo: nama, foto, dan angka adalah contoh.", kontak dengan WA `6281200000000` dan Instagram `raka.demo`, `cv: { visible: false, url: '' }`. Nilai `whatsappMessage`, label bagian, dan field lain mengikuti dokumen teks demo itu.

- [ ] **Step 4: Tulis `scripts/make-demo.mjs`**

Untuk setiap foto, buat SVG lalu render dengan sharp ke tiga WebP (`-lg`, `-md`, `-sm`, kualitas 80). SVG berisi gradasi gelap dengan rona per seri, nomor frame besar, dan label `DEMO · <SERI>`. Seri Wedding dan Street lanskap 3:2 (lg 2400×1600, md 1200, sm 480); Portrait dan foto about potret 4:5 (lg 1920×2400, md 960, sm 384); Commercial campuran. Hero lanskap 2400×1600. Lebar tiap varian disimpan di `variants`, dan `color` adalah hex rona dasar. Seed lalu ditulis ke `public/content.json` (JSON 2 spasi + newline). Skrip harus idempoten.

- [ ] **Step 5: Jalankan skrip dan tes**

Run: `npm run demo:build` lalu `npm run test:unit -- seed`. Expected: PASS 4 tes; `public/images/demo/` berisi 78 file; total ukuran folder < 6 MB.

- [ ] **Step 6: Commit**

```powershell
git add scripts public test/shared/seed.test.ts
git commit -m "feat(demo): placeholder demo photos and seed content"
```

---

### Task 5: Lapisan HTTP, auth, dan status

**Files:**
- Create: `worker/lib/http.ts`, `worker/lib/auth.ts`, `worker/routes/status.ts`, `worker/routes/auth.ts`
- Modify: `worker/index.ts` (router)
- Test: `test/worker/auth.test.ts`

**Interfaces:**
- Produces (`http.ts`, port dari `WP01/functions/_shared/cms.ts`): `jsonResponse(data: unknown, status?: number, extra?: Record<string,string>): Response`, `applySecurityHeaders(h: Headers, imageBaseUrl: string): void`, `readBoundedText(req: Request, max: number)` (stream + penghitung byte, lihat Aturan Workers), `isSameOriginRequest(req: Request): boolean`, `requireJsonContentType(req: Request): boolean`, `requireAuth(req: Request, env: Env): Promise<Response | null>` (mengembalikan 401/403 atau `null` bila lolos; mencakup cek same-origin untuk method selain GET/HEAD), `imageBaseFrom(env: Env): string` (trim `IMAGE_BASE_URL`, parse dengan `new URL`, wajib `https:` (atau `http:` untuk localhost), kembalikan `.origin`; selain itu `''`). **Satu-satunya** sumber base gambar: dipakai CSP, `#site-config`, `photoVariantUrl`, dan `og:image` (Task 9).
- CSP di `applySecurityHeaders`: `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:` + origin dari `imageBaseUrl` bila ada; `connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'`. Header lain sama dengan WP01.
- Produces (`auth.ts`): `SESSION_COOKIE_NAME = 'wp02_cms_session'`, `SESSION_TTL_SECONDS = 28800`, `createSignedSessionToken(env)`, `isAuthenticatedRequest(req, env)`, `buildSessionCookieHeader(req, token, maxAge)`, `verifyPasscodeConstantTime`, rate limit `AUTH_MAX_FAILURES = 10` per 15 menit per `CF-Connecting-IP`. Penghitungnya `Map` per isolate seperti WP01: ini **best-effort** (isolate berbeda punya hitungan sendiri), jadi pertahanan utama terhadap tebak-tebakan adalah passcode acak yang panjang (dibuat skrip `client:new` di Plan 5, ≥ 80 bit). Kunci `Map` = HMAC-SHA-256 (kunci `CMS_SESSION_SECRET`) dari IPv4 utuh atau prefiks /64 IPv6 (`limiterAddress`), bukan IP mentah; signature `getClientKey(req, env)`; `Map` dibatasi ≤ 1000 entri (entri kedaluwarsa dibuang dulu). Semua port dari WP01, dengan pesan error diterjemahkan ke Bahasa Indonesia.
- Produces: `GET /api/cms/status` → `{ writable, authenticated, templateVersion, supportContact, missingConfig? }`.

- [ ] **Step 1: Tulis tes yang gagal**

```ts
// test/worker/auth.test.ts
import { describe, it, expect } from 'vitest';
import { call, login, PASSCODE } from './helpers';
const post = (body: unknown, headers: Record<string, string> = {}) =>
  call('/api/cms/auth', { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });

describe('auth', () => {
  it('status reports version and writable', async () => {
    const j: any = await (await call('/api/cms/status')).json();
    expect(j).toMatchObject({ writable: true, authenticated: false, templateVersion: '0.1.0' });
  });
  it('503 when passcode secret missing', async () => {
    const r = await call('/api/cms/auth', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"passcode":"x"}' }, { CMS_PASSCODE: '' });
    expect(r.status).toBe(503);
  });
  it('401 on wrong passcode', async () => expect((await post({ passcode: 'salah' })).status).toBe(401));
  it('sets strict HttpOnly cookie on success', async () => {
    const r = await post({ passcode: PASSCODE });
    expect(r.status).toBe(200);
    const c = r.headers.get('Set-Cookie')!;
    for (const part of ['HttpOnly', 'SameSite=Strict', 'Path=/api/cms', 'Secure', 'Max-Age=28800']) expect(c).toContain(part);
  });
  it('403 cross-origin', async () => expect((await post({ passcode: PASSCODE }, { Origin: 'https://evil.test' })).status).toBe(403));
  it('415 without JSON content type', async () =>
    expect((await call('/api/cms/auth', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: '{}' })).status).toBe(415));
  it('429 after 10 failures from one IP', async () => {
    for (let i = 0; i < 10; i++) await post({ passcode: 'salah' }, { 'CF-Connecting-IP': '9.9.9.9' });
    expect((await post({ passcode: PASSCODE }, { 'CF-Connecting-IP': '9.9.9.9' })).status).toBe(429);
  });
  it('status sees the session', async () => {
    const cookie = await login();
    const j: any = await (await call('/api/cms/status', { headers: { Cookie: cookie } })).json();
    expect(j.authenticated).toBe(true);
  });
  it('error messages are Indonesian', async () => expect(((await (await post({ passcode: 'salah' })).json()) as any).error).toBe('Passcode salah.'));
  it('CSP has no Google Fonts', async () => expect((await call('/api/cms/status')).headers.get('Content-Security-Policy')).not.toContain('googleapis'));
});
```

- [ ] **Step 2: Jalankan, pastikan gagal.** Run: `npm run test:worker -- auth`. Expected: FAIL.
- [ ] **Step 3: Implementasikan `http.ts`, `auth.ts`, kedua route, dan pasang di router.** Rute yang tidak dikenal di bawah `/api/cms/` mengembalikan 404 `{ error: 'Endpoint CMS tidak dikenal.' }`; path `/api/*` lain mengembalikan 404 `{ error: 'Endpoint API tidak dikenal.' }`, bukan fallback SPA.
- [ ] **Step 4: Jalankan.** Run: `npm run test:worker`. Expected: PASS semua (termasuk smoke).
- [ ] **Step 5: Commit.** `git add worker test/worker && git commit -m "feat(worker): security headers, session auth, status"`

---

### Task 6: Konten: baca, simpan dengan ETag, riwayat

**Files:**
- Create: `worker/lib/store.ts`, `worker/routes/content.ts`
- Modify: `worker/index.ts` (rute `/api/cms/content` dan `/content.json`)
- Test: `test/worker/content.test.ts`

**Interfaces:**
- Consumes: `validateContent`, `migrateContent`, `collectPhotoIds` (Task 2–3); `requireAuth`, `jsonResponse` (Task 5).
- Produces (`store.ts`):
  - `CONTENT_KEY = 'cms/content.json'`, `HISTORY_PREFIX = 'cms/history/'`, `HISTORY_INDEX_KEY = 'cms/history/index.json'`
  - `interface HistoryEntry { id: string; savedAt: string; photoIds: string[] }`. `id` adalah ISO timestamp **waktu pengarsipan** dengan `:` diganti `-`, misalnya `2026-12-09T10-00-00.000Z` (unik, menentukan urutan). `savedAt` adalah **kapan versi itu semula disimpan** (`uploaded` objek `cms/content.json` saat diarsipkan, disimpan juga sebagai `customMetadata.savedAt` di file riwayat); itulah waktu yang ditampilkan CMS Plan 4 (review Task 6).
  - `maxPhotosFrom(env: Env): number` di `worker/lib/store.ts`: `env.MAX_PHOTOS` yang cocok `/^\d+$/` → angkanya, selain itu `LIMITS.photosDefault`. Dipakai validasi saat **menyimpan** (Task 6) **dan** kuota upload (Task 7), supaya keduanya tidak pernah berbeda. Jalur baca (R2, seed, perbandingan etag) **tidak** memakai kuota ini: menurunkan `MAX_PHOTOS` tidak boleh membuat situs live jatuh ke seed atau 500 (review Task 6).
  - `maxHistoryFrom(env)`: `MAX_HISTORY` dibatasi maksimal 20 (`MAX_HISTORY_CAP`), supaya pemulihan indeks tetap di bawah 50 subrequest. Juga diekspor: `SEED_ETAG`, `JSON_METADATA` (httpMetadata objek JSON di R2, dipakai reset Task 8).
  - `readContent(env: Env, origin: string): Promise<{ content: PortfolioContent; etag: string; source: 'r2' | 'seed'; r2Present: boolean }>`. `r2Present` bernilai true bila `cms/content.json` ada walau isinya rusak; Task 8 memakainya untuk 409 hapus media. R2 dipakai bila ada, JSON-nya valid, migrasinya berhasil, **dan lolos `validateContent`** (dengan `maxPhotos` dari `maxPhotosFrom(env)`). Selain itu dipakai seed dari `env.ASSETS.fetch(origin + '/content.json')` dengan etag `"seed"`. Isi R2 yang rusak **tidak** menghasilkan error.
  - `archiveCurrent(env: Env): Promise<void>`. Bila `CONTENT_KEY` ada, salin isinya ke `HISTORY_PREFIX + id + '.json'`, tambahkan entri ke indeks (terbaru di depan), lalu pangkas ke `Number(env.MAX_HISTORY)` (objek yang terpangkas ikut dihapus).
  - `readHistoryIndex(env: Env): Promise<HistoryEntry[]>`. Bila indeks hilang atau rusak, bangun ulang dari `list({ prefix: HISTORY_PREFIX })` dengan membaca photoIds tiap file (hanya terjadi saat pemulihan), lalu tulis ulang indeksnya.
  - `writeContent(env: Env, content: PortfolioContent, ifMatch: string): Promise<{ ok: true; etag: string } | { ok: false; status: 409 }>`. Bila `ifMatch` tidak sama dengan etag saat ini (`"seed"` bila R2 kosong), kembalikan 409. Bila sama, jalankan `archiveCurrent`, lalu `put` dengan `onlyIf: { etagMatches }` bila objek sudah ada, `Cache-Control: no-store`, dan JSON 2 spasi.
- Produces (route):
  - `GET /api/cms/content` → body konten, header `ETag`, `X-Content-Etag` (salinan etag, karena edge Cloudflare bisa melemahkan `ETag` menjadi `W/"…"` atau membuangnya saat mengompresi), `X-Content-Source: r2|seed`. Publik: konten memang publik. `If-Match` dibandingkan tanpa awalan `W/`. Editor Plan 4 membaca `X-Content-Etag`.
  - `POST /api/cms/content` → butuh auth, JSON content-type, ≤ 512 KB, dan header `If-Match` (tanpa header ini: 428 `'Muat ulang editor sebelum menyimpan.'`). Validasi memakai `maxPhotos = maxPhotosFrom(env)` → 422 `{ error }`. Konflik → 409 `{ error: 'Konten diubah di tempat lain. Muat ulang?' }`. Sukses → `{ ok: true, etag }`.
  - `GET /content.json` → sama dengan GET di atas.

- [ ] **Step 1: Tulis tes yang gagal**

```ts
// test/worker/content.test.ts
import { describe, it, expect } from 'vitest';
import { env } from 'cloudflare:workers';
import { beforeEach } from 'vitest';
import { call, login, seedContent, resetBucket } from './helpers';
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
```
Tambahkan `seedContent()` ke `helpers.ts`: `structuredClone` dari `public/content.json`, diimpor sebagai JSON.

- [ ] **Step 2: Jalankan, pastikan gagal.** Run: `npm run test:worker -- content`. Expected: FAIL.
- [ ] **Step 3: Implementasikan `store.ts` dan `routes/content.ts` sesuai Interfaces.** Dua `savedAt` yang sama dalam satu milidetik dibedakan dengan menambahkan `-1`, `-2` pada id.
- [ ] **Step 4: Jalankan.** Run: `npm run test:worker`. Expected: PASS semua.
- [ ] **Step 5: Commit.** `git add worker test/worker && git commit -m "feat(worker): content read/save with ETag and pruned history index"`

---

### Task 7: Upload multipart 3 varian

**Files:**
- Create: `worker/routes/upload.ts`
- Test: `test/worker/upload.test.ts`; tambahkan `fakeImage(kind: 'webp'|'jpg', bytes: number): Uint8Array` ke `helpers.ts` (header magic byte yang benar, sisanya nol)

**Interfaces:**
- Consumes: `requireAuth` (Task 5), `UPLOAD_KEY_PREFIX` (Task 3).
- Produces: `POST /api/cms/upload`, `multipart/form-data` dengan field file `lg`, `md`, `sm` dan field teks `ext` (`webp|jpg`), `w`, `h` (dimensi lg, bilangan bulat 1…2400), `mdWidth`, `smWidth` (bilangan bulat, `smWidth ≤ mdWidth ≤ w`), `color` (`#RRGGBB`).
  - Respons 200: `{ ok: true, photo: Photo }` dengan `id = 'ph-' + 12 hex acak`, `src = '/images/uploads/' + id`, `variants = { sm: smWidth, md: mdWidth, lg: w }`, `alt: ''`, `caption: ''`, `seriesId: null`, `inMarquee: false`, `focusX: 50`, `focusY: 50`.
  - Disimpan di R2 sebagai `images/uploads/<id>-<v>.<ext>` dengan `contentType` sesuai ext dan cache immutable.
  - Urutan cek: auth → content-type multipart → semua field ada dan valid → ukuran (lg ≤ 4.194.304, md ≤ 1.572.864, sm ≤ 307.200 byte) → magic byte tiap file sama dengan `ext` → kuota → tulis. **Semua cek dilakukan sebelum file pertama ditulis.** Bila salah satu `put` gagal, objek yang sudah ditulis dihapus.
  - Kuota: hitung objek `-lg.` di bawah `images/uploads/` (list berhalaman). Bila `≥ maxPhotosFrom(env)` → 409 `{ error: 'Batas <N> foto tercapai. Hapus foto lama dulu.' }`.
  - Pesan error lain: 413 `'Ukuran file <v> terlalu besar.'`, 422 `'Isi file <v> tidak cocok dengan format <ext>.'`, 400 `'Data upload tidak lengkap.'`, 415 `'Upload harus multipart/form-data.'`.

- [ ] **Step 1: Tulis tes yang gagal**

```ts
// test/worker/upload.test.ts
import { describe, it, expect } from 'vitest';
import { env } from 'cloudflare:workers';
import { beforeEach } from 'vitest';
import { call, login, fakeImage, resetBucket } from './helpers';
beforeEach(resetBucket);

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
```

- [ ] **Step 2: Jalankan, pastikan gagal.** Run: `npm run test:worker -- upload`. Expected: FAIL.
- [ ] **Step 3: Implementasikan `routes/upload.ts` dan pasang di router.** Baca body dengan `readBoundedBytes` (maks 6 MB, 413 `'Ukuran upload terlalu besar.'`), lalu parse form dari byte itu (lihat Aturan Workers); jangan `request.formData()` langsung. Untuk deteksi magic byte, salin `detectImageMimeFromBytes` dari WP01 ke `worker/lib/http.ts`.
- [ ] **Step 4: Jalankan.** Run: `npm run test:worker`. Expected: PASS semua.
- [ ] **Step 5: Commit.** `git add worker test/worker && git commit -m "feat(worker): multipart three-variant upload with quota"`

---

### Task 8: Sajikan foto, media, reset, riwayat

**Files:**
- Create: `worker/routes/images.ts`, `worker/routes/media.ts`, `worker/routes/reset.ts`, `worker/routes/history.ts`
- Test: `test/worker/media.test.ts`; tambahkan `uploadPhoto(): Promise<Photo>` ke `helpers.ts` (memakai alur Task 7)

**Interfaces:**
- Consumes: `parseUploadFileName`, `collectPhotoIds` (Task 3); `readContent`, `writeContent`, `archiveCurrent`, `readHistoryIndex` (Task 6).
- Produces:
  - `GET|HEAD /images/uploads/<file>`: nama harus lolos `parseUploadFileName`, bila tidak 404. Ambil key `images/uploads/<file>`, lalu kembalikan 200 dengan `ETag`, cache immutable, dan `nosniff`, atau 304 bila `If-None-Match` cocok, atau 404.
  - `GET /api/cms/media` (auth) → `{ items: Array<{ id: string; files: string[]; bytes: number; referenced: boolean }>, count: number, totalBytes: number, maxPhotos: number }`. `referenced` bernilai true bila id ada di konten aktif atau di `photoIds` salah satu entri riwayat.
  - `POST /api/cms/media/delete` (auth, JSON `{ ids: string[] }`, 1–100 id dengan format `^ph-[0-9a-f]{12}$`) → `{ deleted: string[], skipped: string[] }`. Id yang `referenced` masuk `skipped` dan tidak dihapus. Key R2 dibangun dari bagian hasil parse (`UPLOAD_KEY_PREFIX + id + '-' + v + '.' + ext`), bukan dari input mentah. **Bila `cms/content.json` ada di R2 tetapi `readContent` jatuh ke seed (konten rusak), tolak dengan 409 `'Konten situs tidak terbaca. Pulihkan dari riwayat dulu sebelum menghapus foto.'`**, karena semua foto unggahan akan tampak tak terpakai. Tambahkan tes untuk kasus ini.
  - `POST /api/cms/reset` (auth, JSON `{ confirm: 'RESET' }`, selain itu 400 `'Ketik RESET untuk konfirmasi.'`) → `archiveCurrent`, lalu: **bila `cms/starter.json` ada di R2** (konten awal klien yang ditulis `client:new`, PRD §12.4 langkah 7) dan lolos migrasi + validasi, tulis isinya sebagai `cms/content.json` dan kembalikan `{ ok: true, etag: <etag baru> }`; **bila tidak ada**, hapus `cms/content.json` dan kembalikan `{ ok: true, etag: '"seed"' }`. File di `images/uploads/` tidak disentuh. Tambahkan tes untuk kedua jalur. (Keputusan owner 2026-12-09: tidak ada situs demo, jadi reset di situs klien tidak boleh mengembalikan persona Raka.)
  - `GET /api/cms/history` (auth) → `{ versions: Array<{ id: string; savedAt: string }> }`; `GET /api/cms/history/<id>` (auth, id `^[0-9T.Z-]{20,40}$`) → isi konten versi itu, atau 404. **Router Task 5 hanya mencocokkan path persis** (`CMS_ROUTES` di `worker/index.ts`): Task 8 menambahkan pencocokan untuk `/api/cms/history/<id>` dengan tetap mempertahankan 405 + `Allow` dan HEAD lewat handler GET.

- **Diperbarui saat implementasi dan review Task 8 (2026-12-10), menggantikan teks di atas bila bertentangan:**
  - `readContent` mencari cadangan berurutan: `cms/content.json` (valid) → `cms/starter.json` dari R2 (valid) → seed bawaan. Cadangan starter melaporkan etag `"seed"` dan `X-Content-Source: starter`. Alasannya keputusan owner: persona demo tidak boleh pernah tampil di situs klien. `GET /` dan `/content.json` tetap satu `get` R2 pada jalur normal.
  - Reset: starter valid → arsipkan, tulis starter sebagai `cms/content.json` dengan `onlyIf: { etagMatches }` (konflik → 409 `'Konten diubah di tempat lain. Muat ulang?'`); starter ada tapi rusak → 409 `'Konten awal situs tidak terbaca. Hubungi pengelola situs.'` tanpa perubahan apa pun; tanpa starter → arsipkan, cek etag dengan `head`, lalu hapus `cms/content.json`.
  - Media list: `items[]` mencakup id dengan file parsial (sm/md tanpa lg), tiap item `{ id, files, bytes, referenced, historyOnly }`; `referenced` juga menghitung foto di starter; `count` = jumlah id yang punya file lg (aturan yang sama dengan kuota upload); tambahan `truncated`, `contentReadable`, `starterReadable` untuk peringatan di UI Plan 4.
  - Media delete: 409 juga bila `cms/starter.json` ada tapi bukan JSON yang bisa dibaca (`'Konten awal situs tidak terbaca. Perbaiki dulu sebelum menghapus foto.'`); id dari listing yang terpotong batas halaman dianggap belum terlihat.
  - Riwayat: id divalidasi dengan predikat format riwayat milik `store.ts` (lebih ketat dari regex di atas), 404 `'Versi riwayat tidak ditemukan.'`.
  - Foto: `If-None-Match` (termasuk `W/` dan daftar berkoma) → 304; `*` memakai `head()`; `Content-Type` hanya `image/webp` atau `image/jpeg`.
  - Batas subrequest Free (50): kasus terburuk media list, media delete, dan reset diuji ≤ 45 dengan `MAX_HISTORY=20`.

- [ ] **Step 1: Tulis tes yang gagal**

```ts
// test/worker/media.test.ts
import { describe, it, expect } from 'vitest';
import { env } from 'cloudflare:workers';
import { beforeEach } from 'vitest';
import { call, login, seedContent, uploadPhoto, resetBucket } from './helpers';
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
```

- [ ] **Step 2: Jalankan, pastikan gagal.** Run: `npm run test:worker -- media`. Expected: FAIL.
- [ ] **Step 3: Implementasikan keempat route dan pasang di router.**
- [ ] **Step 4: Jalankan.** Run: `npm run test:worker`. Expected: PASS semua.
- [ ] **Step 5: Commit.** `git add worker test/worker && git commit -m "feat(worker): serve uploads, media cleanup, reset to demo, history API"`

---

### Task 9: Penulisan ulang HTML

**Files:**
- Create: `worker/lib/html.ts`
- Modify: `worker/index.ts` (fallback aset: pola SPA WP01 baris 529–553, lalu `rewriteHtml` untuk respons `text/html`)
- Test: `test/worker/html.test.ts`

**Interfaces:**
- Consumes: `readContent` (Task 6), `photoVariantUrl`, `photoSrcSet` (Task 3), `applySecurityHeaders` (Task 5).
- Produces: `rewriteHtml(res: Response, req: Request, env: Env): Promise<Response>`, yang menghasilkan:
  - `<html lang="{meta.lang}" data-accent="{theme.accent}">`.
  - `<title>` dan meta `description`/`og:*`/`twitter:*` diisi seperti WP01 `rewriteHtmlMeta`. `og:image` dan `twitter:image` memakai URL **absolut** varian `md` dari foto `meta.ogPhotoId` (atau foto hero bila kosong). Base: `imageBaseFrom(env)` untuk foto unggahan, selain itu `meta.siteUrl || origin` dengan slash di akhir dibuang (bila hasil `photoVariantUrl` diawali `/`). `og:image:alt` = `"<fullName>, portfolio"`.
  - Di akhir `<head>`:
    1. `<link rel="preload" as="image" imagesrcset="{photoSrcSet(hero, base, ['md','lg'])}" imagesizes="100vw" fetchpriority="high">`
    2. `<script type="application/ld+json">` Person `{ name: fullName, jobTitle: hero.eyebrow, address: { "@type": "PostalAddress", addressLocality: meta.location }, sameAs: [instagramUrl] (bila ada) }`
    3. `<script type="application/json" id="cms-content">…</script>` berisi konten
    4. `<script type="application/json" id="site-config">{"imageBaseUrl":…,"templateVersion":…,"supportContact":…}</script>`
  - Semua JSON yang disisipkan lewat `safeJson(v: unknown): string` = `JSON.stringify(v)` lalu ganti `<` → `\u003c`, `>` → `\u003e`, `&` → `\u0026`, U+2028 → `\u2028`, U+2029 → `\u2029`. Nilai atribut di-escape dengan `escapeAttr()` (`&`, `"`, `<`, `>`).
  - Untuk path `/admin` dan `/admin/*`: tambahkan `<meta name="robots" content="noindex">` dan header `X-Robots-Tag: noindex`.
  - HTML selalu `Cache-Control: no-cache`. Bila konten tidak bisa dibaca sama sekali (seed juga gagal), kembalikan HTML asli plus header keamanan saja.

- [ ] **Step 1: Tulis tes yang gagal**

```ts
// test/worker/html.test.ts
import { describe, it, expect } from 'vitest';
import { env } from 'cloudflare:workers';
import { beforeEach } from 'vitest';
import { call, seedContent, resetBucket } from './helpers';
beforeEach(resetBucket);

const html = async (path = '/', overrides = {}) => { const r = await call(path, {}, overrides); return { r, t: await r.text() }; };
const inline = (t: string, id: string) => JSON.parse(t.match(new RegExp(`<script type="application/json" id="${id}">(.*?)</script>`, 's'))![1]);

describe('html rewrite', () => {
  it('injects lang, accent, title, og image (absolute md)', async () => {
    const { r, t } = await html();
    expect(t).toContain('<html lang="id" data-accent="tungsten">');
    expect(t).toMatch(/<meta property="og:image" content="https:\/\/site\.test\/images\/demo\/ph-demo-hero01-md\.webp">/);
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
    expect(inline(t, 'cms-content').meta.fullName).toBe('Raka Pradipta');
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
```

- [ ] **Step 2: Jalankan, pastikan gagal.** Run: `npm run test:worker -- html`. Expected: FAIL.
- [ ] **Step 3: Implementasikan `html.ts`** dengan `HTMLRewriter`: handler `html` (atribut), `title` (`setInnerContent(text)`; teks otomatis di-escape), `meta` (`setAttribute`; atribut di-escape oleh runtime), dan `head` (`append(..., { html: true })` hanya untuk string yang dibangun lewat `safeJson`/`escapeAttr`). Ekspor `safeJson` dan `escapeAttr`.
- [ ] **Step 4: Jalankan.** Run: `npm run test:worker`. Expected: PASS semua. Bila format atribut `<meta ...>` keluaran HTMLRewriter berbeda (misalnya ` />`), sesuaikan regex di tes pada bagian penutup tag saja.
- [ ] **Step 5: Commit.** `git add worker test/worker && git commit -m "feat(worker): HTML rewrite with inline content, OG, preload, JSON-LD, noindex"`

---

### Task 10: Pemuat data frontend, stub App, verifikasi dev end-to-end, README

**Files:**
- Create: `src/lib/siteData.ts`, `test/src/siteData.test.ts`, `README.md`
- Modify: `src/App.tsx`

**Interfaces:**
- Consumes: tipe dan `migrateContent` dari `shared` (Task 2–3); kontrak HTML Task 9 (`#cms-content`, `#site-config`).
- Produces (dipakai Plan 2 dan Plan 4):
  - `interface SiteConfig { imageBaseUrl: string; templateVersion: string; supportContact: string }`
  - `parseInlineJson<T>(text: string | null | undefined): T | null`. Mengembalikan `null` untuk null, kosong, atau JSON rusak; tidak pernah melempar error.
  - `getSiteConfig(doc?: Document): SiteConfig`. Default `{ imageBaseUrl: '', templateVersion: 'dev', supportContact: '' }`.
  - `loadContent(doc?: Document, fetchFn?: typeof fetch): Promise<PortfolioContent>`. Urutannya: inline `#cms-content`, lalu `fetch('/api/cms/content', { cache: 'no-store' })`, lalu `fetch('/content.json')`. Setiap hasil dijalankan lewat `migrateContent`. Bila semuanya gagal, lempar `Error('Konten tidak bisa dimuat.')`.

- [ ] **Step 1: Tulis tes yang gagal**

```ts
// test/src/siteData.test.ts
import { it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseInlineJson, loadContent } from '../../src/lib/siteData';
const seed = readFileSync('public/content.json', 'utf8');
const doc = (inner: string | null) => ({ getElementById: (id: string) => id === 'cms-content' && inner !== null ? { textContent: inner } : null }) as unknown as Document;

it('parseInlineJson tolerates garbage', () => {
  expect(parseInlineJson('{bad')).toBeNull();
  expect(parseInlineJson('')).toBeNull();
  expect(parseInlineJson<{ a: number }>('{"a":1}')).toEqual({ a: 1 });
});
it('prefers inline content without fetching', async () => {
  const f = vi.fn();
  const c = await loadContent(doc(seed), f as any);
  expect(c.meta.fullName).toBe('Raka Pradipta');
  expect(f).not.toHaveBeenCalled();
});
it('falls back to API then /content.json', async () => {
  const f = vi.fn()
    .mockResolvedValueOnce(new Response('x', { status: 500 }))
    .mockResolvedValueOnce(new Response(seed, { status: 200 }));
  const c = await loadContent(doc(null), f as any);
  expect(c.hero.photoId).toBe('ph-demo-hero01');
  expect(f.mock.calls.map((a) => String(a[0]))).toEqual(['/api/cms/content', '/content.json']);
});
it('throws Indonesian error when everything fails', async () => {
  const f = vi.fn().mockResolvedValue(new Response('x', { status: 500 }));
  await expect(loadContent(doc(null), f as any)).rejects.toThrow('Konten tidak bisa dimuat.');
});
```

- [ ] **Step 2: Jalankan, pastikan gagal.** Run: `npm run test:unit -- siteData`. Expected: FAIL.
- [ ] **Step 3: Implementasikan `siteData.ts`, lalu ubah `App.tsx`**

`App` memanggil `loadContent()` sekali. Saat memuat tampilkan `role="status"` "Memuat…"; bila gagal tampilkan pesan error. Bila berhasil:
- di rute `/admin`: `<main><h1>CMS</h1><p>Panel admin dibangun di Plan 4.</p></main>`;
- di rute lain: `<main id="main"><h1>{nameLine1} {nameLine2}</h1><img src={photoVariantUrl(hero,'md',cfg.imageBaseUrl)} srcSet={photoSrcSet(hero, cfg.imageBaseUrl, ['md','lg'])} sizes="100vw" width={hero.w} height={hero.h} alt={hero.alt} /></main>`.

Bungkus dengan `ErrorBoundary`.
- [ ] **Step 4: Jalankan semua tes.** Run: `npm test`. Expected: PASS (unit + worker).
- [ ] **Step 5: Verifikasi end-to-end di dev**

Salin `.dev.vars.example` ke `.dev.vars` dan isi nilainya. Run: `npm run dev`, lalu:
- `curl -s http://127.0.0.1:5173/` → mengandung `id="cms-content"` dan `data-accent="tungsten"`. Ini membuktikan pola `run_worker_first` untuk `/` berfungsi.
- `curl -s -o NUL -w "%{http_code}" http://127.0.0.1:5173/images/demo/ph-demo-hero01-md.webp` → `200`.
- Buka `http://127.0.0.1:5173/` di browser: nama "RAKA PRADIPTA" dan foto placeholder hero tampil, tanpa error CSP di console.
- `curl -s http://127.0.0.1:5173/admin -D -` → ada header `X-Robots-Tag: noindex`.
- `npm run build` → sukses. Cari passcode di bundle: `Select-String -Path dist\**\*.js -Pattern "passcode-lokal|cmsPasscode"` → tidak ada hasil.

- [ ] **Step 6: Tulis `README.md`**

Isinya: tujuan repo (template WP02, PRD di `docs/superpowers/specs/`), perintah `npm install`, `npm run dev` (dengan `.dev.vars`), `npm test`, `npm run demo:build`, daftar endpoint API (tabel dari Task 5–9), dan catatan bahwa deploy per klien menyusul di Plan 5.

- [ ] **Step 7: Commit**

```powershell
git add src test/src README.md
git commit -m "feat(app): inline content loader, stub app, README"
```

---

## Catatan untuk Plan 2–5 (dari review Plan 1)

- **Stat:** akhiran disimpan tanpa spasi; renderer: `/^\p{L}/u.test(suffix) ? value + '\u00A0' + suffix : value + suffix`. CMS (Plan 4) memberi petunjuk bahwa spasi ditambahkan otomatis.
- **Token teks:** `footerText` berisi `{year}`; `whatsappMessage` berisi `{name}` (kata pertama `meta.fullName`). Penggantian dikerjakan Plan 3.
- **Foto demo AI** (PRD §14.2): awal Plan 2 memperluas `make-demo.mjs` agar memproses `demo-source/` bila ada; batas folder demo menjadi ≤ 30 MB. Tes jumlah file demo (`demo folder holds exactly the seed variants`) tetap berlaku.
- **Hero di HP:** pada placeholder, label "DEMO" dan nomor frame berada di tepi sehingga terpotong `object-fit: cover` di layar HP. Tidak relevan setelah foto AI masuk, tetapi titik fokus hero tetap perlu dicek di prototipe.
- **Uji di situs yang sudah di-deploy (Plan 5, uji penerimaan):** (1) `curl -sI -H 'Accept-Encoding: gzip' https://<situs>/api/cms/content` untuk melihat apakah `ETag` dilemahkan atau dibuang edge; editor sudah memakai `X-Content-Etag` sebagai cadangan. (2) Simpan pertama di R2 kosong memakai `put` tanpa syarat, jadi dua simpan pertama yang benar-benar bersamaan bisa saling menimpa. Coba `onlyIf: new Headers({ 'If-None-Match': '*' })` terhadap bucket sungguhan (`wrangler dev --remote`); bila terbukti `put` mengembalikan `null` saat objek sudah ada, pakai syarat itu dan kembalikan 409.
- **Tautan Instagram (review Task 9):** halaman publik Plan 2 memakai `instagramProfileUrl(contact)` dari `shared/links.ts`, aturan yang sama dengan `sameAs` JSON-LD di Worker (URL bila diisi, selain itu dibangun dari handle). Deskripsi situs yang kosong jatuh ke `hero.tagline` di tag meta; CMS Plan 4 tetap mendorong pemilik mengisinya (target SEO ≥ 95, PRD §13.1).
- **Upload (review Task 7):** (1) Plan 5: catat `cpuTime` upload 6 MB dari log produksi; bila mendekati 10 ms, ganti loop baca `readBoundedBytes` dengan reader BYOB ke satu buffer (`getReader({ mode: 'byob' })`). (2) Plan 4: kuota dicek tidak atomik, jadi upload paralel bisa melampauinya sebanyak jumlah upload paralel; editor mengunggah satu per satu bila sisa kuota lebih kecil dari antrean. (3) **Diputuskan di awal Plan 4, sebelum client upload ditulis:** server membaca dimensi dari header WebP (VP8/VP8L/VP8X) dan JPEG (SOF) lalu menolak 422 bila tidak cocok dengan `w`/`mdWidth`/`smWidth`, atau tetap percaya nilai dari client. Rekomendasi reviewer: baca dari header (murah, menangkap bug client yang membuat srcset salah permanen karena cache immutable); konsekuensinya `fakeImage` harus menulis header VP8/SOF sungguhan.
- **`dist/worker/.dev.vars`:** `vite build` menyalin secret lokal ke sini (di-gitignore). Pemindai secret Task 10 juga memeriksa file ini, dan skrip deploy Plan 5 tidak pernah mengunggahnya.
- **Gambar demo dibuat ulang hanya bila demo berubah:** font dan libvips di OS lain menghasilkan byte berbeda.
- **Loader konten dan App (review Task 10), dikerjakan saat App ditulis ulang di Plan 2:** (1) Fetch cadangan di `loadContent` diberi batas waktu `AbortSignal.timeout(8000)`, agar jaringan yang menggantung berakhir di layar error, bukan loading tanpa akhir. (2) Tambah `readInlineContent(doc): PortfolioContent | null` yang sinkron, dipakai untuk render pertama tanpa state loading. `loadContent` tetap ada sebagai cadangan bila sisipan inline tidak ada atau rusak. (3) Tes render App dengan jsdom untuk ketiga state: konten inline, fetch cadangan, dan error.
- **Uji manual di `npm run dev` (review Task 10), dijalankan di akhir Plan 2:** `/index.html` → 307 ke `/`; `HEAD /` tanpa body; `/admin/xyz` tetap memuat app dengan `X-Robots-Tag: noindex`; `/api/nope` → 404 JSON; `/images/uploads/x` → 404; HMR jalan setelah mengubah komponen (preamble eksternal); login lalu logout pulang-pergi memakai `.dev.vars` milik pemilik (pemilik yang mengetik passcode).

## Self-Review (sudah dijalankan saat menulis plan)

- **Cakupan spec untuk Plan 1:** §5.1 aturan 1–4 (Task 1, 9, 6/8, 3); §7.1–7.3 bagian backend (Task 1, 5); §10.2 model dan aturan konten (Task 2–3); §10.4 bagian server (Task 7); §10.5 preset dan kontras (Task 3); §10.7 reset (Task 8); §10.8 riwayat dan pembersihan (Task 6, 8); §10.9 keamanan (Task 5, 9); §11 semua endpoint (Task 5–9); §13.6 tidak ada secret di bundle (Task 10). Aturan `clients:usage`, bagian halaman (§8–9), layar CMS (§10.3), dan skrip deploy (§12) sengaja diserahkan ke Plan 2–5.
- **Konsistensi nama:** `Env`, `readContent`, `writeContent`, `archiveCurrent`, `readHistoryIndex`, `photoVariantUrl`, `photoSrcSet`, `parseUploadFileName`, dan `UPLOAD_KEY_PREFIX` dipakai sama di semua task.
- **Keputusan yang menyimpang dari teks PRD:** key R2 `images/uploads/…` (bukan `uploads/…`), dengan alasan di Global Constraints.
