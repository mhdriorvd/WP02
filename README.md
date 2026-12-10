# WP02: template portfolio fotografer

Template situs portfolio untuk fotografer: satu halaman publik plus CMS sederhana (`/admin`) untuk pemilik situs. Setiap klien mendapat salinan sendiri dengan Worker, bucket R2, dan passcode masing-masing. Persona "Raka Pradipta" di `public/content.json` hanya konten awal bawaan; situs klien memakai konten awalnya sendiri.

Dokumen acuan:

- PRD (disetujui owner): `docs/superpowers/specs/2026-12-09-wp02-fotografer-portfolio-design.md`
- Copy demo: `docs/superpowers/specs/2026-12-09-wp02-demo-copy.md`
- Rencana implementasi: `docs/superpowers/plans/` (Plan 1: fondasi & backend)
- Arah desain UI (wajib untuk Plan 2–4): `DESIGN.md`

Status saat ini (akhir Plan 1): backend Worker lengkap dan teruji; frontend masih stub yang menampilkan nama dan foto hero dari konten. Halaman publik dibangun di Plan 2, efek gerak di Plan 3, CMS di Plan 4, skrip deploy per klien di Plan 5.

## Arsitektur singkat

- **Satu Cloudflare Worker + static assets** (bukan Pages; tanpa folder `functions/`). Konfigurasi di `wrangler.toml`.
- `run_worker_first` hanya untuk `/`, `/index.html`, `/admin`, `/admin/*`, `/api/*`, `/content.json`, dan `/images/uploads/*`. Aset lain disajikan langsung tanpa Worker.
- Worker menulis ulang `index.html` di setiap kunjungan: konten aktif disisipkan sebagai `<script type="application/json" id="cms-content">`, konfigurasi situs sebagai `#site-config`, plus meta SEO/OG, preload foto hero, dan JSON-LD.
- Frontend: React 19 + Vite + TypeScript strict + Tailwind CSS v4. `src/lib/siteData.ts` membaca konten dari sisipan itu; fetch `/api/cms/content` lalu `/content.json` hanya cadangan.
- Skema konten, validator, dan migrasi ada di `shared/`, dipakai bersama oleh Worker dan frontend (loader konten sekarang, CMS di Plan 4).

| Folder | Isi |
|---|---|
| `shared/` | tipe `PortfolioContent`, batas, `validateContent`, `migrateContent`, preset aksen, helper URL foto |
| `worker/` | router (`index.ts`), `lib/` (http, auth, store R2, rewrite HTML), `routes/` |
| `src/` | aplikasi React (masih stub) dan `lib/siteData.ts` |
| `public/` | seed `content.json`, foto placeholder `images/demo/`, favicon |
| `scripts/` | `make-demo.mjs` dan `demo-content.mjs` (sumber seed) |
| `test/` | `shared/`, `src/` (unit, Node) dan `worker/` (workerd) |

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
| `npm run test:unit` | Vitest di Node: `test/shared/` dan `test/src/` |
| `npm run test:worker` | Vitest + `@cloudflare/vitest-plugin` (runtime workerd): `test/worker/` |
| `npm run typecheck` | `tsc` untuk `tsconfig.json` (src, shared), `tsconfig.worker.json`, dan `tsconfig.test.json` |
| `npm run build` | `typecheck` lalu `vite build` → `dist/client/` dan `dist/worker/` (termasuk `wrangler.json` hasil generate) |
| `npm run cf-typegen` | membuat ulang `worker/worker-configuration.d.ts`; jalankan setiap kali `wrangler.toml` berubah |

Satu file tes saja: `npm run test:unit -- siteData`.

### Flake Vitest yang dikenal

`npm run test:unit` kadang gagal sebelum tes berjalan dengan pesan `Vitest failed to find the current suite` atau "Tests no tests". Ini muncul terutama setelah menjalankan tes bergantian dari PowerShell dan Git Bash, atau pada 2–3 run pertama setelah file atau tsconfig berubah, lalu pulih sendiri. Jalankan semua perintah npm/tes dari satu shell yang sama (PowerShell atau Git Bash, jangan bergantian). Bila muncul, jalankan ulang sampai tiga kali; bila lolos, itu bukan kegagalan kode.

## Data demo

```powershell
npm run demo:build
```

Membuat foto placeholder `public/images/demo/*.webp` (3 varian per foto, dengan sharp) dan menulis `public/content.json` dari `scripts/demo-content.mjs`. Jalankan hanya bila data demo berubah: font dan libvips di OS lain menghasilkan byte gambar yang berbeda.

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
