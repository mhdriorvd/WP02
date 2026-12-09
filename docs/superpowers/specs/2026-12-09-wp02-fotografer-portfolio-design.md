# PRD & Desain: WP02, Template Portfolio Fotografer (Maskulin) dengan CMS

| | |
|---|---|
| Tanggal | 2026-12-09 |
| Status | **Disetujui owner 2026-12-09** (v2). Jawaban owner soal akun/paket Cloudflare, alamat situs, deploy lewat GitHub, dan parallax di HP sudah dimasukkan (ringkasannya di §14.0). Belum ada kode. |
| Lokasi proyek | `C:\RIO\WEB\WP02` (masih kosong, belum repo git) |
| Basis kode | WP01 (`C:\RIO\WEB\WP01`, commit terakhir `b0a0609`) |
| Pembaca | Owner (keputusan bisnis) dan builder (web developer yang mengerjakan tanpa bisa bertanya ke owner) |

---

## 0. Cara membaca dokumen ini

Setiap keputusan diberi label asal:

- **[OWNER]**: dinyatakan langsung oleh owner. Builder tidak boleh mengubahnya.
- **[USUL-OK]**: usulan Claude dalam percakapan yang tidak ditolak owner. Anggap sebagai keputusan. Detail boleh disesuaikan bila ada alasan teknis kuat, dan alasannya dicatat.
- **[REKOMENDASI]**: ditambahkan saat menulis PRD ini, belum dibahas dengan owner. Builder memakai ini sebagai default; owner boleh membatalkan.
- **[USUL-BARU]**: usulan Claude setelah PRD disetujui, sedang menunggu koreksi owner. Dipakai sebagai default sampai owner mengoreksi.
- **[TERBUKA]**: butuh keputusan owner (lihat §14). Builder memakai "default sementara" yang tercantum dan membuatnya mudah diubah.

Prioritas: **Wajib** (v1 tidak rilis tanpanya), **Sebaiknya** (target v1, boleh ditunda dengan catatan), **Opsional**.

---

## 1. Ringkasan

WP02 adalah template portfolio kedua yang dijual owner: website satu halaman untuk **fotografer pria** dengan tampilan maskulin (charcoal gelap, satu warna aksen tajam, tekstur film grain). Efek geraknya melayani foto: intro preloader, split text reveal, parallax cards dalam horizontal pinned scroll, dan galeri marquee multi-baris dengan lightbox. Fotografer (pembeli) mengelola sendiri semua teks dan foto lewat CMS di `/admin`. Owner men-deploy satu salinan repo per klien ke Cloudflare (satu deployment dan satu bucket R2 per klien) dengan satu perintah skrip. WP02 dibangun dari kode WP01: fondasi CMS, keamanan, dan R2 dipakai ulang, sedangkan isi halaman, model konten, tema, dan pipeline upload diganti.

---

## 2. Latar belakang & alasan

- Owner menjual website portfolio sebagai template. WP01 adalah template #1 (portfolio personal, persona "Nadia Kartika Putri", bidang komunikasi/PR). WP02 adalah template #2 untuk segmen baru: **fotografer pria, tampilan maskulin**. [OWNER]
- Fotografer butuh portfolio yang menonjolkan foto, sering diperbarui (sesi baru tiap minggu), dan umumnya bukan orang teknis. Karena itu CMS self-service adalah inti produk, bukan tambahan. Pembeli memakai dan mengelola situsnya sendiri lewat CMS. [OWNER]
- WP02 dibangun dari kode WP01 karena WP01 sudah punya bagian yang paling mahal dan paling berisiko keamanan: CMS berbasis JSON, auth sesi, validasi, upload ke R2, dan injeksi OG. Menulis ulang berarti membuang kerja yang sudah teruji. [OWNER]
- Model bisnis yang harus didukung desain ini [OWNER]:
  - Owner menyediakan foto demo awal; situs dikirim sudah terisi foto demo, lalu pembeli menggantinya.
  - Owner men-deploy situs untuk setiap pembeli. Pembeli hanya menerima **URL situs, link `/admin`, dan passcode**. Pembeli tidak pernah menyentuh Cloudflare, GitHub, atau kode.
- Empat efek wajib datang dari owner (intro motion graphic, parallax cards, split text reveal, galeri marquee) [OWNER]. Owner meminta saran efek lain yang cocok untuk portfolio maskulin; efek tambahan di dokumen ini adalah jawaban atas permintaan itu [USUL-OK].

---

## 3. Pengguna

### 3.1 Owner (penjual template, operator)
- **Tugas**: menyiapkan foto demo, mendemokan situs (termasuk CMS) ke prospek, men-deploy situs per pembeli, menyerahkan akses, menerapkan perbaikan ke semua klien, membantu bila pembeli lupa passcode.
- **Kemampuan teknis**: nyaman menjalankan perintah di terminal Windows (PowerShell), punya akun Cloudflare (subdomain akun `cvwp.workers.dev`) dan akun GitHub, dan terbiasa deploy lewat push ke GitHub (seperti WP01). Tidak mau mengerjakan langkah manual berulang untuk setiap klien.
- **Kebutuhan kunci**: klien baru kira-kira satu perintah, reset ke demo, update massal, tidak ada rahasia yang bocor ke repo.

### 3.2 Pembeli: fotografer pria
- **Profil**: fotografer wedding/prewedding, potret, street, atau komersial; mengelola bisnisnya sendiri; aktif di Instagram dan WhatsApp; non-teknis.
- **Tugas di CMS**: mengganti foto demo dengan karyanya (file 10–20 MB dari kamera atau laptop, kadang dari HP), menulis bio, mengatur seri karya, mengurutkan galeri, mengisi paket layanan dan kontak, mengatur tampilan link saat dibagikan di WhatsApp.
- **Perangkat**: **HP adalah perangkat utama pembeli** [OWNER: "klien pakai HP"]. Jadi seluruh CMS, termasuk upload banyak foto dari galeri HP, harus nyaman dipakai di HP Android kelas menengah, bukan hanya "bisa". Laptop tetap didukung.
- **Ketakutan utama**: "takut merusak website". CMS harus membuat tampilan rusak mustahil terjadi, bukan sekadar sulit.

### 3.3 Pengunjung situs
Ada dua kelompok, dan keduanya sama penting:
- **HRD / perekrut** [OWNER: "HRD pakai laptop"]: menilai fotografer sebagai kandidat kerja (studio, agensi, media, perusahaan). Membuka situs di **laptop**, biasanya dari link di CV atau lamaran. Karena itu pengalaman desktop penuh (pin horizontal Karya, parallax berbasis mouse, magnetic) adalah etalase utama, bukan sekadar bonus. Kebutuhan: menilai kualitas dan gaya dengan cepat, melihat pengalaman dan klien, lalu menghubungi atau mengunduh CV (lihat §14 Q17).
- **Calon klien jasa foto**: calon pengantin, brand/UMKM, dan individu. Datang dari link bio Instagram atau WhatsApp, mayoritas memakai HP Android kelas menengah dengan koneksi seluler. Kebutuhan: melihat foto dengan cepat dan jelas, menilai gaya, melihat paket, lalu menghubungi lewat WhatsApp dengan satu ketukan.

---

## 4. Tujuan, non-goal, anti-goal

### 4.1 Tujuan
| # | Tujuan | Asal |
|---|---|---|
| G1 | Situs portfolio fotografer yang terasa maskulin dan premium sejak detik pertama, dengan efek wajib: intro motion graphic saat load, parallax cards, split text reveal, galeri marquee. | [OWNER] |
| G2 | Pembeli mengelola semua teks dan foto sendiri lewat CMS tanpa bantuan. | [OWNER] |
| G3 | Situs dikirim berisi foto demo dari owner; pembeli menggantinya. | [OWNER] |
| G4 | Owner men-deploy untuk setiap pembeli; pembeli hanya menerima URL, link `/admin`, dan passcode. | [OWNER] |
| G5 | Satu repo per klien, dengan deployment Cloudflare dan bucket R2 sendiri per klien. | [OWNER] |
| G6 | Efek melayani foto dan tidak pernah menutupinya; semua efek menghormati `prefers-reduced-motion`. | [USUL-OK] |
| G7 | Membuat klien baru cukup dengan kira-kira satu perintah. | [USUL-OK] |
| G8 | Cepat dan mulus di HP Android kelas menengah (angka di §13). | [REKOMENDASI] |
| G9 | **UI/UX jauh melampaui WP01**: tidak terasa generik, dan efeknya benar-benar terasa. Standarnya di §8.5, ukurannya di §13.8. | [OWNER] |

### 4.2 Non-goal (sengaja tidak dikerjakan di v1)
- **Page builder atau layout bebas**: tidak ada drag-drop bagian, urutan bagian tidak bisa diubah, tidak ada blok kustom. [USUL-OK]
- **Color picker bebas dan pemilih font**: diganti 3–5 preset aksen. [USUL-OK]
- **Satu Worker multi-tenant** untuk semua klien (lihat §6). [USUL-OK]
- **Headless CMS pihak ketiga** (Sanity, Decap, dan sejenisnya). [USUL-OK]
- Halaman terpisah per seri/album, blog, toko cetak, kalender booking, pembayaran. [REKOMENDASI]
- Video (showreel di hero, reels). [REKOMENDASI]
- Proteksi foto (blokir klik kanan, watermark otomatis): tidak efektif dan merusak UX. Lihat §14 Q13. [REKOMENDASI]
- Mode terang atau tema kedua. [REKOMENDASI]
- Multi-user atau akun per editor. [REKOMENDASI]

### 4.3 Anti-goal (hasil yang dianggap gagal walaupun fiturnya lengkap)
- **Efek yang membuat foto lambat muncul**, misalnya preloader menahan layar padahal foto sudah siap, atau galeri memuat file 2400 px untuk thumbnail.
- **Efek yang menutupi foto**: teks besar di atas wajah subjek, overlay permanen, grain yang tampak seperti kotoran, kursor kustom yang menghalangi.
- **CMS yang membuat fotografer non-teknis bisa merusak desain**: warna bebas yang tidak kontras, nama panjang yang meluber, bagian kosong yang menyisakan ruang bolong, upload 20 MB yang ditolak tanpa penjelasan.
- **Situs yang patah-patah (janky) di HP Android kelas menengah**: scroll tersendat saat marquee atau pin, jeda saat membuka lightbox.
- Efek "hacker" atau gimmick (scramble pada judul besar, glitch) yang tidak cocok untuk fotografer. [USUL-OK]
- **Tampilan generik dan efek yang nyaris tak terasa**, seperti WP01 menurut owner [OWNER]. Contohnya: setiap bagian memakai pola "judul di tengah + grid kartu", gerak hanya berupa fade-up sekali, parallax tipis yang tidak disadari pengunjung.
- Rahasia (passcode, session secret) yang masuk ke repo, bundle JS, atau JSON publik.

---

## 5. Batasan

| Batasan | Detail | Asal |
|---|---|---|
| Hosting | Cloudflare **Workers + static assets** (bukan Pages) + R2 untuk konten dan foto, semua di **satu akun Cloudflare milik owner**. Tanpa server lain, tanpa database. | [OWNER] Cloudflare; Workers dan satu akun mengikuti jawaban owner soal alamat `*.cvwp.workers.dev` (§14.0) |
| Paket Cloudflare | **Free selama masa merintis**, pindah ke Workers Paid nanti. Desain v1 wajib aman di Free, dan pindah ke Paid tidak boleh butuh perubahan kode (cukup ubah config). Lihat §5.1. | [OWNER] |
| Deploy | **Lewat GitHub**: satu repo GitHub privat per klien; push ke `main` = deploy (Cloudflare Workers Builds), seperti WP01. | [OWNER] |
| Alamat situs | Domain `<namaklien>.my.id` yang dibeli owner, atau subdomain `<slug>.cvwp.workers.dev`. | [OWNER] |
| Isolasi per klien | 1 repo, 1 deployment, 1 bucket R2, secrets sendiri per klien. | [OWNER] |
| Stack | Tetap stack WP01: React 19, Vite 6, TypeScript strict, Tailwind CSS v4, GSAP + ScrollTrigger, Lenis. GSAP dinaikkan ke ≥ 3.13 agar bisa memakai SplitText resmi. | [OWNER] stack dari WP01; [USUL-OK] GSAP |
| Kuota Cloudflare | Bila memakai paket gratis: Workers Free 100.000 request/hari **per akun** (semua klien di akun yang sama berbagi kuota itu), R2 gratis 10 GB-bulan penyimpanan per akun. Request ke static asset yang tidak memanggil Worker tidak dihitung. Aturan desainnya di §5.1. Builder memverifikasi angka terbaru di dokumentasi Cloudflare. | Fakta platform |
| Performa mobile | Target di §13. Perangkat referensi: Android kelas menengah (kelas Samsung Galaxy A15/A25 atau Redmi Note 12/13). | [REKOMENDASI] |
| Bobot gambar | Foto disimpan dalam beberapa varian resolusi (sisi panjang 480/1200/2400 px); halaman memilih varian lewat `srcset`; file mentah kamera tidak pernah masuk R2. | [USUL-OK] kompres ~2400 px WebP; [REKOMENDASI] varian |
| Aksesibilitas | Dasar WCAG 2.2 AA: kontras, keyboard, fokus terlihat, alt text, tombol pause untuk gerak otomatis lebih dari 5 detik, target sentuh ≥ 44 px. | [REKOMENDASI] |
| Reduced motion | Setiap efek punya fallback `prefers-reduced-motion` (matriks §9.12). | [USUL-OK] |
| Lisensi GSAP | Sejak 3.13 semua plugin (SplitText, ScrambleText, dan lainnya) gratis, termasuk untuk penggunaan komersial, di bawah lisensi standar GSAP. Lisensi itu punya klausul tentang produk yang bersaing dengan Webflow (alat pembuat situs visual). WP02 adalah template dengan CMS konten, bukan page builder, dan non-goal "tanpa page builder" ikut menjaga posisi ini. Builder wajib membaca teks lisensi terbaru sebelum mulai. | [REKOMENDASI] |
| Lingkungan owner | Owner memakai Windows. Semua skrip deploy harus jalan di PowerShell (skrip Node, bukan bash). | Fakta lingkungan |

### 5.1 Aman di paket Free [OWNER: Free dulu; rincian di bawah keputusan Claude]
Fakta yang harus dirancang (builder memverifikasi angka terbaru): di Workers Free, **semua klien dalam satu akun berbagi 100.000 request Worker per hari**, dan bila habis, rute yang memanggil Worker (termasuk HTML `/`) gagal untuk **semua** klien sekaligus. Batas CPU sekitar 10 ms per request. R2 gratis 10 GB penyimpanan per akun. Request ke static asset yang tidak memanggil Worker gratis dan tidak dihitung.

Aturan desain:
1. **`run_worker_first` hanya untuk rute yang perlu**: `/`, `/index.html`, `/admin*`, `/api/*`, `/content.json`, `/images/uploads/*`. JS, CSS, font, dan foto demo (`/images/demo/`) disajikan langsung sebagai static asset (gratis).
2. **Foto unggahan bisa disajikan tanpa Worker.** Di konten, `src` tetap berupa path (`/images/uploads/ph-…`). Saat render, frontend menambahkan prefix `IMAGE_BASE_URL` (config per klien, disisipkan Worker ke HTML):
   - Klien dengan domain `<namaklien>.my.id` di Cloudflare: bucket R2 diberi custom domain `img.<namaklien>.my.id` (akses publik read-only), `IMAGE_BASE_URL = https://img.<namaklien>.my.id`, dan objek disimpan dengan key yang sama dengan path, sehingga foto **tidak memakai kuota Worker sama sekali**.
   - Klien `*.cvwp.workers.dev` (tanpa domain): `IMAGE_BASE_URL` kosong, foto lewat Worker `/images/uploads/*` dengan cache immutable (kunjungan ulang tidak meminta lagi). Ini menghitung ke kuota, jadi klien tanpa domain adalah yang paling "mahal".
   - Pindah antar mode = ubah config + deploy ulang, tanpa migrasi konten. CSP `img-src` menyertakan host `IMAGE_BASE_URL`.
   - Jangan memakai URL publik `r2.dev` di produksi (dibatasi kecepatannya oleh Cloudflare).
3. **Tekan jumlah request per kunjungan**: semua foto di bawah lipatan `loading="lazy"`; marquee hanya memuat foto yang mendekati viewport; viewer dan lightbox hanya memuat foto aktif dan tetangganya.
4. **Endpoint admin harus muat di batas CPU Free**: jangan mem-parse 20 file riwayat sekaligus. Saat menyimpan, tulis juga `cms/history/index.json` berisi daftar versi beserta daftar id foto yang dirujuk tiap versi, sehingga "Bersihkan foto tak terpakai" dan daftar riwayat cukup membaca satu file kecil. Riwayat dibatasi 10 versi selama Free (konstanta; naik ke 20 di Paid).
5. **Pemantauan**: skrip `clients:usage` (atau catatan di README) menunjukkan cara melihat total request harian akun. Aturan praktis untuk owner: **pindah ke Paid bila request harian rata-rata di atas 50.000** (setengah kuota), atau sebelum promosi besar klien.

---

## 6. Pendekatan

### A. Dari WP01, deploy terpisah per klien, 1 repo per klien: **DIPILIH** [OWNER]
Repo template WP02 disalin untuk setiap klien; masing-masing punya deployment Cloudflare, bucket R2, dan secrets sendiri.
- (+) Memakai ulang CMS dan keamanan WP01 yang sudah berjalan, jalur tercepat menuju produk.
- (+) Isolasi total: bug, kebocoran, atau habisnya kuota satu klien tidak mengenai klien lain. Menghapus klien cukup dengan menghapus satu deployment dan satu bucket.
- (+) Kustomisasi per klien tetap mungkin bila kelak dijual (dengan risiko drift di bawah).
- (−) Perbaikan harus diterapkan ulang ke setiap repo klien. Mitigasinya: remote `upstream`, skrip update massal (§12.5), dan aturan "repo klien tidak berisi perubahan kode".
- (−) Waktu operasional bertambah seiring jumlah klien, tetapi kecil berkat skrip.

### B. Satu Worker multi-tenant untuk semua klien: **DITOLAK** [USUL-OK]
Satu kode, routing per hostname, konten per tenant.
- Kerja awal jauh lebih besar: resolusi tenant, admin per tenant, isolasi data, pemetaan domain.
- Satu bug atau kebocoran mengenai semua klien sekaligus.
- Baru sepadan pada skala puluhan klien. Bisa ditinjau ulang nanti; pendekatan A tidak menutup jalan ke B karena model kontennya sama.

### C. Headless CMS pihak ketiga (Sanity, Decap, Contentful, dan sejenisnya): **DITOLAK** [USUL-OK]
- Butuh akun tambahan per pembeli (atau per owner), biaya bulanan atau kuota, dan UI CMS berbahasa Inggris yang tidak bisa dikontrol.
- Membuang CMS WP01 yang sudah ada.
- Decap memakai auth berbasis Git, jadi pembeli harus punya akun GitHub. Ini bertentangan dengan "pembeli hanya menerima URL + passcode".

### Mengapa A
A paling cepat menjadi produk yang bisa dijual, risiko keamanannya paling rendah (kode CMS sudah teruji di WP01), isolasi kliennya sederhana, dan cocok dengan cara owner bekerja (deploy dan serah terima per pembeli). Kelemahannya, yaitu update per repo, bisa diotomasi.

---

## 7. Fondasi dari WP01: dipakai ulang, diubah, dihapus, baru

Bagian ini berdasarkan pembacaan `README.md`, `package.json`, `wrangler.toml`, `src/`, `functions/`, `worker/`, `public/content.json`, dan `vite.config.ts` milik WP01.

### 7.1 Dipakai ulang (dengan penyesuaian kecil)
| Bagian WP01 | File | Catatan untuk WP02 |
|---|---|---|
| Stack & konfigurasi build | `package.json`, `tsconfig*.json`, `vite.config.ts` (bagian react/tailwind) | Naikkan `gsap` (sekarang `^3.12.7`) ke ≥ 3.13. |
| Lenis, sinkronisasi ScrollTrigger, penanganan reduced motion | `src/hooks/useSmoothScroll.ts` | Dipakai apa adanya; tambahkan akses `stop()`/`start()` untuk preloader dan modal. |
| Pola `gsap.matchMedia()` dengan kondisi reduced-motion dan breakpoint, `gsap.context()` + revert | `HeroSection.tsx`, `PersonalSection.tsx`, `ExperienceSection.tsx` | Jadi pola wajib untuk semua efek. |
| Parallax foto dalam bingkai (`yPercent` + `scrub`) | `PersonalSection.tsx` (`.personal-photo-parallax`) | Dipakai untuk potret Tentang. |
| Marquee rAF, pause/play, salinan non-interaktif (`isInteractiveCopy`), lightbox dengan keyboard dan swipe | `src/components/GallerySection.tsx` | Diadaptasi ke 2–3 baris berlawanan arah, tinggi baris tetap, lebar sesuai rasio foto. |
| Focus trap modal, Esc, tombol panah, kunci scroll latar | `src/hooks/useModalDialog.ts` | Untuk lightbox, viewer seri, menu mobile. |
| Drag-to-pan framing di CMS (`focusX`/`focusY`) | `src/components/GalleryFocusPicker.tsx` | Digeneralisasi: titik fokus untuk semua foto, dengan preview potongan desktop dan mobile. |
| Error boundary | `src/components/ErrorBoundary.tsx` | Apa adanya. |
| Provider CMS (load, auth, save, upload, dirty state) | `src/context/CmsContext.tsx` | Struktur dipertahankan. Upload diganti (§10.4). Mode draft `localStorage` hanya dipakai untuk mode demo (§14 Q12). |
| Shell admin: lazy-load, layar unlock, tab, dirty/discard, `beforeunload`, export/import JSON, restore defaults | `src/components/CmsAdmin.tsx`, `src/App.tsx` | Shell dipakai, isi tab ditulis ulang. File 4.130 baris ini dipecah menjadi satu komponen per layar. |
| Keamanan server: sesi HMAC `HttpOnly; SameSite=Strict`, cek same-origin, body dibatasi, wajib JSON content-type, perbandingan passcode constant-time, rate limit login gagal, cek magic byte, CSP dan security headers, penolakan kunci `__proto__` | `functions/_shared/cms.ts` | Dipakai; validasi diperluas ke skema baru. |
| Penyimpanan R2: `cms/content.json`, `uploads/*`, fallback ke seed `public/content.json` bila R2 kosong | `functions/api/cms/*.ts`, `worker/index.ts` | Dipakai; endpoint ditambah (§11). |
| Penyajian foto R2 via `/images/uploads/<file>` dengan cache immutable dan ETag | `functions/images/uploads/[file].ts`, `worker/index.ts` | Dipakai; regex nama file disesuaikan dengan pola varian. |
| Injeksi meta OG/Twitter via HTMLRewriter dan SPA fallback untuk `/admin` | `functions/_middleware.ts`, `worker/index.ts` (`rewriteHtmlMeta`) | Dipakai dan diperluas: preload foto hero, JSON-LD, `lang`, konten inline. |
| Sanitizer URL/email/WhatsApp | `src/utils/url.ts` | Apa adanya. |
| Util warna (`contrastRatio`, `mixHex`, `pickContrastColor`) | `src/utils/theme.ts` | Dipakai di unit test kontras preset aksen. |
| Normalisasi konten terhadap default | `src/utils/contentValidation.ts` | Polanya dipakai; ditambah `schemaVersion` dan migrasi. |
| Skip link, target sentuh 44 px, scroll-spy navbar | `App.tsx`, komponen | Dipertahankan. |
| Compose pesan WhatsApp/mailto dari form | `src/components/ContactSection.tsx` | Dipakai bila form cepat diaktifkan (§14 Q9). |

### 7.2 Diubah
| Area | WP01 sekarang | WP02 |
|---|---|---|
| Runtime Cloudflare | Ada dua jalur paralel: Pages Functions (`functions/`, dijelaskan di README) dan Worker + static assets (`worker/index.ts`; `wrangler.toml` berisi `main = "worker/index.ts"`). Logikanya terduplikasi. | **Worker + static assets** (diputuskan, §14.0). Hapus `functions/` (Pages Functions) seluruhnya; logikanya sudah ada di `worker/index.ts`. |
| `run_worker_first = true` | Setiap request (JS, CSS, gambar demo) memanggil Worker dan dihitung ke kuota request. | Batasi Worker hanya ke rute yang membutuhkannya (daftar di §5.1). Wrangler versi baru mendukung array pola rute untuk `run_worker_first` (builder memverifikasi). Foto unggahan bisa dilayani langsung dari R2 lewat custom domain (§5.1). |
| Validasi skema | Tiga salinan: klien (`contentValidation.ts`), server (`functions/_shared/cms.ts`), dan dev plugin (`vite.config.ts`, sekitar 900 baris). | Satu modul skema bersama (misalnya `shared/schema.ts`) yang dipakai klien dan Worker. Dev lokal memakai `wrangler dev` atau `@cloudflare/vite-plugin` dengan R2 lokal, bukan dev plugin buatan sendiri. [REKOMENDASI] |
| Passcode | `meta.cmsPasscode` ada di skema, di seed publik `public/content.json`, dan di bundle (`src/data/defaultContent.ts`), dengan fallback `passcode lama WP01` di `CmsAdmin.tsx` dan `vite.config.ts`. Middleware Pages tidak menghapus field itu dari `/content.json` statis (jalur Worker menghapusnya). | Hapus field dari skema. Passcode hanya berasal dari secret `CMS_PASSCODE` (dan `.dev.vars` untuk lokal). Tidak ada passcode default di kode. |
| Tema | Theme editor bebas: 8 warna hex, font display/body, radius, override warna per bagian (`ThemeEditorPanel.tsx`, 1.316 baris), preset tema penuh. | Palet charcoal tetap, 3–5 preset aksen, font tetap, toggle grain dan intro. [USUL-OK] |
| Font | Google Fonts lewat CDN, bisa diganti dari CMS. | Self-host woff2 (subset latin) dengan preload font display. CSP tidak perlu domain Google lagi. [REKOMENDASI] |
| Upload | Base64 di dalam JSON, maksimal 6 MB setelah decode, ditolak di klien bila lebih dari 6 MB, satu ukuran, tanpa data dimensi. | Kompres di browser menjadi 3 varian WebP (fallback JPEG), dikirim sebagai multipart biner; dimensi dan warna dominan disimpan. File kamera 10–20 MB diterima. |
| Gambar di halaman | `width`/`height` di-hardcode (misalnya 1376×768 untuk semua foto galeri), tanpa `srcset`. | Dimensi asli dari konten, `srcset` + `sizes`, `loading="lazy"` di bawah lipatan. |
| Pemuatan konten | SPA menampilkan loader, fetch `/api/cms/content`, baru render. | Worker menyisipkan JSON konten ke HTML dan `<link rel="preload">` untuk foto hero; fetch hanya dipakai sebagai fallback. [REKOMENDASI] |
| Atribut bahasa | `<html lang="en">` statis di `index.html`. | `lang` diambil dari `meta.lang` dan disisipkan Worker. |
| Bahasa UI admin | Inggris. | Bahasa Indonesia. [REKOMENDASI] |
| Restore defaults | Klien mengirim `DEFAULT_PORTFOLIO_CONTENT` dari bundle. | Endpoint server `reset` yang membackup konten aktif lalu memulihkan seed demo (§10.7). |

### 7.3 Dihapus dari WP01
Education, Experience (kategori, progresi karier), logo software dan rating, bahasa, work style, hero highlight cards beserta icon picker (48 ikon), CV modal dan tombol CV, `LogoDisplayControls`, `ThemeEditorPanel`, persona Nadia beserta fotonya. `Icons.tsx` dipangkas sampai hanya ikon UI yang dipakai.

### 7.4 Baru
Preloader dengan split-open reveal; SplitText pada heading; Karya dengan horizontal pinned scroll dan parallax cards (`containerAnimation`); marquee multi-baris berlawanan arah; curtain reveal; magnetic button; stat counter; film grain; bagian Layanan; viewer seri; library foto dengan tag seri, upload massal, dan urutan drag-drop; preset aksen; toggle bagian dan intro; reset ke demo dari server; riwayat simpan; pengingat foto demo; panduan di dalam CMS; JSON-LD; skrip deploy dan update per klien.

---

## 8. Arah visual

Konsepnya [USUL-OK] (charcoal gelap, satu aksen tajam, film grain); nilai konkretnya [REKOMENDASI]. Keputusan akhir hasil `/ui-ux-pro-max` dan filter antislop (disetujui owner 2026-12-09) dirangkum beserta alasannya di **`DESIGN.md`** di root repo. Bila bagian ini dan `DESIGN.md` berbeda, `DESIGN.md` yang berlaku.

### 8.1 Palet
Warna dasar tetap (tidak bisa diubah dari CMS):

| Token | Nilai | Pemakaian |
|---|---|---|
| `--bg` | `#0E0E0E` | latar utama |
| `--bg-2` | `#151515` | latar bagian yang berselang-seling |
| `--surface` | `#1C1C1C` | kartu, panel |
| `--line` | `#2A2A2A` | garis, border |
| `--text` | `#ECE8E1` | teks utama (putih hangat, bukan `#FFF`) |
| `--muted` | `#9B968E` | teks sekunder |
| `--accent` | dari preset | hanya dua momen: tombol utama (WhatsApp/Hubungi) dan penanda progres (garis preloader, progres trek Karya, odometer). Bukan untuk angka stat, hover, border, link, atau ring fokus [USUL-OK, antislop] |
| `--on-accent` | `#0E0E0E` | teks di atas tombol aksen |

Preset aksen (nama diambil dari kosakata fotografi):

| Id | Nama | Hex awal |
|---|---|---|
| `tungsten` (default) | Tungsten | `#E8A33D` |
| `safelight` | Safelight | `#FF5A3C` |
| `olive` | Olive Drab | `#A3B15A` |
| `steel` | Steel | `#7FA7C9` |
| `bone` | Bone (nuansa monokrom) | `#D9CBB0` |

Aturan: setiap preset wajib punya kontras ≥ 4,5:1 terhadap `--bg` dan `--bg-2` (karena aksen juga dipakai untuk teks kecil). Ini diverifikasi unit test memakai `contrastRatio()` dari WP01. Contoh: merah gelap `#E0482F` nyaris gagal (4,7:1 di `--bg` tetapi 4,47:1 di `--bg-2`), karena itu Safelight memakai `#FF5A3C`; merah tua `#C0392B` (≈ 3,4–3,6:1) dipakai sebagai penjaga di unit test. Builder boleh mengganti hex selama lolos test.

### 8.2 Tipografi [USUL-OK]
- **Display**: **Archivo** variable dengan sumbu `wdth` sempit dan `wght` 800–900 untuk nama di hero, judul bagian, dan angka counter. Huruf kapital, tracking sedikit rapat.
- **Body**: **Archivo** `wdth` normal, 400/500. Satu keluarga dengan display, sehingga lebih menyatu dan lebih ringan.
- **Label kecil**: **JetBrains Mono** untuk nomor bagian, nomor frame, label gaya EXIF ("35MM · F/1.8"), dan progres. Tidak pernah untuk judul. Hanya di label kecil inilah scramble text dipakai.
- Cadangan bila total woff2 melewati batas: Barlow Condensed + Barlow. Inter dan Space Grotesk tidak dipakai (paling "template").
- Maksimal 3 keluarga font, total woff2 ≤ 120 KB, semuanya berlisensi OFL (aman di-self-host). Pakai fallback metric (`size-adjust`) agar tidak ada CLS saat font termuat.
- Skala judul fluid (`clamp()`). Nama di hero otomatis menyesuaikan lebar (§9.3).

### 8.3 Tekstur & detail
- Overlay film grain halus dan **statis** (§9.11).
- Motif "lembar kontak film": nomor frame mono, garis tipis, tanda crop di sudut foto. Dipakai secukupnya.
- Sudut tajam (radius 0–2 px). Tidak ada gradasi warna-warni, glassmorphism, atau shadow lembut ala SaaS.

### 8.4 Prinsip gerak [USUL-OK]
1. **Foto selalu menang.** Tidak ada efek yang menutupi foto lebih lama dari durasi revealnya. Teks tidak pernah diletakkan permanen di atas foto tanpa scrim.
2. **Sekali saja.** Reveal saat elemen masuk viewport berjalan satu kali (`once: true`), tidak berulang saat scroll naik-turun.
3. **Hanya transform dan opacity** untuk animasi yang berulang atau scrub. Hindari animasi `filter`, `box-shadow`, `width`/`height`.
4. **Easing berat dan tegas** (`power4.out`, `expo.inOut`), durasi 0,6–1,2 detik. Tidak ada bounce atau elastic, kecuali pantulan balik magnetic button.
5. **Satu `gsap.matchMedia()` per komponen** dengan tiga konteks: desktop penuh, mobile ringan, reduced motion (statis).
6. **Selalu dibersihkan.** Semua ScrollTrigger di-revert saat unmount. `ScrollTrigger.refresh()` dipanggil setelah font dan gambar di atas lipatan siap.

### 8.5 Standar "tidak generik" dan "efek terasa" [OWNER: target; rincian usulan Claude]
Owner menilai WP01 **tampil generik dan efeknya kurang terasa**, dan menuntut WP02 jauh melampauinya.

**Diagnosis WP01 dari kodenya** (sebagai pembanding):
- Gerak utama hanya fade-up sekali (`y: 28`, `opacity 0 → 1`).
- Parallax foto hanya `yPercent` 6–7%.
- Tilt kartu kecil.
- Ritme bagian seragam.

Pengunjung praktis tidak menyadari semua efek ini.

**Aturan desain WP02** (wajib, diperiksa di §13.8):
1. **Setiap bagian punya komposisi sendiri.** Tidak ada dua bagian berurutan dengan pola yang sama. Pola "judul di tengah + grid kartu seragam" tidak dipakai di bagian mana pun (Layanan memakai daftar harga editorial, §9.7).
2. **Tipografi sebagai elemen visual.** Nama di hero memenuhi ≥ 85% lebar viewport di desktop. Judul bagian di desktop memakai font display ≥ 8vw (dibatasi `clamp`).
3. **Gerak kontinu, bukan hanya muncul sekali.** Di desktop, setiap bagian punya minimal satu gerak yang terikat scroll (scrub). Fade-up hanya pelengkap.
4. **Amplitudo minimal 2× WP01.** Parallax hero ≥ 12%, parallax potret ≥ ±12%, dan parallax cards ≥ ±8%. Mobile memakai sekitar setengahnya.
5. **Transisi antarbagian terasa.** Bagian berikutnya menutup bagian sebelumnya (stacking), bukan sekadar lanjut ke bawah. Lihat efek A.
6. **Lolos audit anti-slop** (`/antislop-ui`) sebelum serah terima: tidak ada gradasi ungu-biru, glassmorphism, shadow lembut ala SaaS, atau ikon dekoratif tanpa fungsi.

**Efek khas tambahan** [OWNER: A–E disetujui 2026-12-09; detail teknis di Plan 3]:
- **A. Hero "tertutup tirai"**: saat scroll, hero tertahan (pin), foto mengecil `1 → 0.88` dengan sudut membulat sedikit dan menggelap, huruf nama merenggang ke samping, lalu bagian Tentang naik menutupinya. Mobile: tanpa pin, hanya foto mengecil dan menggelap.
- **B. Galeri bereaksi pada kecepatan scroll**: baris marquee miring (`skewX` sampai ±6°, mobile ±3°) dan melaju sesaat mengikuti kecepatan scroll, lalu kembali normal.
- **C. Kartu Karya hidup saat disentuh pointer**: tilt 3D halus, zoom foto, dan label kursor "LIHAT" (desktop).
- **D. Nomor bagian bergulir**: penanda "01 / 06" bergulir seperti odometer saat bagian baru masuk.
- **E. Judul Kontak terisi saat scroll**: judul raksasa berubah dari outline menjadi penuh berwarna mengikuti scroll.
- **F. Kartu Karya membesar menjadi viewer seri** [OWNER: disetujui 2026-12-09]: saat kartu diklik, fotonya bertransisi mulus (GSAP Flip, shared element) menjadi foto pertama di viewer seri, bukan popup yang muncul tiba-tiba. Saat viewer ditutup, foto kembali ke kartunya. Reduced motion: viewer langsung tampil tanpa transisi.
- Semua efek tetap tunduk pada §8.4 (foto selalu menang, hanya transform/opacity untuk gerak berulang, fallback reduced motion).

**Gerbang prototipe** [USUL-OK]: Plan 2 dimulai dengan prototipe "rasa" sekali buang berisi Preloader, Hero (efek A), Karya, dan Galeri (efek B) dengan foto demo. Owner mencobanya di laptop dan HP. Sisa halaman baru dibangun setelah owner menyatakan "ini sudah terasa". Matriks §9.12 diperbarui sesuai hasil prototipe.

---

## 9. Spesifikasi halaman per bagian

Urutan tetap [USUL-OK]: **Preloader → HERO → TENTANG → KARYA → GALERI → LAYANAN → KONTAK → footer.**
Id anchor (netral bahasa): `#home`, `#about`, `#work`, `#gallery`, `#services`, `#contact`.
Breakpoint: mobile < 768 px, tablet 768–1023 px, desktop ≥ 1024 px. "Desktop penuh" berarti ≥ 1024 px dan `(hover: hover) and (pointer: fine)`, dipakai untuk efek berbasis pointer.

### 9.1 Global: navbar, scroll, kursor [REKOMENDASI]
- **Navbar**: kiri nama fotografer (teks); kanan menu Karya, Galeri, Tentang, Layanan, Kontak (hanya bagian yang tampil) dan tombol "Hubungi" (aksen, membuka WhatsApp).
  - Transparan di atas hero. Setelah hero terlewati, latarnya `--bg` dengan opacity 92%, tanpa `backdrop-filter` blur di perangkat apa pun (lebih ringan dan sesuai DESIGN.md §4).
  - Tersembunyi saat scroll ke bawah, muncul saat scroll ke atas (`translateY`), dan selalu muncul bila mendapat fokus keyboard.
  - Mobile: tombol menu membuka overlay layar penuh berisi link besar (font display) yang muncul bergiliran (stagger). Focus trap memakai `useModalDialog`, Esc menutup, Lenis berhenti.
  - Scroll-spy untuk menu aktif memakai ulang logika di `App.tsx` WP01.
- **Lenis**: pakai `useSmoothScroll`. Berhenti selama preloader dan saat modal terbuka. Di perangkat sentuh, scroll tetap native.
- **Kursor**: kursor native selalu tampil. Opsional: titik pengikut kecil dengan label kontekstual ("Lihat", "Geser") di atas kartu Karya dan foto galeri, hanya di desktop penuh. [Opsional]

### 9.2 Preloader (intro): Wajib
Efek intro diminta owner [OWNER]; bentuknya (counter lalu layar terbelah) usulan [USUL-OK].

- **Tujuan**: kesan pertama yang sinematik, sekaligus menutupi waktu muat font dan foto hero.
- **Tampilan**: layar `--bg` penuh; angka sangat besar `000 → 100` (font display, tabular) di kiri bawah; label mono kecil di kiri atas "NAMA FOTOGRAFER: PORTFOLIO" (scramble sekali); garis progres tipis berwarna aksen di bawah.
- **Perilaku**:
  1. Hanya tampil di rute publik `/`, tidak di `/admin`.
  2. Hero sudah dirender di bawah preloader sejak awal (bukan `display:none` atau `opacity:0`), agar foto hero diunduh dan di-paint lebih awal. Builder memverifikasi di Performance panel bahwa elemen LCP adalah foto hero dan waktunya tidak bergeser karena durasi intro. Bila ternyata bergeser, perpendek batas maksimum intro sampai target LCP di §13 tercapai.
  3. Counter mengikuti sinyal nyata: konten siap (langsung, bila konten inline), `document.fonts.ready`, dan `img.decode()` foto hero. Counter bergerak halus menuju target progres (tidak meloncat). Durasi minimum 1,0 detik, maksimum 2,5 detik. Pada batas maksimum, intro tetap selesai walaupun foto belum siap.
  4. Keluar: di angka 100 jeda 150 ms, angka naik keluar (mask), lalu layar terbelah: dua panel (atas dan bawah) bergeser keluar `yPercent ±100`, 0,9–1,1 detik, `expo.inOut`. Bersamaan, foto hero `scale 1.15 → 1` (1,4 detik), lalu nama hero muncul dengan split text (karakter, mask, stagger 0,03–0,05), kemudian eyebrow, tagline, CTA, dan navbar fade-up.
  5. Scroll dikunci selama preloader (Lenis `stop()`) dan dibuka setelah panel keluar.
  6. Kunjungan ulang dalam sesi yang sama (`sessionStorage`): tanpa counter, hanya split-open singkat ≤ 0,6 detik.
  7. CMS: `intro.enabled` (default aktif). Bila dimatikan, hero langsung tampil dengan reveal nama saja. [REKOMENDASI]
- **Mobile**: sama, angka lebih kecil, panel atas dan bawah, total maksimal 2,0 detik.
- **Reduced motion**: tanpa counter dan tanpa split. Preloader tidak ditampilkan, atau hanya fade 200–300 ms. Hero tampil dalam keadaan akhir.
- **Aksesibilitas**: kontainer preloader `aria-hidden="true"` dengan satu elemen `role="status"` tersembunyi berisi "Memuat…". Preloader dihapus dari DOM setelah selesai. Skip link tetap menjadi elemen fokus pertama.

### 9.3 HERO: Wajib
- **Konten**: foto (rujukan ke library + titik fokus), eyebrow (contoh: "Fotografer wedding & potret, Bandung"; tampil sebagai teks mono biasa, bukan pill/badge), nama 1–2 baris, tagline ≤ 140 karakter, CTA utama (label + target: `work`, `contact`, atau `whatsapp`), CTA sekunder opsional, label mono kecil di pojok (contoh: "EST. 2016") opsional.
- **Layout**: layar penuh (`100svh`), foto `object-fit: cover` dengan `object-position` dari `focusX`/`focusY`. Scrim gradasi di 45% bagian bawah (dari transparan sampai hitam 70%) agar teks selalu terbaca di foto apa pun. Teks di kiri bawah.
- **Nama auto-fit**: ukuran font menyesuaikan agar baris terpanjang muat di lebar kontainer (container query units, atau diukur sekali setelah font siap), dengan batas minimum dan maksimum. Test: "MUHAMMAD RIZKY RAMADHAN" muat di lebar 360 px tanpa meluber.
- **Efek**:
  - Split text pada nama [OWNER] (lihat preloader; bila intro dimatikan, berjalan saat load).
  - Saat scroll: foto parallax `yPercent 0 → 12` dan `scale 1 → 1.05` (scrub); blok teks naik sedikit lebih cepat dan memudar ke 0 di akhir hero. Hanya di desktop penuh. Di mobile hanya foto `yPercent 0 → 8`.
  - Indikator "SCROLL" mono kecil dengan garis yang bergerak pelan (CSS). Berhenti dan memudar setelah scroll pertama, dan statis saat reduced motion.
- **Gambar**: `<img>` (bukan CSS background) dengan `srcset` varian md/lg, `sizes="100vw"`, `fetchpriority="high"`, tanpa lazy. Worker menyisipkan `<link rel="preload" as="image" imagesrcset="…" imagesizes="100vw">` sesuai konten terkini.
- **Reduced motion**: statis, tanpa parallax.

### 9.4 TENTANG: Wajib (bisa disembunyikan)
- **Konten**: label bagian, judul (≤ 70 karakter), 1–3 paragraf bio (masing-masing ≤ 600 karakter), potret (rasio tampil 4:5), stat 0–4 item (nilai angka, sufiks seperti "+" atau " th", label ≤ 24 karakter).
- **Layout**: desktop 2 kolom (potret 5/12 di kiri, teks 7/12). Stat dalam satu baris di bawah teks, angka besar dengan font display berwarna `--text` (bukan aksen). Mobile: potret lebih dulu, lalu teks, lalu stat dalam grid 2×2.
- **Efek**:
  - Curtain reveal pada potret (§9.10) saat bingkai mencapai 80% viewport, sekali; gambar di dalamnya `scale 1.2 → 1`. [USUL-OK]
  - Parallax di dalam bingkai: tinggi gambar 115% dari bingkai, `yPercent -7 → 7` (scrub) selama bagian melintas. Pola ini sama dengan `.personal-photo-parallax` di WP01. Mobile: ±4 atau dimatikan. [USUL-OK]
  - Judul memakai split text per baris (§9.9).
  - Stat counter [USUL-OK]: dari 0 ke nilai akhir saat baris stat 70% terlihat, sekali, 1,6 detik, `power2.out`, `font-variant-numeric: tabular-nums`, pemisah ribuan sesuai `meta.lang`. Nilai akhir sudah ada di DOM sejak awal dengan `aria-label` berisi nilai akhir; animasi hanya mengganti teks yang tampil.
- **Reduced motion**: semua statis, angka langsung menampilkan nilai akhir.
- **Auto-hide**: bila stat 0 item, baris stat tidak dirender.

### 9.5 KARYA: Wajib (bisa disembunyikan)
Parallax cards diminta owner [OWNER]; susunan per seri dengan horizontal pinned scroll ala lembar kontak film adalah usulan [USUL-OK].

- **Konten**: label, judul, intro (≤ 240 karakter), daftar seri (1–8). Tiap seri berisi judul (≤ 28), deskripsi (≤ 160), label mono opsional (contoh: "2019–2026" atau "Jakarta"), dan cover (dipilih dari foto seri; default foto pertama seri). Jumlah foto per seri dihitung otomatis dari library.
- **Desktop penuh, ≥ 3 seri, tanpa reduced motion**:
  - Bagian di-pin. Trek horizontal berisi kartu bergeser ke kiri saat pengguna scroll vertikal (`scrub: 1`, `end` = lebar trek dikurangi lebar viewport, `invalidateOnRefresh`), seperti menggeser lembar kontak film.
  - Kartu rasio 4:5 atau 3:4, tinggi sekitar 70vh, dengan nomor frame mono ("01", "02"…) dan garis tepi tipis. Detail lubang sprocket halus di tepi atas dan bawah trek (dekoratif, `aria-hidden`).
  - **Parallax cards**: gambar di dalam setiap kartu selebar 120% dan bergeser `xPercent -8 → 8` mengikuti posisi kartu di trek (ScrollTrigger dengan `containerAnimation` yang menunjuk ke tween trek).
  - Judul kartu memakai split text saat kartu masuk viewport secara horizontal (juga lewat `containerAnimation`).
  - Indikator progres: garis aksen dan teks "02 / 05".
  - Hover: gambar `scale 1.03` dan efek C (tilt 3D halus, label kursor "LIHAT"). Judul tidak berubah warna.
  - **CTA kecil di ujung trek** menuju `#gallery`, sebagai penutup perjalanan horizontal [USUL-OK].
  - Klik, Enter, atau Space pada kartu membuka viewer seri (di bawah).
  - **Keyboard**: saat Tab memfokuskan kartu yang berada di luar layar, halaman digulir (lewat Lenis) ke posisi trek yang memperlihatkan kartu itu, dihitung dari offset kartu di trek. Fokus tidak boleh berada di luar layar.
  - Bila jumlah kartu membuat panjang trek kurang dari 1,5× lebar viewport, bagian tidak di-pin dan tampil sebagai grid.
- **Tablet, mobile, atau perangkat sentuh**: tanpa pin. Carousel horizontal native dengan `scroll-snap-type: x mandatory`, kartu 80vw, teks mono "Geser →". Kartu fade-up saat masuk.
  - **Parallax versi ringan** [OWNER: "di HP pakai versi ringan"]: gambar di dalam setiap kartu sedikit lebih besar dari bingkainya (110%) dan bergeser `xPercent -5 → 5` mengikuti posisi kartu saat carousel digeser (dibaca dari `scrollLeft` carousel, satu listener `scroll` pasif + rAF, hanya `transform`). Ditambah geser vertikal halus `yPercent -4 → 4` saat bagian Karya melintas di layar (scroll halaman). Aktif hanya saat bagian terlihat (IntersectionObserver). Bila trace di perangkat referensi menunjukkan frame di bawah 50 fps, matikan komponen vertikalnya dulu.
- **Reduced motion**: grid vertikal (2 kolom di desktop, 1 kolom di mobile), tanpa pin dan tanpa parallax.
- **Catatan teknis**: pin bekerja bersama Lenis (sudah tersinkron di `useSmoothScroll`). Ukuran kartu ditetapkan dari `w`/`h` di konten agar layout tidak bergantung pada selesainya load gambar. Gunakan `ScrollTrigger.config({ ignoreMobileResize: true })`.
- **Viewer seri** [REKOMENDASI; transisi masuk = efek F]: overlay layar penuh (memakai `useModalDialog`). Foto seri tampil satu per satu dengan `object-fit: contain` (varian lg lewat `srcset`), plus judul seri, keterangan foto, dan penghitung "07 / 24". Navigasi panah kiri/kanan, swipe, Esc untuk menutup, foto tetangga di-preload. Fokus kembali ke kartu saat viewer ditutup. Lenis berhenti selama viewer terbuka. Opsional: hash `#work/<slug>` agar viewer bisa dibagikan.

### 9.6 GALERI: Wajib (bisa disembunyikan)
Galeri marquee diminta owner [OWNER]; 2–3 baris berlawanan arah dengan lightbox adalah usulan [USUL-OK].

- **Konten**: label, judul, intro; jumlah baris 2 atau 3 (default 3); kecepatan `slow` atau `medium` (default `slow`, sekitar 30–40 px/detik; WP01 memakai 38 px/detik). Foto yang tampil adalah semua foto library dengan `inMarquee: true` (maksimal 36), sesuai urutan library, dibagi ke baris secara round-robin.
- **Layout**: full-bleed. Tinggi baris tetap (desktop `clamp(180px, 28vh, 320px)`, mobile `clamp(120px, 20vh, 170px)`); lebar foto = tinggi × rasio aslinya, sehingga foto landscape dan portrait bercampur seperti contact print. Jarak antarfoto 12–16 px.
- **Efek**:
  - Baris bergerak berlawanan arah (baris 1 ke kiri, baris 2 ke kanan, baris 3 ke kiri) dan berulang mulus (isi setiap baris diduplikasi sampai minimal 2× lebar viewport).
  - Satu transform per baris (bukan per foto), digerakkan `gsap.ticker` atau rAF. Baris berhenti di-update saat bagian berada di luar viewport (IntersectionObserver).
  - Hover pada baris (desktop): melambat sampai berhenti dalam 0,4 detik, lalu jalan lagi saat pointer keluar. Bila fokus keyboard ada di dalam baris, baris berhenti.
  - Opsional: kecepatan scroll halaman memberi dorongan sementara pada marquee (desktop). [REKOMENDASI, Opsional]
  - Tombol Pause/Play global yang terlihat (WCAG 2.2.2), mengikuti pola WP01.
  - Klik atau Enter pada foto membuka lightbox berisi semua foto marquee (urutan library), lengkap dengan keterangan dan nama seri.
- **Aksesibilitas**: hanya satu salinan setiap foto yang bisa difokus dan dibacakan; salinan duplikat diberi `aria-hidden` dan `tabindex="-1"` (logika `isInteractiveCopy` WP01).
- **Gambar**: varian sm/md lewat `srcset` dengan `sizes` dihitung dari tinggi baris × rasio, `loading="lazy"`, `decoding="async"`, dan warna dominan sebagai latar selama memuat.
- **Mobile**: maksimal 2 baris walaupun disetel 3, kecepatan 0,7×, ketuk untuk membuka lightbox. Marquee tidak bisa di-drag agar tidak bentrok dengan gestur scroll vertikal. [REKOMENDASI]
- **Reduced motion**: tidak bergerak otomatis. Setiap baris menjadi strip yang bisa di-scroll manual secara horizontal (scroll-snap). Tombol Pause disembunyikan.
- **Batas minimum**: kurang dari 6 foto marquee, tampil 1 baris saja; 0 foto, bagian disembunyikan dan CMS menampilkan peringatan.
- **Lightbox**: memakai ulang lightbox WP01 (focus trap, Esc, panah, swipe, tampilan utuh tanpa crop). Memuat varian lg (`sizes="100vw"`), preload foto tetangga, penghitung "07 / 24", kunci scroll termasuk Lenis.

### 9.7 LAYANAN: Sebaiknya (bisa disembunyikan) [USUL-OK]
- **Konten**: `visible`, label, judul, intro, paket 1–4. Tiap paket berisi nama (≤ 28), harga (teks bebas ≤ 32, contoh "Mulai Rp4.500.000" atau "Hubungi"), deskripsi (≤ 140), daftar isi paket (≤ 8 baris, masing-masing ≤ 60 karakter), `highlighted` (maksimal satu paket, dengan label yang bisa diubah), dan label CTA. **Di demo tidak ada paket yang disorot** [USUL-OK, antislop]. Ada juga catatan di bawah (contoh: "Belum termasuk transport luar kota").
- **CTA**: membuka WhatsApp dengan pesan terisi ("Halo {nama}, saya tertarik dengan paket {paket}.") bila nomor WA ada; bila tidak ada, mailto; bila keduanya kosong, scroll ke `#contact`.
- **Layout** [USUL-OK, antislop]: **daftar harga editorial**, bukan kartu. Setiap paket satu baris lebar seperti daftar harga studio foto: nama paket dan harga sejajar di atas, deskripsi dan isi paket di bawahnya, baris dipisah garis tipis `--line`. Kolom sempit rata kiri. Paket `highlighted` ditandai label mono di samping nama (tanpa border aksen). Mobile: susunan yang sama, harga turun ke bawah nama.
- **Efek**: split text pada judul, baris paket masuk bergiliran, garis pemisah tumbuh dari kiri. Reduced motion: statis.
- **Bila disembunyikan**: bagian dan item menunya hilang.

### 9.8 KONTAK: Wajib
Isi dan efek bagian ini usulan [USUL-OK]: CTA besar, magnetic, IG/WA/email.

- **Konten**: label, judul besar (≤ 50 karakter), intro, label ketersediaan (contoh: "Menerima booking 2027"), email, nomor WA (digit) dan template pesan, Instagram (handle dan URL), tautan opsional TikTok/YouTube [Opsional], lokasi.
- **Layout**: judul sangat besar (sampai sekitar 10vw), tombol utama besar "Chat WhatsApp" (aksen), tautan sekunder Instagram dan Email sebagai teks besar dengan garis bawah beranimasi, lokasi dan ketersediaan dalam mono kecil.
- **Efek**:
  - Split text pada judul (baris atau kata).
  - **Magnetic** [USUL-OK; maksimal 2 elemen per layar: tombol WhatsApp dan tautan Instagram, email tidak]: elemen bergeser ke arah pointer saat pointer berada dalam radius sekitar 1,4× ukuran elemen, maksimal 30% jarak (kira-kira 12–20 px). Label di dalam tombol bergeser tambahan sekitar 10%. Saat pointer keluar, elemen kembali dengan `elastic.out(1, 0.4)` selama 0,6 detik. Gunakan `gsap.quickTo`. Hanya aktif di `(hover: hover) and (pointer: fine)` dan tanpa reduced motion. Area klik tidak berubah. Fokus keyboard tidak menggerakkan elemen; ring fokusnya tegas.
- **Form**: [TERBUKA §14 Q9]. Default sementara: tanpa backend. Tautan langsung, ditambah form singkat opsional (nama, jenis acara, tanggal, lokasi) yang menyusun pesan WhatsApp (memakai ulang logika compose di `ContactSection.tsx` WP01). Form diaktifkan lewat toggle CMS, default mati.
- **Footer**: nama dan ©tahun. Isi awal template berisi catatan "Situs demo: nama, foto, dan angka adalah contoh."; `client:new` menggantinya dengan `© {year} <nama klien>` dan mengosongkan statistik [OWNER], tautan menu ringkas, "Kembali ke atas", tautan Admin opsional (`showFooterAdminLink` dari WP01, default mati). Kredit pembuat: [TERBUKA Q15].

### 9.9 Split text (aturan global) [OWNER] efek; [USUL-OK] SplitText resmi
- Hanya untuk nama hero dan judul ≤ 8 kata, tidak untuk paragraf [USUL-OK].
- Pakai `SplitText` GSAP ≥ 3.13: `type: "lines"` untuk judul bagian, `"chars"` untuk nama hero; `mask: "lines"`; `autoSplit: true` dengan animasi dibuat di `onSplit` (agar teks di-split ulang otomatis saat font termuat atau ukuran berubah); `aria: "auto"` agar screen reader membaca teks utuh.
- Animasi: `yPercent 100 → 0`, stagger 0,08 (baris) atau 0,03 (karakter), 0,9 detik, `power4.out`, trigger `top 85%`, sekali. Setelah selesai, `revert()` agar DOM kembali bersih.
- Mobile: split per baris saja (lebih sedikit node), termasuk nama hero bila lebih dari 16 karakter.
- Reduced motion: tidak di-split.

### 9.10 Curtain reveal [USUL-OK]
- Dipakai untuk potret Tentang dan kartu Karya dalam mode grid atau carousel.
- Perilaku: bingkai awalnya tertutup penuh, lalu terbuka dari bawah ke atas (atau kiri ke kanan untuk kartu horizontal) dalam 1,0–1,2 detik, `power4.inOut`; gambar di dalamnya `scale 1.2 → 1`. Trigger `top 80%`, sekali.
- Implementasi default: panel penutup berwarna `--bg` di atas gambar dengan `scaleY(1 → 0)` (transform-origin atas), yang pasti diproses GPU di semua perangkat. `clip-path: inset()` boleh dipakai bila terbukti mulus di perangkat referensi.
- Reveal menunggu gambar siap (`img.complete` atau `decode()`), paling lama 600 ms; setelah itu reveal tetap berjalan dengan warna dominan sebagai latar.
- Reduced motion: tanpa tirai.

### 9.11 Film grain [USUL-OK]
- Overlay `position: fixed`, `pointer-events: none`, tekstur noise kecil (tile 128–256 px, WebP/PNG ≤ 15 KB), opacity 0,05–0,08. Tanpa `mix-blend-mode` dan tanpa SVG `feTurbulence` (berat).
- **Statis di semua perangkat** [USUL-OK, antislop]: grain bergetar adalah gerak dekoratif tanpa henti dan memakan CPU.
- Tidak tampil di atas lightbox atau viewer, agar foto tampil bersih. Toggle CMS `theme.grain` (default aktif).

### 9.12 Matriks efek

| Efek | Trigger | Desktop penuh | Mobile/sentuh | Reduced motion | Asal |
|---|---|---|---|---|---|
| Preloader counter + layar terbelah | Load pertama `/` | Counter min 1,0 s, maks 2,5 s; panel atas/bawah keluar | Sama, maks 2,0 s | Tidak ada atau fade ≤ 0,3 s | OWNER (intro) / USUL-OK (bentuk) |
| Split text nama hero | Akhir preloader | Per karakter, mask | Per baris | Tidak ada | OWNER |
| Split text judul bagian | `top 85%`, sekali | Per baris | Per baris | Tidak ada | OWNER |
| Parallax foto hero | Scroll, scrub | `yPercent 0 → 12` + scale | `yPercent 0 → 8` | Tidak ada | USUL-OK |
| Parallax potret Tentang | Scroll, scrub | `yPercent ±7` | ±4 atau mati | Tidak ada | USUL-OK |
| Curtain reveal | `top 80%`, sekali | Ya | Ya, durasi 0,8× | Tidak ada | USUL-OK |
| Stat counter | 70% terlihat, sekali | 1,6 s | 1,2 s | Nilai akhir langsung | USUL-OK |
| Karya horizontal pinned | Scroll, scrub | Pin + trek horizontal | Carousel scroll-snap native | Grid vertikal | USUL-OK |
| Parallax cards Karya | `containerAnimation` (desktop) / scroll carousel (sentuh) | `xPercent ±8` | Versi ringan: `xPercent ±5` dari geser carousel + `yPercent ±4` | Mati | OWNER |
| Marquee galeri | Saat terlihat | 2–3 baris berlawanan arah | Maks 2 baris, 0,7× | Strip manual | OWNER / USUL-OK |
| Lightbox galeri | Klik/Enter | Fade 0,3 s | Fade 0,3 s, swipe | Tanpa animasi | USUL-OK / REKOMENDASI |
| Magnetic (WA + IG saja) | Pointer mendekat | Ya | Tidak | Tidak | USUL-OK |
| Scramble text | Label mono masuk viewport / hover menu | ≤ 0,6 s | ≤ 0,6 s | Tidak | USUL-OK (label kecil saja) |
| Film grain | Selalu | Statis | Statis | Statis | USUL-OK |
| Efek F: kartu Karya → viewer seri | Klik/Enter kartu | Flip 0,6–0,8 s | Flip 0,5 s | Tanpa transisi | OWNER |
| Navbar sembunyi/muncul | Arah scroll | Ya | Ya | Tanpa transisi | REKOMENDASI |
| Label kursor | Hover kartu/foto | Opsional | Tidak | Tidak | REKOMENDASI |

---

## 10. Spesifikasi CMS

### 10.1 Prinsip
- Semua teks dan foto bisa diedit: hero, bio, stat, seri karya, galeri, layanan, kontak, SEO dan preview share OG. [USUL-OK]
- Tidak ada kontrol layout. [USUL-OK]
- Guardrail: batas karakter dengan penghitung, preset alih-alih nilai bebas, bagian kosong otomatis disembunyikan, dan validasi yang sama di klien dan server. [REKOMENDASI]
- UI berbahasa Indonesia dengan istilah awam ("Simpan", "Tampilkan bagian ini", "Foto sampul"). [REKOMENDASI]
- **HP adalah perangkat utama pembeli** [OWNER]. Semua layar, termasuk upload massal dari galeri HP, drag-drop urutan (dengan sentuhan), dan titik fokus, harus nyaman di lebar 360 px. Desain dimulai dari HP, lalu diperluas ke laptop.
- Admin tetap lazy-loaded. Dependensi tambahan (misalnya pustaka drag-drop) hanya masuk chunk admin.

### 10.2 Model konten (sketsa `content.json`)
Diturunkan dari `PortfolioContent` WP01 (`src/types/cms.ts`). Yang dibuang dari WP01: `personal`, `education`, `experience`, `hero.cards`, `theme.colors`/`sections`/font/radius, `meta.cmsPasscode`, `meta.cv*`, `meta.credentials`, `meta.availabilityLabel` (pindah ke `contact`).

```jsonc
{
  "schemaVersion": 1,
  "meta": {
    "lang": "id",                        // "id" atau "en": label UI bawaan + <html lang>
    "fullName": "Raka Pradipta",         // persona demo fiktif, placeholder (lihat §14 Q16)
    "location": "Bandung, Indonesia",
    "siteTitle": "Raka Pradipta, Fotografer Wedding & Potret di Bandung",  // ≤ 70
    "siteDescription": "…",              // ≤ 160
    "ogPhotoId": "",                     // id foto library; "" = pakai foto hero
    "siteUrl": "",                       // http(s) atau kosong
    "footerText": "© {year} Raka Pradipta",
    "showFooterAdminLink": false
  },
  "theme": {
    "accent": "tungsten",                // tungsten, safelight, olive, steel, bone
    "grain": true
  },
  "intro": { "enabled": true },
  "hero": {
    "photoId": "ph-demo-hero01",
    "eyebrow": "Fotografer Wedding & Potret, Bandung",   // ≤ 60
    "nameLine1": "RAKA",                 // ≤ 16
    "nameLine2": "PRADIPTA",             // ≤ 16, boleh kosong
    "tagline": "…",                      // ≤ 140
    "primaryCta":   { "label": "Lihat Karya", "target": "work" },        // work, contact, whatsapp
    "secondaryCta": { "label": "Hubungi", "target": "contact", "visible": true },
    "cornerLabel": "EST. 2016"           // ≤ 24, boleh kosong
  },
  "about": {
    "visible": true,
    "label": "Tentang",
    "heading": "…",                      // ≤ 70
    "paragraphs": ["…", "…"],            // 1–3 paragraf, masing-masing ≤ 600
    "portraitPhotoId": "ph-demo-about01",
    "stats": [                           // 0–4
      { "id": "st1", "value": 250, "suffix": "+", "label": "Pernikahan" }
    ]
  },
  "work": {
    "visible": true,
    "label": "Karya",
    "heading": "…",
    "intro": "…",                        // ≤ 240
    "series": [                          // 1–8, urutan array = urutan tampil
      {
        "id": "se-wedding",
        "slug": "wedding",
        "title": "Wedding",              // ≤ 28
        "description": "…",              // ≤ 160
        "meta": "2018–2026",             // ≤ 24, boleh kosong
        "coverPhotoId": "ph-demo-w01"    // "" = foto pertama seri
      }
    ]
  },
  "photos": [                            // library; urutan = urutan di galeri dan viewer seri; batas: §14 Q5
    {
      "id": "ph-demo-w01",
      "src": "/images/demo/ph-demo-w01", // basis path tanpa sufiks; /images/demo/ (bundle) atau /images/uploads/ (R2)
      "ext": "webp",                     // webp atau jpg
      "variants": { "sm": 480, "md": 1200, "lg": 2400 },  // LEBAR aktual tiap file (untuk deskriptor w di srcset)
      "w": 2400, "h": 1600,              // dimensi varian lg
      "color": "#2B2622",                // warna dominan, untuk placeholder
      "alt": "Pengantin berjalan di lorong batu saat senja",  // ≤ 160
      "caption": "Ayu & Dimas, Yogyakarta",                  // ≤ 80, opsional
      "seriesId": "se-wedding",          // atau null
      "inMarquee": true,
      "focusX": 50, "focusY": 40         // 0–100, titik fokus crop (pola WP01)
    }
  ],
  "gallery": {
    "visible": true,
    "label": "Galeri", "heading": "…", "intro": "…",
    "rows": 3,                           // 2 atau 3
    "speed": "slow"                      // slow atau medium
  },
  "services": {
    "visible": true,
    "label": "Layanan", "heading": "…", "intro": "…",
    "packages": [                        // 1–4
      {
        "id": "pk1",
        "name": "Wedding Day",
        "price": "Mulai Rp8.500.000",
        "description": "…",
        "features": ["8 jam liputan", "300+ foto edit"],
        "highlighted": false,              // demo: tidak ada paket disorot (DESIGN.md §5)
        "highlightLabel": "",
        "ctaLabel": "Tanya paket ini"
      }
    ],
    "note": "…"
  },
  "contact": {
    "visible": true,
    "label": "Kontak", "heading": "…", "intro": "…",
    "availability": "Menerima booking 2027",
    "email": "",
    "whatsappNumber": "",
    "whatsappMessage": "Halo {name}, saya ingin bertanya…",
    "instagramHandle": "", "instagramUrl": "",
    "tiktokUrl": "", "youtubeUrl": "",
    "location": "Bandung, Indonesia",
    "quickForm": false                   // lihat §14 Q9
  }
}
```

Aturan model:
- **Foto dirujuk lewat `id`** di semua tempat (hero, potret, cover seri, OG), jadi satu foto tidak perlu diunggah dua kali. Menghapus foto yang masih dirujuk dicegah dengan pesan, misalnya "Foto ini dipakai sebagai foto Hero." [REKOMENDASI]
- **URL varian dibangun dengan konvensi** `{src}-{sm|md|lg}.{ext}`, contoh `/images/uploads/ph-7f3a9c0b12de-md.webp`. Sisi panjang target 480/1200/2400 px tanpa upscale; `variants` menyimpan lebar aktual setiap file. Validasi server: `src` harus cocok dengan `^/images/(demo|uploads)/[a-z0-9-]{1,64}$`, `ext` dari daftar yang diizinkan, semua angka dalam batas.
- **og:image memakai varian md** (≤ 300 KB), karena gambar besar sering tidak tampil di preview WhatsApp.
- **Teks**: semua string di-trim. Batas panjang ditegakkan di editor dan di server (server menolak dengan 422 dan pesan berbahasa Indonesia).
- **`schemaVersion` dan migrasi** (`migrate_1_to_2`, dan seterusnya) dijalankan saat konten dibaca, di klien maupun di Worker. Field tidak pernah diganti nama tanpa migrasi. [REKOMENDASI]
- **Ukuran JSON** maksimal 512 KB (konstanta `MAX_CONTENT_BYTES` WP01), cukup untuk metadata ratusan foto.
- **Label UI bawaan** (tombol "Tutup", "Geser", aria-label) tidak disimpan di konten, tetapi diambil dari kamus `id`/`en` di kode sesuai `meta.lang`. Nama menu mengikuti `label` setiap bagian.
- **Batas jumlah**: seri 8, stat 4, paket 4, foto marquee 36, total foto mengikuti §14 Q5 (default 200). Semua batas berupa konstanta yang mudah diubah.

### 10.3 Layar admin
Navigasi kiri di desktop, dikelompokkan [USUL-OK, antislop]: *Halaman* (Hero, Tentang, Karya, Galeri, Layanan, Kontak), *Foto* (Library), *Situs* (Identitas & SEO, Tampilan), *Bantuan & Sistem* (Panduan, Cadangan & Reset). Di mobile, navigasi menjadi panel (sheet) yang dibuka lewat tombol. Placeholder kolom ditulis jujur ("Nama lengkap", "email@contoh.com"), setiap keadaan kosong/error menyebut penyebab dan langkah berikutnya, dan tidak ada emoji. Aksen hanya di tombol Simpan. Header tetap berisi status simpan ("Ada perubahan yang belum disimpan"), tombol **Pratinjau**, **Simpan**, **Lihat situs**, dan **Keluar**.

| # | Layar | Isi | Prioritas | Asal |
|---|---|---|---|---|
| 1 | Masuk | Field passcode (tampilkan/sembunyikan), pesan gagal dan batas percobaan, teks "Lupa passcode? Hubungi {kontak owner}" dari config build | Wajib | WP01 + REKOMENDASI |
| 2 | Beranda | **Daftar tugas berikutnya**, bukan deretan kartu statistik [USUL-OK, antislop]. Isinya: jumlah foto, jumlah foto demo tersisa ("Masih ada 18 foto demo. Ganti dengan karyamu."), foto tanpa alt, bagian yang tersembunyi, waktu terakhir disimpan, versi template terpasang, tombol pintas | Sebaiknya | REKOMENDASI |
| 3 | Identitas & SEO | Nama, lokasi, bahasa situs, judul dan deskripsi situs, gambar share (dipilih dari library) dengan preview kartu WhatsApp/Facebook, URL situs | Wajib | USUL-OK |
| 4 | Tampilan | Preset aksen (kartu swatch + mini preview), toggle grain, toggle intro, daftar semua bagian dengan toggle tampil | Wajib | USUL-OK |
| 5 | Hero | Pilih atau unggah foto, titik fokus dengan preview potongan desktop 16:9 dan mobile 9:16, eyebrow, nama 2 baris, tagline, CTA | Wajib | USUL-OK |
| 6 | Tentang | Toggle tampil, judul, paragraf, potret dan titik fokus, stat (tambah/hapus/urutkan, maks 4) | Wajib | USUL-OK |
| 7 | Karya (seri) | Toggle, judul dan intro bagian; daftar seri: tambah, ubah, hapus (foto tidak ikut terhapus, hanya menjadi "tanpa seri"), urutkan dengan drag-drop atau tombol naik/turun, pilih cover dari foto seri | Wajib | USUL-OK |
| 8 | Foto (library) | Unggah banyak file sekaligus (pilih file atau seret ke halaman), antrean dengan progres per file, grid thumbnail, filter per seri / "tanpa seri" / "foto demo", urutkan dengan drag-drop atau naik/turun, panel detail per foto (alt, keterangan, seri, tampil di galeri, titik fokus, hapus), aksi massal (set seri, set galeri, hapus) | Wajib (aksi massal: Sebaiknya) | USUL-OK + REKOMENDASI |
| 9 | Galeri | Toggle, judul dan intro, jumlah baris, kecepatan, grid pilih foto galeri dengan checkbox dan penghitung "18/36", tombol unggah (foto baru dari layar ini otomatis `inMarquee: true`), preview marquee kecil | Wajib | USUL-OK |
| 10 | Layanan | Toggle, judul dan intro, paket (tambah/hapus/urutkan, maks 4), catatan | Sebaiknya | USUL-OK |
| 11 | Kontak | Toggle (dengan peringatan bila disembunyikan), judul, intro, ketersediaan, email, WA dan template pesan (tombol "Tes buka WhatsApp"), Instagram, TikTok/YouTube opsional, lokasi, toggle form cepat | Wajib | USUL-OK |
| 12 | Cadangan & Reset | Riwayat simpan (20 versi terakhir, "Muat versi ini ke editor"), unduh/impor JSON (di bawah "Lanjutan"), bersihkan foto tak terpakai, penggunaan penyimpanan, reset ke demo | Wajib (riwayat dan pembersihan: Sebaiknya) | USUL-OK (reset) + REKOMENDASI |
| 13 | Panduan | 6 langkah singkat bergambar: ganti foto hero, unggah karya, buat seri, atur galeri, isi kontak, simpan dan cek di HP | Sebaiknya | REKOMENDASI |

Perilaku umum:
- **Draft**: edit dilakukan pada draft di memori (pola WP01: `draft`, `dirty`, `beforeunload`). Draft juga dicadangkan ke `localStorage` setiap 5 detik agar tidak hilang saat tab tertutup; saat masuk lagi, CMS menawarkan "Pulihkan perubahan yang belum disimpan?" [REKOMENDASI]
- **Pratinjau**: membuka `/?preview=1` di tab baru yang merender draft (dari `sessionStorage`) dengan banner "Pratinjau: belum disimpan". [REKOMENDASI, Sebaiknya]
- **Simpan**: validasi di klien, POST, validasi ulang di server, versi lama disalin ke riwayat, lalu konten baru ditulis. Untuk mencegah konflik antar tab atau perangkat, klien mengirim ETag versi yang dimuat; server menolak dengan 409 bila berbeda, dengan pesan "Konten diubah di tempat lain. Muat ulang?" (R2 `put` bersyarat `onlyIf`). [REKOMENDASI, Sebaiknya]
- **Sesi habis saat menyimpan**: minta passcode lewat dialog tanpa membuang draft (WP01 sudah mengembalikan status `unauthorized`).
- **Aksi destruktif** (hapus foto, hapus seri, reset) butuh konfirmasi; reset butuh mengetik `RESET`.
- **Drag-drop** [USUL-OK untuk urutan galeri]: pakai pustaka yang mendukung sentuh dan keyboard (misalnya `@dnd-kit`), selalu disertai tombol naik/turun sebagai alternatif. [REKOMENDASI untuk pilihan pustaka]

### 10.4 Pipeline upload
Kompresi di klien ke sekitar 2400 px WebP [USUL-OK]; rincian di bawah [REKOMENDASI].
Alasannya: fotografer mengunggah JPEG kamera 10–20 MB, sedangkan WP01 menolak file di atas 6 MB dan mengirim base64 (33% lebih besar dari file aslinya).

**Klien**:
1. Input `accept="image/jpeg,image/png,image/webp"` dengan `multiple`, juga bisa menerima file yang diseret. iOS otomatis mengonversi HEIC ke JPEG untuk `accept` seperti ini. Di desktop, HEIC dan RAW (`.heic`, `.cr2`, `.cr3`, `.nef`, `.arw`, `.dng`) ditolak dengan pesan jelas: "Format RAW/HEIC belum didukung. Ekspor dulu ke JPEG dari Lightroom atau HP."
2. Batas file masuk 50 MB; dimensi maksimal 12.000 px sisi panjang (mencegah kehabisan memori).
3. Decode dengan `createImageBitmap(file, { imageOrientation: "from-image" })` agar orientasi EXIF benar.
4. Buat 3 varian dengan sisi panjang 2400, 1200, dan 480 px (tanpa upscale; bila file asli lebih kecil, varian lg = ukuran asli). Downscale bertahap berkualitas tinggi.
5. Encode WebP (kualitas sekitar 0,82 / 0,80 / 0,72). Bila hasil `toBlob` bukan `image/webp` (terjadi di sebagian versi Safari), pakai JPEG (kualitas sekitar 0,86 / 0,84 / 0,76) dan `ext: "jpg"`.
6. Hitung warna dominan dari varian sm, serta dimensi akhir.
7. Kerjakan di Web Worker dengan OffscreenCanvas bila didukung; bila tidak, di main thread. Proses 1 file sekaligus di HP, 2 di desktop. Tampilkan progres ("Mengompres 3/12…", "Mengunggah 3/12…"). File yang gagal bisa diulang tanpa mengulang semuanya.
8. Target ukuran (indikatif): lg ≤ 900 KB, md ≤ 300 KB, sm ≤ 60 KB. Bila lg di atas 1,5 MB, turunkan kualitas satu kali.
9. Encode ulang membuang metadata EXIF, termasuk GPS (melindungi privasi) dan tag hak cipta. Tampilkan catatan kecil tentang ini di layar Foto.

**Server** (`POST /api/cms/upload`, multipart):
- Auth sesi dan cek same-origin (WP01). Field: file `lg`, `md`, `sm`, serta `ext`, `w`, `h`, `color`.
- Untuk setiap file: batas ukuran (lg ≤ 4 MB, md ≤ 1,5 MB, sm ≤ 300 KB), magic byte harus cocok dengan `ext` (fungsi `detectImageMimeFromBytes` WP01), dan opsional cek dimensi dari header gambar.
- Server membuat id acak (`ph-<12 hex>`) dan menyimpan `uploads/ph-<id>-lg.webp` (dan seterusnya) dengan `Cache-Control: public, max-age=31536000, immutable`.
- Respons berupa objek foto siap pakai (tanpa alt dan seri); klien menambahkannya ke library di draft. Foto baru menjadi bagian konten setelah **Simpan**. Sebelum itu foto ada di R2 sebagai "tak terpakai" dan bisa dibersihkan lewat layar Cadangan.
- Cek kuota: tolak dengan pesan jelas bila jumlah foto atau penyimpanan melebihi batas (§14 Q5).

### 10.5 Preset aksen [USUL-OK]
- Lima preset dari §8.1, dipilih lewat kartu, dengan preview langsung (mini hero, tombol, angka counter).
- Tidak ada input hex. Server hanya menerima id preset yang dikenal.
- Implementasi: atribut `data-accent="tungsten"` di `<html>` yang disisipkan Worker (agar tidak ada kedipan warna saat load), dan variabel CSS per preset di stylesheet statis.

### 10.6 Toggle bagian [USUL-OK]
- `visible` ada di about, work, gallery, services, dan contact. Hero selalu tampil.
- Bagian yang disembunyikan tidak dirender sama sekali (bukan sekadar `display:none`). Item menu dan tautan footer ikut hilang, dan ScrollTrigger dihitung ulang.
- Auto-hide tambahan bila isinya kosong (Karya tanpa seri, Galeri tanpa foto marquee, Layanan tanpa paket). CMS menampilkan alasannya, misalnya "Bagian ini tidak tampil karena belum ada paket." [REKOMENDASI]
- Menyembunyikan Kontak memunculkan peringatan.

### 10.7 Reset ke demo [USUL-OK]
- Di layar Cadangan & Reset: "Kembalikan ke konten demo". Konfirmasi dengan mengetik `RESET`.
- `POST /api/cms/reset`: cek auth, salin konten aktif ke riwayat, lalu hapus `cms/content.json` dari R2 sehingga Worker kembali menyajikan seed `public/content.json` (perilaku fallback WP01), atau tulis seed ke R2. Builder bebas memilih; keduanya harus membuat situs tampil persis seperti demo.
- Foto unggahan tidak ikut dihapus (bisa dibersihkan terpisah). Reset bisa dibatalkan dengan memuat versi dari riwayat.
- Foto demo disimpan di static assets (`public/images/demo/`), bukan di R2, sehingga tidak memakan kuota R2 dan selalu tersedia untuk reset.
- Berguna untuk owner setelah sesi demo [USUL-OK].

### 10.8 Riwayat simpan & pembersihan [REKOMENDASI]
- Setiap kali simpan atau reset, versi lama disalin ke `cms/history/<ISO-timestamp>.json` dan `cms/history/index.json` diperbarui (§5.1 aturan 4). Simpan `MAX_HISTORY` versi terbaru (10 selama Free, 20 di Paid) dan hapus yang lebih lama. Angka "20 versi" di tempat lain dokumen ini mengikuti konstanta ini.
- "Bersihkan foto tak terpakai": daftar objek di `uploads/` yang tidak dirujuk konten aktif maupun versi riwayat (dibaca dari `index.json`, bukan dari semua file riwayat), ditampilkan sebagai grid, dihapus setelah konfirmasi.
- "Penyimpanan": jumlah foto dan total MB, dihitung dari `list()` R2.

### 10.9 Keamanan CMS
- **Dipakai ulang dari WP01**: passcode dari secret `CMS_PASSCODE`; cookie sesi HMAC (`CMS_SESSION_SECRET`) `HttpOnly; Secure; SameSite=Strict; Path=/api/cms`, TTL 8 jam; cek same-origin (`Sec-Fetch-Site`, `Origin`); wajib JSON content-type; body dibatasi; penolakan kunci `__proto__`/`constructor`/`prototype`; perbandingan constant-time; CSP dan security headers; cek magic byte.
- **Diperketat di WP02** (review Plan 1 Task 5, 2026-12-10): kunci sesi juga diturunkan dari passcode, jadi mengganti `CMS_PASSCODE` langsung mengeluarkan semua sesi; secret lemah (`CMS_SESSION_SECRET` < 32 karakter, `CMS_PASSCODE` < 12 karakter, atau nilai contoh dari repo) dianggap belum dipasang dan CMS menolak login; login lewat http ditolak kecuali di jaringan lokal; rate limit login menghitung per IPv4 atau per prefiks /64 IPv6, dengan kunci ber-HMAC (IP mentah tidak disimpan).
- **Diubah**: hapus mode static-unlock di klien (WP01 `CmsAdmin.tsx` membandingkan passcode di browser dengan fallback `passcode lama WP01`), kecuali untuk mode demo bila dibangun (§14 Q12). Tidak ada passcode default di kode.
- **Ditambah** [REKOMENDASI]:
  - `X-Robots-Tag: noindex` dan `<meta name="robots" content="noindex">` untuk `/admin`.
  - Rate limit login: WP01 memakai `Map` in-memory per isolate, yang bisa ter-reset atau terpecah antar isolate. Pertahankan sebagai lapis pertama; pertimbangkan binding Rate Limiting Workers atau penghitung di R2 bila mudah. [Opsional]
  - Passcode yang dibuat skrip: minimal 16 karakter acak tetapi mudah diketik (misalnya 4 kata + 2 angka).
  - CSP: hapus `fonts.googleapis.com`/`fonts.gstatic.com` setelah font di-self-host; `img-src 'self' data: blob:` (blob untuk preview upload).

---

## 11. Backend / API
Runtime: Worker + static assets (diputuskan, §14.0).

| Metode & rute | Status | Fungsi |
|---|---|---|
| GET `/` (dan rute SPA) | Diubah | Sajikan `index.html` + HTMLRewriter: title/meta/OG/Twitter (WP01), `lang`, `data-accent`, preload foto hero, JSON-LD, konten inline `<script type="application/json" id="cms-content">` |
| GET `/admin` | Diubah | SPA + noindex |
| GET `/content.json` | Dipakai | Konten publik dari R2 atau seed, tanpa field rahasia |
| GET `/api/cms/status` | Dipakai | `writable`, `authenticated`, `missingConfig` |
| POST `/api/cms/auth`, `/api/cms/logout` | Dipakai | Masuk dan keluar |
| GET/POST `/api/cms/content` | Diubah | Validasi skema baru, ETag/If-Match, tulis riwayat |
| POST `/api/cms/upload` | Diubah | Multipart 3 varian (§10.4) |
| GET `/images/uploads/<file>` | Dipakai | Foto dari R2, immutable; regex nama file disesuaikan pola baru. Hanya dipakai klien tanpa domain; klien dengan domain memakai `img.<namaklien>.my.id` langsung dari R2 (§5.1) |
| POST `/api/cms/reset` | Baru | Reset ke demo (§10.7) |
| GET `/api/cms/history`, GET `/api/cms/history/<id>` | Baru | Daftar versi dan isinya |
| GET `/api/cms/media`, POST `/api/cms/media/delete` | Baru | Daftar unggahan beserta status dirujuk atau tidak; hapus |

Catatan:
- **Konten inline** [REKOMENDASI]: bila HTMLRewriter gagal membaca R2, HTML tetap disajikan tanpa konten inline dan SPA mem-fetch `/api/cms/content` (pola fallback WP01). JSON yang disisipkan di-escape (`<` menjadi `\u003c`) agar tidak bisa menutup tag script. `<script type="application/json">` tidak dieksekusi, jadi tidak bentrok dengan CSP `script-src 'self'`.
- **Cache HTML**: `Cache-Control: no-cache` agar perubahan CMS langsung tampil. Aset Vite yang ber-hash tetap immutable.
- **JSON-LD** [REKOMENDASI]: data terstruktur `Person` (nama, jabatan dari eyebrow, kota, `sameAs` Instagram). Builder boleh menambah tipe yang relevan.

---

## 12. Deploy & alur per klien

### 12.1 Struktur [OWNER: 1 repo per klien, deploy lewat GitHub; rincian keputusan Claude]
- **Repo template** `wp02-template` (GitHub privat, salinan kerja di `C:\RIO\WEB\WP02`), sumber kebenaran kode.
- **Repo per klien** `wp02-<slug>`: **repo GitHub privat sendiri**, dibuat dari template dengan remote `upstream` yang menunjuk ke template. Isinya identik dengan template, kecuali `client.config.json` dan `wrangler.toml` yang dibuat skrip. **Aturan keras: tidak ada perubahan kode di repo klien.**
- **Deploy = push.** Setiap repo klien terhubung ke Cloudflare **Workers Builds** (integrasi Git). Push ke `main` memicu build dan deploy. Setelah repo terhubung, skrip **tidak pernah** menjalankan `wrangler deploy` untuk klien itu, supaya tidak ada deploy ganda atau saling timpa.
- **Nama Worker = `<slug>`**, sehingga alamat bawaannya `<slug>.cvwp.workers.dev` tanpa awalan `wp02-` [OWNER: alamat `cvwp.workers.dev`]. Karena satu akun dipakai juga untuk klien template lain, skrip menolak slug yang sudah dipakai Worker lain di akun.
- **Bucket R2** `wp02-<slug>-cms`.
- **`client.config.json`** (tanpa rahasia): `slug`, `displayName`, `workerName`, `bucketName`, `domain` (`<namaklien>.my.id` atau kosong), `imageBaseUrl` (§5.1), `supportContact` (ditampilkan di layar login), `lang`, batas (`maxPhotos`, `maxHistory`), dan `githubRepo`. Nilai yang dibutuhkan server diteruskan sebagai `vars` di `wrangler.toml`.
- **Rahasia** hanya ada di Cloudflare (`CMS_PASSCODE`, `CMS_SESSION_SECRET`, dipasang dengan `wrangler secret put`; secret tetap berlaku untuk build berikutnya dari Git) dan di pengelola password owner. `.dev.vars`, `.env*`, dan file serah terima masuk `.gitignore`. Tidak ada rahasia di GitHub.
- **Daftar klien** `clients.json` disimpan di luar repo klien (misalnya `C:\RIO\WEB\clients.json`), untuk update massal.

### 12.2 Alamat situs [OWNER]
Dua pilihan per klien:
- **Domain `<namaklien>.my.id`** yang dibeli owner. Syarat agar bisa diotomasi: domain ditambahkan sebagai zone (paket Free) di akun Cloudflare owner, dan nameserver di registrar my.id diarahkan ke Cloudflare. Langkah ini manual, sekali per domain, dan butuh waktu propagasi. Setelah zone aktif, skrip menulis `routes = [{ pattern = "<namaklien>.my.id", custom_domain = true }]` di `wrangler.toml` dan memasang custom domain R2 `img.<namaklien>.my.id` (§5.1). Builder memverifikasi bahwa registrar my.id mengizinkan ganti nameserver. Bila tidak, klien itu tetap memakai alamat `workers.dev` sampai nameserver bisa dipindah, karena custom domain Worker dan R2 butuh zone yang dikelola Cloudflare.
- **Subdomain `<slug>.cvwp.workers.dev`** bila klien belum punya domain. Foto lewat Worker (lebih memakan kuota Free).
- Pindah dari `workers.dev` ke domain kemudian: jalankan `client:set-domain` (update config, push), konten tidak berubah.

### 12.3 Langkah owner per klien
1. Setelah deal, kumpulkan: nama tampil, slug (huruf kecil, angka, `-`), nomor WA, Instagram, email, kota, bahasa situs, dan domain (bila ada). Bila pakai domain: beli `<namaklien>.my.id`, tambahkan zone ke Cloudflare, ganti nameserver, tunggu aktif.
2. Dari folder template, jalankan:
   `npm run client:new -- --slug raka --name "Raka Pradipta" --wa 62812xxxx --ig raka.pradipta --lang id [--domain raka.my.id]`
3. **Satu langkah manual di dashboard** (bila tidak bisa diotomasi lewat API, lihat §12.4 langkah 8): hubungkan repo `wp02-<slug>` ke Worker `<slug>` di Workers Builds. Skrip mencetak link dan langkahnya, lalu menunggu konfirmasi.
4. Kerjakan QA manual sekitar 5 menit (checklist §12.7).
5. Kirim pesan serah terima (template Bahasa Indonesia yang dibuat skrip): URL situs, URL `/admin`, passcode, dan cara meminta bantuan.
6. Simpan passcode di pengelola password, lalu hapus file serah terima lokal.

### 12.4 Yang diotomasi `client:new` (skrip Node, jalan di PowerShell)
1. Validasi argumen; pastikan slug unik (di `clients.json` dan di daftar Worker akun). Cek `wrangler whoami` (login, akun yang benar) dan `gh auth status` (GitHub CLI; bila `gh` tidak terpasang, skrip meminta owner membuat repo kosong dan memberikan URL-nya).
2. Salin template ke `..\wp02-<slug>`, set remote `upstream`, tulis `client.config.json` dan `wrangler.toml` (nama Worker, nama bucket, binding `CMS_BUCKET`, `vars`, routes domain bila ada).
3. `wrangler r2 bucket create wp02-<slug>-cms`. Bila ada domain: pasang custom domain R2 `img.<domain>`.
4. Buat passcode dan session secret dengan crypto acak.
5. `npm ci`, `npm run build`, dan unit test cepat.
6. **Deploy pertama** dengan `wrangler deploy` (agar Worker ada dan secret bisa dipasang), lalu pasang kedua secret. Sebelum secret terpasang, `/api/cms/auth` mengembalikan 503 (perilaku WP01: gagal dalam keadaan tertutup).
7. Konten awal klien: bangun dari isi awal template + data intake klien, lalu tulis ke R2 sebagai `cms/content.json` **dan** `cms/starter.json`. File di repo tidak diubah (merge dari upstream tetap bersih). **Tidak ada teks persona Raka yang boleh tersisa di situs klien**: nama, kota, kontak, judul dan deskripsi situs, footer, tagline, bio, deskripsi seri, dan paket/harga diisi dari intake; statistik dikosongkan. Foto awal tetap dipakai sampai klien menggantinya (§14.0 Q6). Format intake dan perilaku untuk isian yang tidak diberikan klien ditetapkan di Plan 5. Reset di CMS mengembalikan ke `cms/starter.json` (Plan 1 Task 8), bukan ke persona Raka.
8. Buat repo GitHub privat `wp02-<slug>` (`gh repo create --private`), commit, dan push. Hubungkan ke Workers Builds: otomatis lewat API Cloudflare bila tersedia (builder memeriksa); bila tidak, cetak langkah manual (§12.3 langkah 3) dan tunggu.
9. Smoke test: `GET /` mengembalikan 200 dan memuat nama klien; `GET /api/cms/status` mengembalikan `writable: true` dan versi template; `POST /api/cms/auth` dengan passcode mengembalikan 200.
10. Tambahkan klien ke `clients.json`. Cetak ringkasan dan pesan serah terima.
11. Sebisa mungkin idempoten: menjalankan ulang setelah gagal di langkah N akan melanjutkan proses, bukan membuat duplikat.

Perintah lain:

| Perintah | Fungsi |
|---|---|
| `client:update` (di repo klien) | `git pull upstream main`, `npm ci`, build dan test lokal, lalu **`git push`** (Workers Builds yang men-deploy). Setelah itu tunggu sampai `/api/cms/status` melaporkan versi template baru, lalu smoke test |
| `clients:update-all` | Jalankan `client:update` untuk semua klien di `clients.json`; bila satu klien gagal, lanjut ke berikutnya; tabel hasil di akhir |
| `client:set-domain` | Pindahkan klien dari `workers.dev` ke `<namaklien>.my.id` (config, routes, custom domain R2, push) |
| `client:rotate-passcode` | Buat passcode baru, pasang sebagai secret, cetak pesan untuk pembeli |
| `client:backup` | Unduh `cms/content.json` dan riwayatnya (opsional juga `uploads/`) ke folder backup lokal |
| `clients:usage` | Tampilkan request Worker harian akun dan penyimpanan R2 per klien, sebagai dasar keputusan pindah ke Paid (§5.1) |
| `client:remove` | Opsional: hapus Worker, bucket, dan arsipkan repo GitHub dengan konfirmasi ganda (tergantung §14 Q11) |

### 12.5 Update dan perbaikan untuk klien lama
Perbaikan harus diterapkan ulang ke setiap repo klien [USUL-OK]. Caranya:
- Semua perubahan dibuat di template, di-commit dan di-push, lalu dijalankan `clients:update-all` (yang push ke tiap repo klien).
- Konten klien di R2 tidak tersentuh oleh deploy. Perubahan skema wajib lewat `schemaVersion` dan migrasi, diuji dengan fixture konten versi lama.
- Rilis diberi tag versi (`v1.0.0`, dan seterusnya) dan dicatat di `CHANGELOG.md`. Versi terpasang ditampilkan kecil di layar Beranda admin dan di `/api/cms/status`, agar owner tahu klien mana yang tertinggal.
- Kebijakan siapa yang berhak menerima update: §14 Q4.

### 12.6 Situs demo milik owner
- Worker `wp02-demo` (alamat `wp02-demo.cvwp.workers.dev` atau domain owner) dari template dengan konten seed, dipakai untuk presentasi ke prospek. Setelah sesi demo, lakukan reset ke demo.
- Apakah prospek boleh mencoba `/admin` demo: §14 Q12.

### 12.7 Checklist QA serah terima (owner, sekitar 5 menit)
- Buka situs di HP: intro berjalan, nama klien tampil, semua bagian tampil, tombol WA membuka nomor yang benar.
- Buka `/admin`, masuk dengan passcode, ubah satu teks, Simpan, refresh situs, pastikan berubah, lalu kembalikan.
- Unggah satu foto JPEG besar, pastikan muncul di library, lalu hapus.
- Preview share: kirim URL ke WhatsApp sendiri, cek judul dan gambarnya.

---

## 13. Kriteria penerimaan

Diukur pada deployment nyata (bukan dev server) dengan konten demo lengkap: minimal 4 seri, 24 foto marquee, dan 3 paket. [REKOMENDASI untuk semua angka]

### 13.1 Performa
| Metrik | Target | Cara ukur |
|---|---|---|
| Lighthouse mobile, Performance | ≥ 90 (gagal bila < 85) | Lighthouse profil mobile bawaan, 3 kali jalan, ambil median |
| Accessibility, Best Practices, SEO | Masing-masing ≥ 95 | Lighthouse |
| LCP | ≤ 2,5 s (lab, mobile); elemen LCP adalah foto hero | Lighthouse + Performance panel |
| CLS | ≤ 0,05, termasuk saat font termuat dan saat preloader selesai | Lighthouse |
| TBT | ≤ 200 ms | Lighthouse |
| INP | ≤ 200 ms saat membuka lightbox, viewer, dan menu di perangkat referensi | DevTools di perangkat |
| JS publik awal | ≤ 150 KB gzip; chunk admin tidak dimuat di `/` | Laporan build + tab Network |
| Byte gambar di atas lipatan (mobile) | ≤ 350 KB | Network |
| Total transfer setelah scroll sampai bawah (mobile) | ≤ 5 MB | Network |
| Font | Total woff2 ≤ 120 KB | Network |
| Durasi intro | Kunjungan pertama ≤ 2,5 s (Slow 4G), kunjungan ulang ≤ 0,8 s, reduced motion ≤ 0,3 s | Performance panel |

### 13.2 Kemulusan di Android kelas menengah
- Di perangkat referensi (Chrome Android terbaru): scroll dari atas ke bawah, termasuk carousel Karya dan Galeri, tanpa tersendat yang terlihat. Trace remote debugging tidak menunjukkan long task di atas 100 ms selama scroll, dan rata-rata frame di Galeri ≥ 50 fps.
- Di desktop dengan CPU throttling 4×: pin Karya dan marquee tetap ≥ 50 fps.
- Tidak ada lompatan layout saat address bar mobile muncul atau hilang.

### 13.3 Gerak & aksesibilitas
- Dengan emulasi `prefers-reduced-motion: reduce`: tidak ada gerak otomatis, pin, parallax, atau split; semua konten tetap bisa diakses.
- Hanya dengan keyboard: semua menu bisa dicapai, menu mobile bisa dibuka dan ditutup, kartu seri bisa dibuka, viewer dan lightbox bisa dinavigasi dengan panah dan ditutup dengan Esc, fokus kembali ke pemicunya, marquee bisa dijeda.
- axe DevTools: 0 pelanggaran serious/critical di halaman publik maupun admin.
- Kelima preset aksen lolos test kontras otomatis.
- Semua foto punya `alt` (kosong hanya untuk elemen dekoratif). CMS memperingatkan foto tanpa alt.

### 13.4 Ketahanan CMS (anti-goal "pembeli merusak desain")
- Nama hero sepanjang batas maksimum muat di lebar 360 px dan 1440 px.
- Setiap field yang diisi sampai batas maksimum karakternya tidak meluber di 360, 768, dan 1440 px (test visual Playwright dengan fixture "konten maksimum").
- Konten minimum (hanya hero dan kontak) tetap tampil rapi; bagian kosong tersembunyi otomatis.
- Server menolak payload tidak valid (skema, panjang, preset tak dikenal, path gambar asing, kunci prototipe) dengan 422 dan pesan berbahasa Indonesia.
- Upload JPEG kamera 20 MB (6000×4000) dari laptop selesai dalam waktu kurang dari 15 detik di koneksi 20 Mbps. Dari HP Android referensi, upload berhasil tanpa tab crash.

### 13.5 Uji tugas pengguna non-teknis
Peserta (idealnya 3 fotografer, atau orang non-teknis yang tidak ikut membangun) hanya diberi URL dan passcode, tanpa bantuan, dan **mengerjakannya di HP Android mereka sendiri** (perangkat utama pembeli). Dalam ≤ 20 menit mereka harus:
1. Masuk ke `/admin`.
2. Mengganti foto dan nama di Hero.
3. Membuat seri baru "Prewedding" dan mengunggah 5 foto dari galeri HP ke seri itu.
4. Memindahkan 2 foto ke urutan teratas galeri.
5. Menyembunyikan bagian Layanan.
6. Mengganti warna aksen.
7. Menyimpan dan melihat perubahan di situs.

Lulus bila semua peserta menyelesaikan minimal 6 dari 7 langkah tanpa bantuan dan tidak ada yang menghasilkan tampilan rusak. Titik-titik yang membingungkan dicatat untuk perbaikan.

### 13.6 Deploy & operasi
- Klien baru dari nol sampai live dengan CMS berfungsi: ≤ 15 menit waktu owner (tidak termasuk menunggu propagasi nameserver domain), 1 perintah + paling banyak 1 langkah dashboard (hubungkan Workers Builds) + checklist QA.
- Setelah terhubung, push ke repo klien ter-deploy otomatis, dan `client:update` tidak pernah memicu deploy ganda.
- Di paket Free: halaman demo lengkap, dibuka sekali di mobile sampai bawah, memanggil Worker ≤ 6 kali untuk klien dengan domain (foto dari `img.` subdomain), dan jumlahnya dicatat untuk klien `workers.dev`.
- `clients:update-all` pada minimal 3 klien uji (salah satunya dengan konten skema versi lama) berhasil, dan konten tidak berubah kecuali oleh migrasi.
- Tidak ada passcode atau secret di repo, bundle JS, `content.json` publik, maupun log skrip (cek dengan `git grep` dan inspeksi bundle).
- `/admin` tidak terindeks (header noindex).

### 13.8 Standar visual dan efek (G9)
- **Gerbang prototipe** (§8.5) disetujui owner sebelum pembangunan penuh.
- Checklist aturan 1–6 di §8.5 lolos, diperiksa per bagian di desktop dan HP.
- **Uji banding**: 3 orang yang tidak ikut membangun masing-masing melihat WP01 dan WP02 di laptop selama 60 detik (urutan diacak). Minimal 2 dari 3 menilai WP02 "lebih premium dan tidak seperti template", dan bisa menyebut minimal satu efek WP02 yang mereka ingat tanpa diingatkan.

### 13.7 Browser
Chrome Android dan Samsung Internet versi terbaru, Safari iOS 16 ke atas, serta Chrome, Edge, Firefox, dan Safari desktop (2 versi terakhir).

---

## 14. Pertanyaan terbuka

### 14.0 Sudah diputuskan owner (2026-12-09)
| Pertanyaan asal | Keputusan owner | Dampak di dokumen |
|---|---|---|
| Q1 Akun & paket Cloudflare | Paket **Free selama masa merintis**, pindah ke Paid nanti. Semua klien di akun owner (tersirat dari alamat `cvwp.workers.dev` dan domain yang dibeli owner). | §5, §5.1 |
| Q2 Pages atau Workers | **Workers**, karena alamat bawaan yang dipakai owner adalah `<slug>.cvwp.workers.dev`. | §5, §7.2, §11, §12 |
| Q3 Custom domain | Standar owner: **`<namaklien>.my.id` yang dibeli owner**, atau subdomain `cvwp.workers.dev`. | §12.2 |
| Deploy | **Lewat GitHub**, satu repo per klien, seperti WP01. | §12.1, §12.4, §12.5 |
| Parallax cards di HP | **Pakai versi ringan di HP**; desktop versi penuh. Alasan owner: pembeli (klien) memakai HP, HRD memakai laptop. | §3.2, §3.3, §9.5, §9.12, §10.1, §13.5 |
| Q6 Foto awal | **Disediakan owner** (AI atau bukan, urusan owner dan klien). Dipakai untuk pengembangan dan prototipe uji rasa Plan 2, dan sebagai foto awal situs klien sampai klien menggantinya lewat CMS (Beranda CMS menampilkannya sebagai tugas, §10.3). Template tidak menambahkan catatan apa pun tentang asal foto di situs publik. Spesifikasi teknis di §14.2. (2026-12-09) | §9, §10.3, §12.4, §13.8 |
| Situs demo | **Tidak ada situs demo.** Template langsung dijual; setiap penjualan menjadi situs klien lewat `client:new`. Persona "Raka Pradipta" hanya isi awal template untuk pengembangan dan dasar `client:new`, tidak pernah tampil di situs klien. Q12 ditutup. (2026-12-09) | §9.8, §12.4, Plan 1 Task 8 |

### 14.1 Masih terbuka

Butuh keputusan owner. Rekomendasi di bawah **belum diputuskan**. Kolom "Default sementara" adalah yang dibangun builder bila belum ada jawaban, dan harus mudah diubah.

| # | Pertanyaan | Mengapa penting | Rekomendasi (belum diputuskan) | Default sementara untuk builder |
|---|---|---|---|---|
| Q1 | ~~Diputuskan, lihat §14.0.~~ | | | |
| Q2 | ~~Diputuskan, lihat §14.0.~~ | | | |
| Q3 | ~~Diputuskan, lihat §14.0.~~ | | | |
| Q4 | **Distribusi perbaikan ke klien lama**: apakah semua klien otomatis menerima update (gratis), hanya perbaikan keamanan, atau berbayar? Seberapa sering? | Menentukan beban kerja owner dan janji kepada pembeli. | Perbaikan keamanan dan bug selalu dikirim ke semua klien; fitur baru mengikuti kebijakan owner. | Bangun skrip `clients:update-all`; kebijakan diatur di luar kode. |
| Q5 | **Batas penyimpanan per klien**: berapa maksimal foto atau MB? Apa yang terjadi bila penuh? | R2 gratis 10 GB per akun dibagi semua klien. Satu foto (3 varian) sekitar 0,6–1,2 MB. | 200 foto per situs (sekitar 120–240 MB), 8 seri, dengan pesan jelas saat penuh. | `maxPhotos = 200`, `maxSeries = 8`, bisa diubah per klien lewat `client.config.json`. |
| Q6 | ~~Diputuskan, lihat §14.0.~~ | | | |
| Q7 | **Tier harga**: apakah ada paket (misalnya Basic tanpa Layanan atau domain, Pro dengan semua fitur)? Fitur apa yang dibedakan? | Menentukan perlu tidaknya feature flag. | Satu kode, dengan feature flag di `client.config.json` bila diperlukan. | Semua fitur aktif; tidak ada flag. |
| Q8 | **Bahasa situs**: Indonesia, Inggris, atau bilingual (dua versi teks)? | Bilingual menggandakan model konten dan layar CMS. | v1 satu bahasa per situs, dipilih di CMS (`meta.lang`). Bilingual menjadi fitur lanjutan. | `meta.lang` id/en untuk label UI; konten demo berbahasa Indonesia. |
| Q9 | **Kontak**: tautan langsung saja (WA/IG/email), form yang menyusun pesan WA, atau form email sungguhan (butuh layanan pengirim email dan anti-spam seperti Turnstile)? | Form email sungguhan menambah backend, biaya, dan masalah spam. | Tautan langsung, ditambah form susun-WA opsional (tanpa backend, tanpa spam). | Tautan langsung; form susun-WA di balik toggle `contact.quickForm` (default mati). |
| Q10 | **Passcode pembeli**: boleh diganti sendiri dari CMS? Bagaimana alur lupa passcode? | Mengganti sendiri butuh penyimpanan hash passcode di R2 dan alur tambahan. | v1: passcode diganti owner lewat `client:rotate-passcode`; layar login menampilkan kontak owner. | Seperti rekomendasi. |
| Q11 | **Masa hosting dan akhir layanan**: berapa lama owner meng-host? Bila pembeli berhenti: takedown, ekspor konten dan foto, atau pindah ke akun pembeli? | Menentukan perlunya skrip ekspor dan hapus. | Tetapkan masa layanan di perjanjian dan sediakan ekspor. | Sediakan `client:backup`; `client:remove` opsional. |
| Q12 | ~~Ditutup: tidak ada situs demo, lihat §14.0.~~ | | | |
| Q13 | **Proteksi foto**: apakah pembeli akan meminta watermark atau blokir klik kanan? | Sering diminta fotografer, tetapi tidak efektif dan mengganggu pengunjung. | Tidak dibangun. Resolusi maksimal yang tampil 2400 px, teks hak cipta di footer. | Tidak dibangun. |
| Q14 | **Analitik**: perlukah statistik pengunjung untuk pembeli (misalnya Cloudflare Web Analytics, gratis, tanpa cookie)? | Fotografer ingin tahu efek promosi Instagram. | Opsional, aktif per klien. | Tidak dipasang; sediakan slot token di config. |
| Q15 | **Kredit pembuat**: perlu tulisan "Website oleh <brand owner>" dengan tautan di footer? Boleh dimatikan pembeli? | Sarana pemasaran owner, tetapi sebagian pembeli tidak suka. | Diatur di config (bukan di CMS), sesuai paket. | Field `credit` di `client.config.json`, kosong. |
| Q17 | **Kebutuhan HRD**: owner menyebut HRD sebagai pengunjung (memakai laptop). Perlukah tombol **unduh CV** (PDF) dan/atau daftar **pengalaman/klien** (misalnya studio, brand, media yang pernah dikerjakan)? | Bila pembeli memakai situs untuk melamar kerja, HRD mencari CV dan rekam jejak, bukan paket harga. WP01 sudah punya fitur CV. | Tombol CV (dari WP01, PDF diunggah lewat CMS) di Hero dan Kontak, plus daftar klien/brand singkat di Tentang; keduanya bisa dimatikan. | Tombol CV dengan toggle `meta.cv.visible` (default mati) memakai ulang kode CV WP01; daftar klien tidak dibangun. |
| Q16 | **Identitas produk dan persona demo**: nama template, nama fotografer fiktif untuk demo, kota, dan jenis fotografi yang ditonjolkan (wedding, street, atau komersial)? | Menentukan copy demo, seri demo, dan foto yang harus disiapkan owner. | Persona fiktif pria Indonesia dengan seri Wedding, Portrait, Street, Commercial. | Nama "Raka Pradipta" di dokumen ini hanya placeholder; builder memakai placeholder yang jelas fiktif sampai owner memutuskan. |

---

### 14.2 Spesifikasi teknis foto awal (Q6)

| Slot | Jumlah | Rasio | Isi yang disarankan |
|---|---|---|---|
| Hero | 1 | 3:2 lanskap | Momen pernikahan yang lebar (misalnya pasangan di gedung atau taman saat senja), dengan area tenang di kiri bawah untuk nama besar |
| Potret fotografer (Tentang) | 1 | 4:5 potret | Persona "Raka" memegang kamera, cahaya alami |
| Wedding | 6 | 3:2 lanskap | Akad, detail cincin atau tangan, siger/kebaya/beskap, keluarga, resepsi, candid tamu |
| Portrait | 6 | 4:5 potret | Potret profil kerja, keluarga, musisi lokal; studio dan luar ruang |
| Street | 6 | 3:2 lanskap | Jalanan Bandung pagi, pasar, pedagang, orang bekerja |
| Commercial | 6 | berselang 3:2 dan 4:5 | Produk, interior kafe, fesyen, katalog UMKM |

- **Resolusi:** sisi panjang ≥ 2400 px (upscale bila perlu). JPEG kualitas tinggi atau PNG.
- **Konsistensi:** warna alami yang sedikit hangat dan agak gelap (cocok dengan latar charcoal), tidak jenuh, tanpa tampilan HDR atau neon. Satu "gaya fotografer" untuk semua foto.
- **Hindari:** teks, logo, atau watermark di foto (bertabrakan dengan teks situs).
- **Konteks:** Indonesia, khususnya Bandung dan adat Sunda atau Jawa untuk wedding.
- **Dipakai di:** prototipe dan pengembangan, serta foto awal setiap situs klien sampai diganti klien (tidak ada situs demo).
- **Penyerahan:** taruh di `demo-source/` di root repo (di-gitignore; hanya varian hasil proses yang di-commit), dengan nama `hero.jpg`, `about.jpg`, `wedding-01.jpg` … `commercial-06.jpg`. Skrip `make-demo.mjs` diperluas di awal Plan 2: bila `demo-source/` berisi foto, ia membuat 3 varian WebP dan warna dominan dari foto itu, bila tidak, tetap membuat placeholder.
- **Ukuran repo:** foto asli menaikkan `public/images/demo/` dari sekitar 0,8 MB menjadi sekitar 15–25 MB per repo klien. Batas 6 MB di Plan 1 Task 4 diganti menjadi ≤ 30 MB, dengan target lg ≤ 900 KB per foto.
- **Asal dan lisensi foto** adalah urusan owner dan klien (keputusan owner 2026-12-09). Usulan catatan otomatis di footer **ditolak**.

## 15. Yang diserahkan ke builder

**Builder boleh memutuskan:**
- Struktur komponen, nama file, dan state management (dianjurkan mempertahankan pola WP01).
- Font konkret dalam batasan §8.2, dan hex preset selama lolos test kontras.
- Durasi, easing, dan stagger persis dalam rentang §9.
- Implementasi curtain (overlay transform atau clip-path), deteksi dukungan encode WebP, dan Web Worker untuk kompresi.
- Pustaka drag-drop admin, selama mendukung sentuh dan keyboard dan hanya masuk chunk admin.
- Memakai `@cloudflare/vite-plugin` atau `wrangler dev` untuk dev lokal, dan struktur modul skema bersama.
- Struktur skrip deploy (satu file atau beberapa), format output, dan cara mencapai idempotensi.
- Tata letak admin, selama semua layar di §10.3 ada dan bisa dipakai di lebar 360 px.
- Copy demo (Bahasa Indonesia, percaya diri, singkat), menunggu persona dari §14 Q16.
- Rencana test. Minimal: unit test (skema, migrasi, kontras, validator upload); Playwright (render publik, reduced motion, alur admin dari login sampai simpan dengan R2 lokal, fixture konten maksimum dan minimum); Lighthouse di deployment uji.
- Upgrade dependensi lain (Vite, Tailwind minor) tidak termasuk scope kecuali dibutuhkan.

**Builder tidak boleh memutuskan:**
- Hal berlabel [OWNER].
- Jawaban pertanyaan di §14. Pakai default sementara dan buat mudah diubah.
- Menambahkan page builder, color picker bebas, atau pemilih font.
- Menghapus fallback reduced motion atau tombol pause marquee.

**Urutan kerja yang disarankan** [REKOMENDASI]:
1. Salin WP01 ke WP02, buang `functions/` (runtime Worker), buang fitur dan persona WP01, pangkas `run_worker_first`, hapus passcode default.
2. Buat modul skema bersama, migrasi, dan endpoint (content, upload multipart, reset, history, media) dengan R2 lokal.
3. Bangun halaman publik statis tanpa efek: semua bagian, responsif, konten inline, srcset, auto-hide.
4. Tambahkan efek satu per satu, masing-masing lengkap dengan fallback mobile dan reduced motion: preloader, split text, curtain, parallax, Karya pinned, marquee, magnetic, grain, counter.
5. Bangun layar CMS dan pipeline upload.
6. Buat skrip `client:new`, `client:update`, `clients:update-all`, dan lainnya; uji dengan 3 klien percobaan.
7. Jalankan kriteria penerimaan §13, termasuk uji tugas pengguna.

---

## 16. Risiko utama & mitigasi

| Risiko | Mitigasi |
|---|---|
| Preloader menunda LCP | Hero dirender di bawah preloader sejak awal, preload foto hero dari Worker, batas maksimum intro 2,5 s, diukur di §13. |
| Pin + Lenis + resize address bar di mobile menyebabkan lompatan | Tidak ada pin di mobile/sentuh; `ignoreMobileResize`; ukuran kartu dari data konten. |
| HP kehabisan memori saat mengompres foto besar | 1 file sekaligus di HP, batas dimensi 12.000 px, Web Worker + OffscreenCanvas. |
| Safari tidak bisa encode WebP | Deteksi tipe hasil `toBlob`, fallback ke JPEG. |
| Kuota Free (100.000 request/hari dibagi semua klien) habis dan semua situs mati bersamaan | Worker hanya di rute yang perlu; foto klien ber-domain langsung dari R2 (`img.` subdomain); lazy load; `clients:usage`; pindah ke Paid saat rata-rata > 50.000/hari (§5.1). |
| Deploy ganda atau saling timpa antara `wrangler deploy` dan Workers Builds | `wrangler deploy` hanya sekali saat `client:new`; setelahnya semua deploy lewat push (§12.1). |
| Registrar my.id tidak mengizinkan nameserver ke Cloudflare | Klien tetap di `workers.dev`; builder memverifikasi sebelum menjanjikan domain ke pembeli (§12.2). |
| Repo klien menyimpang dari template | Aturan tanpa perubahan kode di repo klien, remote `upstream`, versi template tampil di admin, `clients:update-all`. |
| Foto yatim menumpuk di R2 | Layar "Bersihkan foto tak terpakai", batas foto per klien. |
| Konten lama rusak setelah update | `schemaVersion` dan migrasi yang diuji dengan fixture konten lama, serta riwayat simpan. |
| Pembeli menghapus atau merusak konten tanpa sengaja | Riwayat 20 versi, konfirmasi aksi destruktif, draft lokal yang bisa dipulihkan. |
