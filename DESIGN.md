# DESIGN.md: arah desain WP02

Acuan wajib bagi setiap agen yang membangun UI di Plan 2–4. Isinya keputusan yang **sudah disetujui owner** (2026-12-09) dari PRD §8–§10, hasil `/ui-ux-pro-max`, dan filter antislop (mode DURING). Setiap pilihan disertai alasan satu baris. Kalau ada yang bentrok dengan PRD, ikuti file ini, lalu catat bentrokannya ke owner.

PRD: `docs/superpowers/specs/2026-12-09-wp02-fotografer-portfolio-design.md`

---

## 1. Design Read

Portofolio satu halaman untuk dua jenis pembaca: HRD/klien korporat (laptop) dan calon klien foto (HP). Bahasa visualnya editorial gelap bergaya lembar kontak film.

| Dial | Nilai | Artinya di WP02 |
|---|---|---|
| ENERGY | 3 | Tenang dan berat, tidak ramai. Foto yang membawa energi. |
| RHYTHM | 3 | Setiap bagian punya komposisi sendiri, dan tidak ada dua bagian berurutan yang polanya sama. |
| MOTION | 3 (maks) | Gerak terikat scroll di setiap bagian, sesuai tuntutan owner bahwa efeknya harus terasa. |

**Motif identitas:** lembar kontak film, yaitu nomor frame mono, tanda crop di sudut foto, label gaya EXIF ("35MM · F/1.8") dan garis tipis. Dipakai secukupnya, sebagai bumbu, bukan di setiap elemen.

**Uji akhir:** kalau nama dan foto diganti, halaman ini tetap harus terasa sebagai lembar kontak milik seorang fotografer, bukan template portofolio.

## 2. Tema dan warna

**Gelap tetap, tanpa toggle terang/gelap.** Alasan: latar gelap membuat foto menonjol, seperti kamar gelap, dan ini keputusan fungsional untuk produk yang isinya foto.

| Token | Nilai | Pemakaian |
|---|---|---|
| `--bg` | `#0E0E0E` | latar utama (bukan `#000`, agar foto tidak "bolong") |
| `--bg-2` | `#151515` | latar bagian yang perlu dipisah |
| `--surface` | `#1C1C1C` | panel, viewer, CMS |
| `--line` | `#2A2A2A` | garis tipis dan border |
| `--text` | `#ECE8E1` | teks utama (putih hangat, lebih ramah ke foto daripada `#FFF`) |
| `--muted` | `#9B968E` | teks sekunder dan label mono |
| `--accent` | dari preset | lihat aturan aksen di bawah |
| `--on-accent` | `#0E0E0E` | teks di atas tombol aksen |

Preset aksen: `tungsten` `#E8A33D` (default), `safelight` `#FF5A3C`, `olive` `#A3B15A`, `steel` `#7FA7C9`, `bone` `#D9CBB0`. Setiap preset wajib lolos kontras ≥ 4,5:1 terhadap `--bg` dan `--bg-2`, dan ini diuji unit test.

**Aturan aksen: hanya dua momen.**
1. Tombol utama (WhatsApp / "Hubungi").
2. Penanda progres: garis preloader, progres trek Karya, odometer nomor bagian (efek D).

Alasan: aksen yang muncul di mana-mana berhenti menjadi aksen. Angka statistik, hover judul, border paket, link, dan ring fokus **tidak** memakai aksen. Angka statistik memakai `--text` berukuran besar.

**Ring fokus:** `2px solid var(--text)` dengan offset 2–3 px. Alasan: selalu terlihat di latar gelap dan tidak "mencuri" aksen.

## 3. Tipografi

| Peran | Font | Alasan |
|---|---|---|
| Display (nama hero, judul bagian, angka) | **Archivo** variable, sumbu `wdth` sempit (≈ 62–75) dan `wght` 800–900, huruf kapital, tracking sedikit rapat | Satu keluarga dengan sumbu lebar memberi judul condensed tebal sekaligus teks isi yang normal. Hasilnya lebih menyatu dan lebih ringan daripada dua keluarga terpisah. |
| Body | **Archivo** `wdth` 100, `wght` 400/500, 16–18 px, line-height 1,55–1,65 | Satu file dengan display, dan nyaman dibaca di HP. |
| Label kecil | **JetBrains Mono** 400/500, 11–13 px, huruf kapital, tracking ≈ 0,06–0,08em | Angka tabular dan digit yang jelas untuk nomor frame, label EXIF dan penghitung. Ini motif lembar kontak, bukan gaya terminal, jadi **tidak pernah** dipakai untuk judul. |

- Cadangan bila total woff2 > 120 KB: **Barlow Condensed + Barlow** (+ JetBrains Mono). Ukur di prototipe Plan 2.
- Semua font OFL dan self-host, `font-display: swap`, dengan fallback metric (`size-adjust`) agar tidak ada CLS.
- Nama hero memenuhi ≥ 85% lebar viewport di desktop (auto-fit). Judul bagian desktop ≥ 8vw, dibatasi `clamp()`.
- Ditolak: **Inter** (hasil pertama database, paling "template"), **Space Grotesk** (terlalu sering dipakai di desain buatan AI), **Anton/Oswald** (diganti Archivo karena satu keluarga lebih ringan).

## 4. Bentuk, tekstur, kedalaman

- **Sudut 0–2 px** di semua elemen. Alasan: tepi tajam seperti cetakan foto. Satu-satunya pengecualian adalah foto hero yang membulat sedikit saat efek A berjalan, karena itu bagian dari gerak.
- **Tanpa shadow.** Kedalaman hanya dari beda warna permukaan (`--bg` → `--surface`). Alasan: shadow lembut ala SaaS bertentangan dengan karakter cetak.
- **Tanpa** glassmorphism (termasuk navbar: latarnya `--bg` 92% solid, tanpa `backdrop-filter` di perangkat apa pun), gradasi warna-warni, glow, grid latar, atau orb. Satu-satunya gradasi adalah scrim hitam di bawah foto hero, yang fungsinya menjaga teks terbaca.
- **Film grain statis**: satu lapisan `position: fixed`, tile ≤ 15 KB, opacity 0,05–0,08, **tidak bergetar** di perangkat apa pun. Alasan: grain bagian dari identitas film, tapi grain bergetar adalah gerak dekoratif tanpa henti yang juga memakan CPU. Grain tidak tampil di atas lightbox atau viewer.
- **Badge/pill:** tidak ada. Label di atas nama hero ("Fotografer wedding & potret, Bandung") adalah **teks mono biasa**. Ia dipertahankan karena memuat informasi yang tidak ada di nama.
- **Ikon:** hanya ikon UI fungsional (menu, tutup, panah viewer, play/pause, WA/IG/email). Set-nya SVG inline sendiri (turunan `Icons.tsx` WP01), stroke 1,5 px dengan ujung dan sambungan siku (`stroke-linecap: square`, `stroke-linejoin: miter`). Alasan: sudut tajam yang sama dengan bentuk elemen lain, jadi tidak mengimpor `lucide-react` atau pustaka ikon bulat lain. Tanpa ikon dekoratif dan **tanpa emoji** di UI publik maupun CMS.
- **Titik status:** tidak ada. Label ketersediaan ("Menerima jadwal 2027") cukup berupa teks mono, tanpa titik hijau berdenyut.
- **Panah di tombol:** hanya bila menunjuk arah nyata (misalnya "Geser" di carousel, navigasi viewer). Tidak dipasang sebagai hiasan di setiap CTA.

## 5. Pola halaman dan komposisi per bagian

**Pola:** *scroll storytelling* + *horizontal journey*. Preloader adalah pembuka, setiap bagian adalah satu "bab", Karya adalah trek horizontal, dan Kontak adalah puncaknya. Gaya: editorial majalah, yaitu grid asimetris, keterangan foto bergaya figcaption, dan garis pemisah tipis.

| Bagian | Komposisi | Gerak utama (desktop) |
|---|---|---|
| Preloader | Layar penuh, counter raksasa di kiri bawah, label mono di kiri atas | Counter 000 → 100, layar terbelah atas/bawah |
| Hero | Foto full-bleed, teks di kiri bawah, nama raksasa | Efek A: pin, foto mengecil dan menggelap, Tentang naik menutupinya |
| Tentang | Asimetris: potret 5/12 kiri, teks 7/12, stat satu baris | Curtain reveal, parallax di dalam bingkai, stat counter |
| Karya | Pinned horizontal track, kartu bernomor frame, **CTA kecil di ujung trek** menuju Galeri | Trek horizontal + parallax cards + efek C (tilt dan label "LIHAT") + efek F |
| Galeri | Marquee full-bleed 2–3 baris berlawanan arah, tinggi tetap, rasio asli | Efek B: baris miring dan melaju mengikuti kecepatan scroll |
| Layanan | **Daftar harga editorial**: baris nama paket, harga, isi paket, dipisah garis tipis, kolom sempit rata kiri | Split judul, baris masuk bergiliran. Tanpa kartu. |
| Kontak | Judul raksasa, tombol WA besar, IG dan email sebagai teks besar bergaris bawah | Efek E: judul dari outline menjadi penuh, magnetic |
| Footer | Satu baris: nama, ©tahun, menu ringkas, "Kembali ke atas", catatan demo | Tidak ada |

- Tidak ada bagian berpola "judul di tengah + grid kartu seragam". Pengecualian lama untuk Layanan **dihapus**.
- Layanan: jumlah paket mengikuti layanan yang benar-benar dijual (1–4), tidak dipaksa tiga. Label sorotan ("Paling dipilih") tersedia sebagai opsi CMS, tetapi **mati di demo**. Alasan: sorotan di paket tengah adalah pola template yang paling dikenali. Pembeli boleh menyalakannya bila memang ada paket yang paling sering dipesan.
- **Navigasi dan CTA tidak pernah buntu.** Menu navbar hanya memuat bagian yang tampil. CTA yang bagian tujuannya disembunyikan ikut disembunyikan (contoh: CTA ujung trek Karya hilang bila Galeri disembunyikan; "Lihat karya" di hero hilang bila Karya disembunyikan). Pengecualian: CTA kontak punya urutan cadangan WhatsApp → email → `#contact`.
- Spacing memakai skala 4 px (4, 8, 12, 16, 24, 32, 48, 64, 96, 128, 160). Padding vertikal bagian **berbeda-beda** sesuai komposisi, tidak satu nilai untuk semua.

## 6. Gerak

Prinsip PRD §8.4 tetap berlaku: foto selalu menang, reveal sekali saja, gerak berulang hanya `transform`/`opacity`, easing berat (`power4.out`, `expo.inOut`) tanpa bounce, satu `gsap.matchMedia()` per komponen (desktop penuh / mobile ringan / reduced motion), dan semuanya dibersihkan saat unmount.

Aturan tambahan:

1. **Satu gerak utama per bagian** (kolom "Gerak utama" di §5). Elemen pendukung tenang: muncul sekali atau diam. Alasan: bila semua bergerak, tidak ada yang jadi pusat perhatian.
2. **Tidak ada gerak tanpa henti tanpa pemicu.** Indikator "SCROLL" berhenti setelah scroll pertama. Grain statis. Marquee tetap berjalan karena itu fungsinya, dan tombol pause-nya wajib terlihat.
3. **Magnetic maksimal 2 elemen per layar:** tombol WhatsApp dan tautan Instagram di Kontak. Email dan tombol lain tidak. Alasan: bila semuanya magnetic, tidak ada lagi yang terasa istimewa.
4. **Split text hanya untuk judul ≤ 8 kata** dan nama hero. Tidak untuk paragraf. Alasan: paragraf yang muncul per baris memperlambat pembaca.
5. **Mobile memakai versi ringan**, dengan amplitudo sekitar setengah desktop. Parallax kartu Karya tetap ada di HP (permintaan owner).
6. **Reduced motion:** semuanya statis dan tampil dalam keadaan akhir.

Efek khas yang disetujui: A (hero tertutup tirai), B (galeri bereaksi pada kecepatan scroll), C (tilt dan label "LIHAT" di kartu Karya), D (nomor bagian odometer), E (judul Kontak dari outline menjadi penuh), F (**foto kartu Karya membesar mulus menjadi viewer seri** dengan GSAP Flip, bukan popup yang muncul tiba-tiba). Detail teknis ada di PRD §8.5, §9 dan Plan 3.

Ditolak dari database: filter sepia, VHS dan light leak (warna foto fotografer tidak boleh diubah), serta brutalism tanpa transisi (bertentangan dengan target efek yang terasa).

## 7. Aksesibilitas, keadaan, dan performa

- Lebar minimum 360 px tanpa overflow horizontal, kecuali carousel Karya dan marquee yang memang horizontal.
- Skip link adalah elemen fokus pertama. Ring fokus mengikuti §2 dan tidak pernah dihapus.
- **Trek Karya yang di-pin wajib bisa dipakai dengan keyboard:** saat Tab memfokuskan kartu yang berada di luar layar, halaman digulir ke posisi trek yang memperlihatkan kartu itu. Tanpa ini, fokus "hilang" ke luar layar.
- Kontras: teks ≥ 4,5:1 (`--muted` di atas `--bg` ≈ 6,6:1, di atas `--surface` ≈ 5,8:1). Target sentuh ≥ 44 px.
- Semua `<img>` punya `width`/`height` dari data konten (`w`/`h`) sehingga tidak ada pergeseran layout. Foto hero ada di HTML dengan `fetchpriority="high"`, tidak lazy.
- Foto yang belum atau gagal dimuat menampilkan warna dominannya dengan alt text tetap ada. Tidak ada spinner kosong di situs publik.
- Tidak ada skrip pihak ketiga yang memblokir render. Bila nanti ada analitik, wajib `defer`.

## 8. Teks (UI dan demo)

- Bahasa Indonesia yang wajar, dan di demo memakai sudut pandang orang pertama fotografer.
- **Tanpa em dash.** Pakai titik, koma, atau titik dua.
- CTA menyebut tindakan dan tujuannya: "Tanya jadwal di WhatsApp", "Lihat karya". Tidak memakai "Selengkapnya", "Mulai sekarang", atau "Jelajahi".
- Tanpa kata pemanis kosong ("abadikan momen terindahmu", "profesional dan berpengalaman") dan tanpa klaim yang tidak bisa dibuktikan.
- **Angka hanya yang nyata.** Situs demo boleh menampilkan statistik contoh karena footer-nya berbunyi "Situs demo: nama, foto, dan angka adalah contoh." Saat `client:new`, statistik dikosongkan dan bagian stat tersembunyi sampai pembeli mengisi angka aslinya.
- Sumber teks demo: `docs/superpowers/specs/2026-12-09-wp02-demo-copy.md` (dibuat setelah owner menyetujui draf).

## 9. CMS

- **Navigasi berkelompok**, bukan 13 baris datar:
  - *Halaman:* Hero, Tentang, Karya, Galeri, Layanan, Kontak
  - *Foto:* Library
  - *Situs:* Identitas & SEO, Tampilan
  - *Bantuan & Sistem:* Panduan, Cadangan & Reset

  Item aktif ditandai teks `--text` tebal dan garis 2 px di sisi kiri. Garis ini menandai keadaan nyata, bukan hiasan. Sidebar desktop tidak bisa diciutkan karena 11 tujuan masih muat. Di HP, navigasi menjadi panel (sheet) yang dibuka lewat tombol bertuliskan "Menu" dengan `aria-expanded`; Esc dan tombol tutup menutupnya, dan fokus kembali ke tombol pemicu.
- **Beranda adalah daftar tugas berikutnya**, misalnya "Masih ada 18 foto demo. Ganti dengan karyamu.", bukan deretan kartu statistik. Alasan: pembeli membuka CMS untuk tahu apa yang harus dikerjakan, bukan untuk membaca angka.
- **Placeholder jujur**: "Nama lengkap", "email@contoh.com". Tidak ada data palsu yang tampak seperti isian sungguhan.
- **Setiap keadaan kosong, memuat, dan error** menyebut penyebab dan langkah berikutnya, misalnya "Foto gagal diunggah karena lebih dari 50 MB. Ekspor ulang dengan ukuran lebih kecil, lalu coba lagi."
- Tampilan CMS memakai token yang sama (gelap, sudut tajam, tanpa shadow). Aksen hanya untuk tombol **Simpan**. Target sentuh ≥ 44 px, dan semua layar nyaman di lebar 360 px.

## 10. Gerbang sebelum serah terima

1. Prototipe "uji rasa" Plan 2 (Preloader, Hero efek A, Karya, Galeri efek B) disetujui owner di laptop dan HP.
2. Audit `/antislop-ui` dan Delivery Gate antislop lolos.
3. Penerimaan visual PRD §13.8 (perbandingan dengan WP01 oleh 3 orang).
