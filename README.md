# WP02: template portfolio fotografer

Template situs portfolio untuk fotografer: satu halaman publik plus CMS sederhana (`/admin`) untuk pemilik situs. Setiap klien mendapat salinan sendiri dengan Worker, bucket R2, dan passcode masing-masing. Konten awal di `public/content.json` adalah portofolio owner untuk HRD dalam bahasa Inggris (M. Rio Rivalda, IT Support dan web programmer di Medan), dengan nomor WhatsApp placeholder; situs klien memakai konten awalnya sendiri.

Dokumen acuan:

- PRD (disetujui owner): `docs/superpowers/specs/2026-12-09-wp02-fotografer-portfolio-design.md`
- Copy demo: `docs/superpowers/specs/2026-12-09-wp02-demo-copy.md`
- Rencana implementasi: `docs/superpowers/plans/` (Plan 1: fondasi & backend; Plan 2: halaman publik + responsif)
- Arah desain UI (wajib untuk Plan 2–4): `DESIGN.md`

Status saat ini (akhir Plan 2): backend Worker lengkap; halaman publik `/` lengkap dan statis (Navbar, Hero, Tentang, Karya, Galeri, Layanan, Kontak, Footer), responsif dari 360 px, dengan tes unit dan e2e. `/admin` masih placeholder. Efek gerak dibangun di Plan 3, CMS di Plan 4, skrip deploy per klien di Plan 5.

## Arsitektur singkat

- **Satu Cloudflare Worker + static assets** (bukan Pages; tanpa folder `functions/`). Konfigurasi di `wrangler.toml`.
- `run_worker_first` hanya untuk `/`, `/index.html`, `/admin`, `/admin/*`, `/api/*`, `/content.json`, dan `/images/uploads/*`. Aset lain disajikan langsung tanpa Worker.
- Worker menulis ulang `index.html` di setiap kunjungan: konten aktif disisipkan sebagai `<script type="application/json" id="cms-content">`, konfigurasi situs sebagai `#site-config`, plus meta SEO/OG, preload foto hero, dan JSON-LD.
- Frontend: React 19 + Vite + TypeScript strict + Tailwind CSS v4, tanpa router. `src/main.tsx` membaca konten dari sisipan itu **sebelum** render pertama (`readInlineContent`), jadi halaman langsung tampil tanpa layar memuat. Fetch `/api/cms/content` lalu `/content.json` hanya cadangan, dengan batas waktu 8 detik sebelum layar error.
- Skema konten, validator, dan migrasi ada di `shared/`, dipakai bersama oleh Worker dan frontend (loader konten sekarang, CMS di Plan 4).

| Folder | Isi |
|---|---|
| `shared/` | tipe `PortfolioContent`, batas, `validateContent`, `migrateContent`, preset aksen, helper URL foto |
| `worker/` | router (`index.ts`), `lib/` (http, auth, store R2, rewrite HTML), `routes/` |
| `src/` | aplikasi React, lihat tabel di bawah |
| `public/` | seed `content.json`, foto placeholder `images/demo/`, favicon |
| `public/fonts/`, `public/textures/` | woff2 Archivo + JetBrains Mono (hasil `fonts:build`) dan `grain.webp` (hasil `grain:build`) |
| `scripts/` | `make-demo.mjs`, `demo-photos.mjs`, `demo-content.mjs` (sumber seed), `copy-fonts.mjs`, `make-grain.mjs` |
| `test/` | `shared/`, `src/`, `scripts/` (unit; Node, atau jsdom per file), `worker/` (workerd), `e2e/` (Playwright), `fixtures/` (konten seed/max/min) |

Isi `src/`:

| Path | Isi |
|---|---|
| `main.tsx`, `App.tsx`, `PublicPage.tsx` | baca konten inline + tema, status memuat/error, rute `/admin`, urutan bagian |
| `lib/content.ts` | aturan konten murni: bagian yang tampil, menu, tujuan CTA (dengan cadangan kontak), token `{year}`/`{name}`, baris galeri, format angka |
| `lib/siteData.ts`, `lib/uiText.ts`, `lib/theme.ts`, `lib/fitText.ts` | pemuat konten, teks UI id/en, aksen + grain, ukuran nama hero |
| `components/` | `SiteContext`, `Navbar`, `MobileMenu`, `Footer`, `SectionLabel`, `RevealHeading`, `Preloader`, `ResponsiveImage`, `PhotoViewer`, `QuickForm`, `Icons` |
| `sections/` | `Hero`, `About`, `Work` (+ `work.css`), `Gallery`, `Services`, `Contact` |
| `hooks/` | `useActiveSection`, `useFitText`, `useMediaQuery`, `useModalDialog` |
| `motion/` | efek gerak (GSAP + Lenis), lihat "Gerak" di bawah |
| `styles/` | `tokens.css` (token DESIGN.md, fokus, grain, kelas teks/tombol) dan `fonts.css` (hasil `fonts:build`) |

### Gerak

Semua gerak ada di `src/motion/` dan merupakan lapisan tambahan: tanpa JavaScript gerak, atau bila efek melempar error, halaman tampil utuh dalam keadaan akhir.

- **Tiga mode** (`modes.ts`), dipilih per komponen lewat `useMotion` (satu `gsap.matchMedia` per komponen, di-revert saat mode berubah atau komponen dilepas):
  - `full`: lebar ≥ 1024 px, pointer halus dengan hover, tanpa reduced motion. Semua efek, termasuk pin hero dan trek Karya, kartu miring, magnetic.
  - `light`: gerak diizinkan tetapi bukan `full` (HP, tablet, layar sentuh). Efek lebih ringan tanpa pin: carousel Karya, marquee lebih pelan.
  - `reduced`: `prefers-reduced-motion: reduce`. Statis: tanpa preloader, tanpa pin, Galeri berupa strip geser manual tanpa tombol Jeda.
- **Lenis** (`smoothScroll.ts`) hanya aktif di luar `reduced`. Dialog dan menu memanggil `pauseScroll()` selama terbuka. Gulir dari kode memakai `scrollToElement` / `scrollToY` agar Lenis dan ScrollTrigger tetap sinkron.
- **Isi folder:** `gsap.ts` (registrasi plugin, `refreshAfterAssets`), `intro.ts` + `introState.ts` (preloader), `reveal.ts` (judul per baris, tirai foto), `counter.ts`, `work.ts`, `viewerFlip.ts`, `marquee.ts`, `magnetic.ts`. Fungsi hitungan murni di setiap file dites di `test/src/motion/`.
- **Mematikan intro:** isi konten `intro.enabled: false`. Kunjungan ulang dalam satu sesi browser sudah otomatis memakai intro pendek.
- **Anggaran:** JS awal ≤ 150 KB gzip (`node scripts/measure-bundle.mjs`, sekarang sekitar 142 KB). Target ≥ 50 fps rata-rata dengan CPU 4× lebih lambat (PRD §13.2); hasil ukur ada di plan 3, bagian "Hasil cek rasa".

### Penyimpanan R2

| Key | Isi |
|---|---|
| `cms/content.json` | konten aktif |
| `cms/starter.json` | konten awal klien (cadangan baca dan tujuan reset) |
| `cms/history/<id>.json`, `cms/history/index.json` | versi lama dan indeksnya |
| `images/uploads/ph-<12 hex>-<sm\|md\|lg>.<webp\|jpg>` | foto unggahan, 3 varian |

Urutan baca konten: `cms/content.json` → `cms/starter.json` → seed `public/content.json`. Isi yang rusak atau tidak lolos validasi dilewati, jadi situs tetap tampil.

### Konfigurasi Worker

- Variabel (`[vars]` di `wrangler.toml`): `TEMPLATE_VERSION`, `IMAGE_BASE_URL` (origin foto unggahan; kosong = origin situs; wajib `https:`, kecuali `http:` untuk localhost/127.0.0.1), `MAX_PHOTOS` (default 200), `MAX_HISTORY` (default 10, maksimal 20; nilai lebih besar dipotong ke 20), `SUPPORT_CONTACT`.
- Secret: `CMS_PASSCODE` dan `CMS_SESSION_SECRET`. Tidak pernah ditulis di kode, seed, atau `wrangler.toml`. Lokal dari `.dev.vars`; di Cloudflare lewat `wrangler secret put`.

## Prasyarat

- Node.js dan npm. Repo ini dikembangkan dengan Node 26.14 dan npm 11.21.
- Contoh perintah di README ditulis untuk PowerShell Windows. Skrip npm memakai Node, jadi juga jalan di Git Bash; pilih satu shell dan pakai terus untuk semua perintah npm dan tes (lihat [Flake Vitest yang dikenal](#flake-vitest-yang-dikenal)).
- Untuk dev lokal, Worker dan R2 dijalankan secara lokal oleh `@cloudflare/vite-plugin`; data R2 lokal tersimpan di `.wrangler/state/` (di-gitignore).

## Instalasi

```powershell
npm install
```

## Dev lokal

1. Buat `.dev.vars` dari contoh, lalu **ganti kedua nilainya** dengan nilai acak milik Anda sendiri. Perintah ini tidak menimpa `.dev.vars` yang sudah ada:

   ```powershell
   if (-not (Test-Path .dev.vars)) { Copy-Item .dev.vars.example .dev.vars }
   ```

   Buat nilai acak (jalankan dua kali, satu untuk tiap secret; hasilnya 32 karakter):

   ```powershell
   node -e "console.log(crypto.randomBytes(24).toString('base64url'))"
   ```

   Worker menolak nilai contoh dari `.dev.vars.example`, `CMS_PASSCODE` yang kurang dari 12 karakter, dan `CMS_SESSION_SECRET` yang kurang dari 32 karakter. Selama itu, `GET /api/cms/status` melaporkan `writable: false` beserta nama config di `missingConfig`, dan login dijawab 503.

   `.dev.vars` tidak pernah di-commit (`.gitignore`). `npm run build` menyalinnya ke `dist/worker/.dev.vars` (juga di-gitignore); file itu tidak boleh ikut diunggah.

2. Jalankan:

   ```powershell
   npm run dev
   ```

   Buka `http://127.0.0.1:5173/` (Vite memakai port berikutnya bila 5173 terpakai). `/` dan `/admin` dilayani lewat Worker, jadi konten inline dan header keamanan (termasuk CSP `script-src 'self'`) sudah aktif di dev. Login CMS lewat http hanya diizinkan untuk host lokal (localhost, 127.0.0.0/8, ::1, LAN 10/8, 172.16/12, 192.168/16); di produksi login wajib https.

   Karena CSP itu, preamble React Refresh dimuat sebagai modul dari baris pertama `src/main.tsx` (`import '@vitejs/plugin-react/preamble'`), dan plugin `externalReactPreamble` di `vite.config.ts` membuang salinan inline-nya. Jangan hapus keduanya: tanpa itu halaman dev kosong dengan error "can't detect preamble".

## Tes dan pemeriksaan

| Perintah | Isi |
|---|---|
| `npm test` | `test:unit` lalu `test:worker` |
| `npm run test:unit` | Vitest: `test/shared/`, `test/src/`, `test/scripts/` (komponen memakai `// @vitest-environment jsdom`) |
| `npm run test:worker` | Vitest + `@cloudflare/vitest-plugin` (runtime workerd): `test/worker/` |
| `npm run test:e2e` | Playwright di `npm run dev` port 5199 (dipakai ulang bila sudah jalan): overflow 360/768/1440 untuk konten seed/max/min, keyboard, menu, viewer, foto gagal, axe, `/admin`, plus `motion.spec.ts` (intro, pin, viewer, marquee, Kontak, reduced motion). Sekali saja sebelumnya: `npx playwright install chromium` |
| `npm run typecheck` | `tsc` untuk `tsconfig.json` (src, shared), `tsconfig.worker.json`, dan `tsconfig.test.json` |
| `npm run build` | `typecheck` lalu `vite build` → `dist/client/` dan `dist/worker/` (termasuk `wrangler.json` hasil generate) |
| `node scripts/measure-bundle.mjs` | perkiraan JS publik awal dengan esbuild, gzip, keluar 1 bila > 150 KB (PRD §13.1). Tidak memanggil `npm run build`. `--without-motion` untuk pembanding tanpa gsap/lenis |
| `npm run cf-typegen` | membuat ulang `worker/worker-configuration.d.ts`; jalankan setiap kali `wrangler.toml` berubah |

Satu file tes saja: `npm run test:unit -- siteData`.

### Flake Vitest yang dikenal

`npm run test:unit` kadang gagal sebelum tes berjalan dengan pesan `Vitest failed to find the current suite` atau "Tests no tests". Ini muncul terutama setelah menjalankan tes bergantian dari PowerShell dan Git Bash, atau pada 2–3 run pertama setelah file atau tsconfig berubah, lalu pulih sendiri. Jalankan semua perintah npm/tes dari satu shell yang sama (PowerShell atau Git Bash, jangan bergantian). Bila muncul, jalankan ulang sampai tiga kali; bila lolos, itu bukan kegagalan kode.

## Data demo

```powershell
npm run demo:build
```

Membuat foto `public/images/demo/*.webp` (3 varian per foto, dengan sharp) dan menulis `public/content.json` dari `scripts/demo-content.mjs`. Jalankan hanya bila data demo berubah: font dan libvips di OS lain menghasilkan byte gambar yang berbeda.

Foto asli: taruh file di `demo-source/` (di-gitignore) dengan nama `hero`, `about`, `wedding-01` … `wedding-06`, `portrait-01` …, `street-01` …, `commercial-01` … `commercial-06` (ekstensi jpg/jpeg/png/webp), lalu jalankan `npm run demo:build`. Slot tanpa file tetap memakai placeholder, dan skrip mencetak slot mana yang masih placeholder. Foto tidak diperbesar. Varian lg dikompres bertahap (kualitas 80 → 72 → 64) agar ≤ 900 KB; foto yang masih di atas batas itu dilaporkan.

Aset tampilan lain (jalankan hanya bila sumbernya berubah):

| Perintah | Hasil |
|---|---|
| `npm run fonts:build` | salin woff2 latin dari `@fontsource-variable/archivo` dan `@fontsource/jetbrains-mono` ke `public/fonts/`, tulis `src/styles/fonts.css` (termasuk metric fallback Arial) |
| `npm run grain:build` | tulis `public/textures/grain.webp` (tile noise 128 px, deterministik) |

## API

Respons `/api/cms/*` dan `/content.json` berupa JSON dengan `Cache-Control: no-store`; pesan error berbahasa Indonesia di `{ "error": "…" }`. Aturan umum:

- **Sesi**: cookie `HttpOnly; SameSite=Strict; Path=/api/cms` (plus `Secure` di https), berlaku 8 jam. Mengganti passcode mengeluarkan semua sesi.
- Endpoint bersesi menjawab **401** tanpa sesi yang sah, dan **403** untuk POST dari origin lain.
- Body JSON wajib `Content-Type: application/json` (**415**); body dibaca dengan batas byte (**413** bila lewat).
- Method yang tidak didukung → **405** + header `Allow`; `HEAD` dilayani oleh handler `GET`. Path `/api/*` yang tidak dikenal → **404**. Error tak terduga → **500**.

| Method | Path | Auth | Kegunaan | Status utama |
|---|---|---|---|---|
| GET | `/api/cms/status` | publik | `writable`, `authenticated`, `templateVersion`, `supportContact`, dan `missingConfig` (nama config saja, tanpa nilai) | 200 |
| POST | `/api/cms/auth` | publik, same-origin, https (kecuali host lokal) | `{ passcode }` → cookie sesi. Maks 10 percobaan gagal per 15 menit per klien (dihitung per isolate) | 200, 400, 401, 403, 413, 415, 429 (+`Retry-After`), 503 (secret belum layak) |
| POST | `/api/cms/logout` | same-origin | hapus cookie sesi | 200, 403 |
| GET | `/api/cms/content` | publik | konten aktif + `ETag`, `X-Content-Etag`, `X-Content-Source` (`r2`/`starter`/`seed`) | 200 |
| GET | `/content.json` | publik | sama dengan `GET /api/cms/content` | 200 |
| POST | `/api/cms/content` | sesi | simpan konten (≤ 512 KB) dengan `If-Match` dari GET; versi lama masuk riwayat | 200 `{ ok, etag }`, 400, 409 (konflik), 413, 415, 422 (tidak valid), 428 (tanpa `If-Match`) |
| POST | `/api/cms/upload` | sesi | multipart: `lg`, `md`, `sm` + `ext`, `w`, `h`, `mdWidth`, `smWidth`, `color`; body ≤ 6 MB, lg ≤ 4 MB, md ≤ 1,5 MB, sm ≤ 300 KB, magic byte harus cocok | 200 `{ ok, photo }`, 400, 409 (kuota `MAX_PHOTOS`), 413, 415, 422, 500 (gagal tulis; varian yang sudah tertulis dihapus bila bisa, hasilnya dicatat di log sebagai `rolledBack`) |
| GET | `/api/cms/media` | sesi | daftar foto unggahan: `items` (`referenced`, `historyOnly`), `count`, `totalBytes`, `maxPhotos`, `truncated`, `contentReadable`, `starterReadable` (bila `false`, penghapusan ditolak 409) | 200 |
| POST | `/api/cms/media/delete` | sesi | `{ ids }` (1–100 id `ph-…`); foto yang masih dirujuk konten, starter, atau riwayat dilewati | 200 `{ deleted, skipped }`, 400, 409 (konten/starter tidak terbaca), 413, 415 |
| POST | `/api/cms/reset` | sesi | `{ "confirm": "RESET" }` → kembali ke `cms/starter.json` (atau seed bila tidak ada); versi aktif masuk riwayat; foto tidak disentuh | 200 `{ ok, etag }`, 400, 409, 413, 415 |
| GET | `/api/cms/history` | sesi | `{ versions: [{ id, savedAt }] }`, terbaru di depan | 200 |
| GET | `/api/cms/history/<id>` | sesi | isi satu versi apa adanya | 200, 404 |
| GET | `/images/uploads/<file>` | publik | foto unggahan dari R2, `Cache-Control: immutable`, mendukung `If-None-Match` | 200, 304, 404, 405 |
| GET | `/`, `/index.html`, `/admin`, `/admin/*` | publik | `index.html` yang ditulis ulang (konten inline, meta, JSON-LD); `/admin*` diberi `X-Robots-Tag: noindex` | 200; `/index.html` → 307 ke `/` (pengalihan dari aset statis diteruskan apa adanya) |

## Deploy

Deploy per klien (bucket R2, secret, konten awal, domain) menyusul di **Plan 5** sebagai skrip Node. Sebelum skrip itu ditulis, `@cloudflare/vite-plugin` harus dimigrasi dari 1.x ke 2.x (format config baru). `wrangler.toml` mewajibkan kedua secret (`[secrets] required`), jadi deploy gagal bila `CMS_PASSCODE` atau `CMS_SESSION_SECRET` belum dipasang.
