# Desain CMS WP02: semua bagian bisa diedit, untuk pencari kerja

Tanggal: 2026-12-11. Status: disetujui owner 2026-12-11.
Spesifikasi induk: [2026-12-09-wp02-fotografer-portfolio-design.md](2026-12-09-wp02-fotografer-portfolio-design.md) §10 (CMS), §11 (API).
Bagian Experience dan Education: [2026-12-11-wp02-experience-education.md](2026-12-11-wp02-experience-education.md).

## 1. Tujuan dan alasan

WP02 akan dijual ke **pencari kerja** yang butuh situs portofolio berbentuk CV untuk dilihat HR dan rekruter, seperti situs owner sendiri. Ini menggantikan rencana awal (template untuk fotografer) dan keputusan sementara "tidak dijual".

Owner (2026-12-11): "semua yg ada di setiap section seperti teks dan foto bahkan deskripsi pekerjaan dan riwayat pendidikan, mulai dari hero sampai footer bisa di edit di CMS", dan mengubahnya harus **mudah**. Pembeli bukan orang IT.

Saat ini bagian server CMS sudah lengkap (Plan 1): login, simpan dengan validasi dan ETag, riwayat, unggah foto, daftar dan hapus media, reset. Yang belum ada adalah **layar admin**: `/admin` hanya menampilkan "Panel admin sedang disiapkan." Isi situs sekarang diubah lewat `scripts/demo-content.mjs` dan `npm run demo:build`.

## 2. Pengguna dan cara situs sampai ke pembeli

- **Pembeli** (pencari kerja): login ke `/admin` dengan passcode, lalu mengubah isi situsnya sendiri. Dianggap paling sering memakai HP.
- **Owner**: memasang situs untuk tiap pembeli (Worker, bucket R2, secret, isi awal dari CV pembeli), mengikuti alur per klien di spesifikasi induk §12. Pembeli tidak men-deploy sendiri.
  Ini usulan Claude (pilihan A) yang tidak dikoreksi owner. Akibatnya, CMS cukup fokus pada mengedit. Tidak perlu wizard pemasangan atau panduan Cloudflare untuk pembeli.
- **Isi bawaan repo tetap data owner** (owner, 2026-12-11: "data situs masih menggunakan semua data saya, tidak ada masalah"). `public/content.json` dan `scripts/demo-content.mjs` tetap berisi data M. Rio Rivalda. Tidak perlu persona netral untuk dijual; situs pembeli mendapat isi awalnya sendiri saat dipasang. Kontak pribadi owner tetap placeholder di repo (§8).

## 3. Sasaran, bukan sasaran, anti-sasaran

**Sasaran**
- Setiap field di `PortfolioContent` (`shared/schema/types.ts`) punya tepat satu tempat untuk diedit di CMS, dari Hero sampai Footer. Ini termasuk teks, foto, tautan, daftar pekerjaan beserta tugasnya, dan riwayat pendidikan beserta sorotannya.
- Mengedit terasa mudah bagi orang awam, nyaman di HP lebar 360 px, dan tetap enak di laptop.
- Hasil edit bisa dilihat dulu lewat Pratinjau sebelum disimpan.

**Bukan sasaran**
- Kontrol tata letak, urutan bagian halaman, warna bebas (hex), atau font. Tetap seperti spesifikasi induk §10.1.
- Mengedit label tombol bawaan satu per satu ("Tutup", "Lihat semua", "Lulus", "Sedang berjalan", "Kembali ke atas", dan sebagainya). Label ini tetap dari kamus `uiText` sesuai `meta.lang` (id/en). Pembeli memilih bahasa situs, bukan mengetik label.
- Mengedit langsung dengan mengklik teks di halaman, atau pratinjau langsung di samping formulir (pendekatan 2 dan 3, lihat §4).
- Mengunggah file CV (PDF) ke server. CV tetap berupa tautan (`meta.cv.url`, misalnya Google Drive). Keputusan Claude; bisa dibuka lagi bila owner meminta.
- Wizard pemasangan dan deploy oleh pembeli.

**Anti-sasaran** (gagal walau secara teknis berjalan)
- Ada teks atau foto yang tampil di situs tetapi tidak bisa diubah dari CMS.
- Pembeli kehilangan ketikan karena sesi habis, tab tertutup, atau validasi gagal.
- Pembeli bisa merusak desain lewat CMS (anti-goal induk §13.4).
- Chunk admin ikut membebani halaman publik. Admin tetap lazy-loaded, dan pustaka tambahan hanya masuk chunk admin.

## 4. Pendekatan

| # | Pendekatan | Untung | Rugi |
|---|---|---|---|
| 1 | **Formulir per bagian + tombol Pratinjau** | Paling nyaman di HP, risiko kecil, sudah dirancang di spesifikasi induk §10.3 | Hasil baru terlihat setelah menekan Pratinjau |
| 2 | Formulir dengan pratinjau langsung di sampingnya | Di laptop hasil terlihat sambil mengetik | Di HP harus bergantian dengan formulir; pekerjaan kira-kira sepertiga lebih besar |
| 3 | Klik langsung teks di halaman | Terasa paling langsung untuk teks pendek | Bertabrakan dengan animasi (hero menempel, galeri berjalan); bagian tersembunyi tidak bisa diklik; daftar dan urutan tetap butuh formulir. Dicoret |

**Dipilih owner: 1.**

## 5. Layar

Navigasi dan perilaku umum mengikuti spesifikasi induk §10.3:
- navigasi kiri di desktop, panel (sheet) di HP;
- header dengan status simpan, **Pratinjau**, **Simpan**, **Lihat situs**, **Keluar**;
- aksen hanya di tombol Simpan; tanpa emoji;
- teks kosong dan error menyebut penyebab dan langkah berikutnya.

Bahasa UI admin: Inggris (keputusan pemilik 2026-12-12, menggantikan keputusan awal "Indonesia"). Semua label, bantuan, tombol, pesan error Worker API, dan pesan validator/migrasi berbahasa Inggris; tidak ada campuran bahasa di layar admin. Bahasa situs publik tetap dipilih lewat `meta.lang`.

Daftar layar di bawah menggantikan tabel §10.3. Kolom "Field" menyebut bagian dari `PortfolioContent` yang diedit di layar itu.

| # | Layar | Field | Catatan |
|---|---|---|---|
| 1 | Masuk | (auth) | Seperti §10.3 no. 1 |
| 2 | Beranda | (ringkasan) | **Daftar tugas berikutnya** untuk pencari kerja: foto placeholder yang masih dipakai, tautan CV kosong, kontak kosong, foto tanpa alt, bagian tersembunyi beserta alasannya (§10.6), waktu terakhir disimpan, tombol pintas ke layar terkait |
| 3 | Identitas & SEO | `meta.fullName`, `brand`, `location`, `lang`, `siteTitle`, `siteDescription`, `ogPhotoId`, `siteUrl` | Pratinjau kartu share WhatsApp/Facebook seperti §10.3 no. 3 |
| 4 | Tampilan | `theme.accent`, `theme.grain`, `intro.enabled`, semua `*.visible` | Preset aksen §10.5; daftar semua bagian dengan toggle tampil §10.6 |
| 5 | Hero | `hero.*` (foto + titik fokus, eyebrow, nama 2 baris, tagline, dua CTA, cornerLabel, `socials`, `cardRole`), `meta.cv` | Tautan CV diedit di sini karena tombol CV ada di Hero. Teks bantuan untuk `cardRole`: kosong berarti memakai jabatan terbaru dari Experience. Teks bantuan untuk `socials`: daftarnya diambil dari layar Kontak |
| 6 | Tentang | `about.*` | Paragraf 1–3, potret + titik fokus (dipakai juga di kartu lanyard desktop), stat 0–4 |
| 7 | Experience | `experience.*` | Lihat §6 |
| 8 | Education | `education.*` | Lihat §6 |
| 9 | Karya | `work.*` | Seperti §10.3 no. 7 |
| 10 | Foto | `photos` | Library seperti §10.3 no. 8; unggah §10.4 |
| 11 | Galeri | `gallery.*`, `photos[].inMarquee` | Seperti §10.3 no. 9 |
| 12 | Layanan | `services.*` | Seperti §10.3 no. 10 |
| 13 | Kontak | `contact.*` | Seperti §10.3 no. 11, ditambah `linkedinUrl`, `websiteUrl`, `websitePendingText` |
| 14 | Navbar & Footer | `meta.contactButton`, `meta.footerText`, `meta.showFooterAdminLink`, `meta.adminLinkLabel` | Layar terpisah supaya "sampai footer" mudah ditemukan |
| 15 | Cadangan & Reset | (riwayat, media) | §10.7 dan §10.8. Reset mengembalikan ke **isi awal pembeli** (`cms/starter.json`, perilaku `worker/routes/reset.ts`), bukan ke persona owner |
| 16 | Panduan | (bantuan) | Langkah singkat untuk pencari kerja: ganti foto hero dan potret, isi Experience, isi Education, isi tautan CV dan kontak, simpan, cek di HP. Prioritas: Sebaiknya |

**Aturan cakupan.** Satu tabel di kode memetakan setiap jalur field `PortfolioContent` ke layarnya. Sebuah tes membandingkan tabel itu dengan field di skema: field baru tanpa layar membuat tes gagal. Inilah cara anti-sasaran pertama dijaga.

## 6. Experience dan Education

- Daftar entri tampil **sesuai urutan di halaman publik** (`sortByRecency` di `src/lib/timeline.ts`). Tidak ada drag-drop atau naik/turun, karena urutan mengikuti tanggal.
- Tambah, ubah, dan hapus entri (hapus dengan konfirmasi). Batas jumlah dari `LIMITS`: Experience 12, Education 6, tugas 8 per entri, sorotan 6 per entri.
- Ubah entri Experience: jenis (Kerja/Organisasi), organisasi, lokasi, jabatan, mulai dan selesai (bulan dan tahun, format simpan `YYYY-MM`), centang "Masih berjalan" yang mengosongkan `end`, daftar tugas (tambah, hapus, naik/turun karena urutannya bermakna), `workLink`, dan logo (pilih dari library atau unggah; boleh kosong).
- Ubah entri Education: institusi, lokasi, gelar, mulai dan selesai (dengan "Masih berjalan"), `milestone`, daftar sorotan (dengan naik/turun), dan logo.
- Durasi dan status ("Lulus", "Sedang berjalan") **tidak diedit**: dihitung dari tanggal, sama seperti di halaman publik. Formulir menampilkan hasil hitungannya sebagai teks bantuan, misalnya "1 thn 4 bln".
- Id entri dibuat otomatis oleh CMS dan tidak pernah tampil.

## 7. Perilaku umum

Semuanya mengikuti spesifikasi induk, tanpa perubahan:
- **Draft** dicadangkan ke `localStorage`, dengan tawaran pemulihan (§10.3 "Perilaku umum").
- **Simpan** dengan ETag; 409 menghasilkan "Konten diubah di tempat lain. Muat ulang?". Sesi habis meminta passcode lewat dialog tanpa membuang draft.
- **Konfirmasi** untuk aksi destruktif; reset harus mengetik `RESET`.
- **Validasi klien** memakai `validateContent` yang sama dengan server (`shared/schema/validate.ts`). Pesan error ditampilkan di field yang bermasalah, bukan hanya di atas halaman.
- **Penghitung karakter** pada setiap field teks yang punya batas.
- **Foto dirujuk lewat id.** Foto yang masih dipakai (Hero, potret, logo, cover, OG) tidak bisa dihapus, dengan pesan yang menyebut tempat pemakaiannya.

**Pratinjau (pekerjaan baru di halaman publik).** Halaman publik belum mendukung pratinjau. Tombol Pratinjau menyimpan draft ke `sessionStorage` dan membuka `/?preview=1` di tab baru. Di mode itu halaman publik merender draft (setelah lolos `validateContent`, dengan `migrate` bila perlu) dan menampilkan banner "Pratinjau: belum disimpan". Tanpa `preview=1`, atau bila draft tidak ada atau tidak valid, halaman merender konten biasa. Mode pratinjau tidak boleh mengubah `sessionStorage` intro, supaya pengunjung berikutnya tidak terpengaruh.

## 8. Batasan

- Stack yang ada: React 19, Vite 8, TypeScript strict, Tailwind v4, Worker + R2. Admin di-lazy-load dari `src/App.tsx` (`isAdminPath`).
- CSP produksi berlaku juga untuk admin (`script-src 'self'`, `img-src 'self' data: blob:`, `connect-src 'self'`).
- Tidak ada passcode default di kode, seed, atau bundle (§10.9).
- HP adalah perangkat utama: semua layar, termasuk unggah, titik fokus, dan urutan, harus nyaman di 360 px (§10.1).
- Kontak pribadi owner di seed tetap placeholder (WA `6281200000000`, email kosong). Repo publik.

## 9. Keputusan setelah tinjauan pembangun

Owner menyetujui dokumen ini pada 2026-12-11. Keputusan di bawah diambil Claude setelah tinjauan pembangun, dan tidak mengubah apa yang dibangun.

1. **Favicon** (`public/favicon.svg`) masih berisi huruf "NK" dan warna tetap, padahal tampil di tab browser. Keputusan: Worker membuat favicon SVG dari inisial `meta.fullName` (maksimal 2 huruf) dengan warna aksen `theme.accent`. Tidak ada field baru, jadi tidak perlu `schemaVersion` 2. Aturan cakupan menganggap favicon tercakup lewat `meta.fullName` dan `theme.accent`. Layar Identitas & SEO menampilkan pratinjau kecil favicon itu.
2. **Teks halaman error** (`src/components/ErrorBoundary.tsx`, "Terjadi kesalahan") selalu berbahasa Indonesia. Keputusan: ambil dari kamus `uiText` sesuai `meta.lang`, bila konten sudah terbaca.
3. **"Tepat satu tempat"** berarti satu **layar utama** per field. Layar lain boleh ikut menampilkan kontrol yang sama bila wajar:
   - `visible` di Tampilan dan di layar bagiannya;
   - titik fokus foto di Hero, Tentang, dan Foto (titik fokus milik foto, jadi berlaku di semua tempat foto itu dipakai);
   - `inMarquee` di Galeri dan Foto;
   - `seriesId` di Karya dan Foto.

   Tabel cakupan mencatat layar utamanya. Tesnya hanya memastikan tidak ada field tanpa layar utama.
4. **Foto placeholder** di Beranda hanya foto yang memang dibuat `scripts/make-demo.mjs` dari SVG placeholder. Foto asli di `/images/demo/` tidak termasuk. Keputusan: `make-demo` menulis daftar id placeholder (misalnya `public/images/demo/placeholders.json`), dan Beranda membacanya. Tidak ada field baru di skema.
5. **Kontak bantuan di layar Masuk** sudah tersedia: variabel Worker `SUPPORT_CONTACT` (`wrangler.toml`, kosong di repo), dikirim lewat `/api/cms/status` (`supportContact`). Nilainya diisi saat situs pembeli dipasang, tidak di-commit. Bila kosong, layar Masuk menampilkan "Lupa passcode? Hubungi orang yang memasang situs ini." tanpa kontak.

## 10. Yang diserahkan ke builder

- Struktur komponen admin, state management draft, dan pembagian file.
- Pustaka drag-drop untuk Karya, Foto, dan Galeri, atau cukup tombol naik/turun (§10.3 menyarankan `@dnd-kit`; hanya di chunk admin).
- Bentuk persis kontrol bulan-tahun, selama menyimpan `YYYY-MM` dan nyaman di HP.
- Urutan pengerjaan layar. Saran: Masuk, kerangka (navigasi, draft, Simpan), Hero, Tentang, Experience, Education, Kontak, Navbar & Footer, Pratinjau, baru sisanya.
- Isi kalimat Panduan dan teks bantuan, mengikuti aturan antislop (tanpa em dash, tanpa klaim karangan).
