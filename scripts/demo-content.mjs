// Sumber seed demo: objek konten tanpa `photos` (daftar foto dibuat make-demo.mjs dari file yang dirender).
// Semua teks disalin apa adanya dari docs/superpowers/specs/2026-12-09-wp02-demo-copy.md (disetujui owner).
// Jangan ubah teks di sini tanpa memperbarui dokumen itu. Persona "Raka Pradipta" fiktif (PRD §14 Q16).

/** Harus sama dengan CURRENT_SCHEMA_VERSION di shared/schema/migrate.ts (dijaga tes seed lewat validateContent). */
const SCHEMA_VERSION = 1;

export const demoContent = {
  schemaVersion: SCHEMA_VERSION,
  meta: {
    lang: 'id',
    fullName: 'Raka Pradipta',
    location: 'Bandung, Indonesia',
    siteTitle: 'Raka Pradipta, fotografer wedding dan potret di Bandung',
    siteDescription:
      'Pernikahan dari persiapan pagi sampai lagu terakhir. Potret untuk orang yang biasanya kaku di depan kamera.',
    ogPhotoId: '',
    siteUrl: '',
    footerText: '© {year} Raka Pradipta. Situs demo: nama, foto, dan angka adalah contoh.',
    showFooterAdminLink: false,
    cv: { visible: false, url: '' },
  },
  theme: { accent: 'tungsten', grain: true },
  intro: { enabled: true },
  hero: {
    photoId: 'ph-demo-hero01',
    eyebrow: 'Fotografer wedding & potret, Bandung',
    // Huruf kapital lewat CSS, bukan di data, agar pembaca layar tidak mengejanya huruf per huruf.
    nameLine1: 'Raka',
    nameLine2: 'Pradipta',
    tagline:
      'Pernikahan dari persiapan pagi sampai lagu terakhir. Potret untuk orang yang biasanya kaku di depan kamera.',
    primaryCta: { label: 'Lihat karya', target: 'work' },
    secondaryCta: { label: 'Tanya jadwal', target: 'whatsapp', visible: true },
    cornerLabel: '',
  },
  about: {
    visible: true,
    label: 'Tentang',
    heading: 'Saya lebih banyak menunggu daripada mengarahkan',
    paragraphs: [
      'Saya mulai memotret di acara keluarga, lalu seorang teman meminta saya memotret pernikahannya. Sejak itu, sebagian besar akhir pekan saya habis di gedung, rumah, dan halaman belakang orang yang sedang menikah.',
      'Di hari-H saya datang sebelum perias selesai dan pulang setelah tamu terakhir. Saya membawa satu lensa lebar dan satu lensa panjang, supaya bisa dekat tanpa mengganggu. Semua foto saya edit sendiri.',
    ],
    portraitPhotoId: 'ph-demo-about01',
    // Statistik contoh: hanya boleh tampil bersama catatan demo di footer. Dikosongkan saat client:new.
    stats: [
      { id: 'st1', value: 250, suffix: '+', label: 'Pernikahan' },
      { id: 'st2', value: 9, suffix: ' th', label: 'Memotret' },
      { id: 'st3', value: 40, suffix: '+', label: 'Sesi potret per tahun' },
    ],
  },
  work: {
    visible: true,
    label: 'Karya',
    heading: 'Seri yang paling sering diminta',
    intro:
      'Setiap seri berisi foto dari beberapa acara dan sesi. Klik satu kartu untuk melihat semua fotonya dalam ukuran penuh.',
    // coverPhotoId '' = foto pertama seri.
    series: [
      {
        id: 'se-wedding',
        slug: 'wedding',
        title: 'Wedding',
        description: 'Akad, resepsi, dan jam-jam di antaranya. Kebanyakan di Bandung dan sekitarnya.',
        meta: '',
        coverPhotoId: '',
      },
      {
        id: 'se-portrait',
        slug: 'portrait',
        title: 'Portrait',
        description: 'Potret studio dan luar ruang untuk profil kerja, keluarga, dan musisi lokal.',
        meta: '',
        coverPhotoId: '',
      },
      {
        id: 'se-street',
        slug: 'street',
        title: 'Street',
        description: 'Jalanan Bandung pagi hari, pasar, dan orang yang sedang bekerja. Proyek pribadi.',
        meta: '',
        coverPhotoId: '',
      },
      {
        id: 'se-commercial',
        slug: 'commercial',
        title: 'Commercial',
        description: 'Produk dan ruang untuk kafe, brand fesyen, dan UMKM yang butuh foto katalog.',
        meta: '',
        coverPhotoId: '',
      },
    ],
  },
  gallery: {
    visible: true,
    label: 'Galeri',
    heading: 'Potongan dari semua seri',
    intro: 'Klik atau ketuk foto untuk melihat ukuran penuh.',
    rows: 3,
    speed: 'slow',
  },
  services: {
    visible: true,
    label: 'Layanan',
    heading: 'Paket dan harga',
    intro: 'Harga untuk area Bandung. Di luar kota ada biaya transport dan menginap sesuai lokasi.',
    // Tanpa paket yang disorot (keputusan owner 2026-12-09).
    packages: [
      {
        id: 'pk1',
        name: 'Akad atau pemberkatan',
        price: 'Mulai Rp3.500.000',
        description: '',
        features: ['4 jam liputan', '1 fotografer', 'semua foto terpilih diedit', 'galeri online'],
        highlighted: false,
        highlightLabel: '',
        ctaLabel: 'Tanya paket akad',
      },
      {
        id: 'pk2',
        name: 'Hari pernikahan penuh',
        price: 'Mulai Rp8.500.000',
        description: '',
        features: ['Sampai 10 jam', '2 fotografer', 'persiapan sampai resepsi', 'album cetak 30 halaman'],
        highlighted: false,
        highlightLabel: '',
        ctaLabel: 'Tanya paket penuh',
      },
      {
        id: 'pk3',
        name: 'Sesi potret',
        price: 'Mulai Rp1.200.000',
        description: '',
        features: ['1 jam', 'satu lokasi', '15 foto diedit'],
        highlighted: false,
        highlightLabel: '',
        ctaLabel: 'Tanya sesi potret',
      },
    ],
    note: '',
  },
  contact: {
    visible: true,
    label: 'Kontak',
    heading: 'Ceritakan tanggal dan tempatnya',
    intro:
      'Kirim tanggal, lokasi, dan jenis acara lewat WhatsApp. Saya balas dengan jadwal yang kosong dan perkiraan biaya.',
    availability: 'Menerima jadwal 2027',
    email: '',
    // Placeholder: nomor dan akun ini bisa saja milik orang lain. Ganti sebelum demo dipasang live.
    whatsappNumber: '6281200000000',
    whatsappMessage: 'Halo {name}, saya mau tanya jadwal. Tanggal acara: … Lokasi: … Jenis acara: …',
    instagramHandle: 'raka.demo',
    instagramUrl: '',
    tiktokUrl: '',
    youtubeUrl: '',
    location: 'Bandung, Indonesia',
    quickForm: false,
  },
};
