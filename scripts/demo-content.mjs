// Sumber seed: objek konten tanpa `photos` (daftar foto dibuat make-demo.mjs dari file yang dirender).
// Semua teks disalin apa adanya dari docs/superpowers/specs/2026-12-09-wp02-demo-copy.md (disetujui owner).
// Jangan ubah teks di sini tanpa memperbarui dokumen itu. Persona: M. Rio Rivalda (data dari CV owner, 2026-12-10).
// Nomor WhatsApp dan email asli sengaja tidak di-commit (repo publik): nomor di bawah adalah placeholder.
// Id seri dan foto (se-wedding, ph-demo-w01, …) adalah sisa persona lama dan tidak tampil; dipertahankan agar
// nama file placeholder dan id di R2 tidak berubah.

/** Harus sama dengan CURRENT_SCHEMA_VERSION di shared/schema/migrate.ts (dijaga tes seed lewat validateContent). */
const SCHEMA_VERSION = 1;

export const demoContent = {
  schemaVersion: SCHEMA_VERSION,
  meta: {
    lang: 'id',
    fullName: 'M. Rio Rivalda',
    location: 'Medan, Indonesia',
    siteTitle: 'M. Rio Rivalda, service laptop dan pembuatan website di Medan',
    siteDescription:
      'Service dan deep cleaning laptop, serta pembuatan website. Dikerjakan langsung oleh lulusan Informatika yang pernah menjadi IT Support di BRI.',
    ogPhotoId: '',
    siteUrl: '',
    footerText: '© {year} M. Rio Rivalda. Foto di situs ini masih contoh.',
    showFooterAdminLink: false,
    cv: { visible: false, url: '' },
  },
  theme: { accent: 'tungsten', grain: true },
  intro: { enabled: true },
  hero: {
    photoId: 'ph-demo-hero01',
    eyebrow: 'IT Support & web programmer, Medan',
    // Huruf kapital lewat CSS, bukan di data, agar pembaca layar tidak mengejanya huruf per huruf.
    nameLine1: 'M. Rio',
    nameLine2: 'Rivalda',
    tagline:
      'Service dan deep cleaning untuk laptop yang lambat, panas, atau berisik. Website untuk usaha yang butuh halaman sendiri.',
    primaryCta: { label: 'Lihat pekerjaan', target: 'work' },
    secondaryCta: { label: 'Tanya lewat WhatsApp', target: 'whatsapp', visible: true },
    cornerLabel: '',
  },
  about: {
    visible: true,
    label: 'Tentang',
    heading: 'Sebelum membuka jasa ini, saya IT Support di BRI',
    paragraphs: [
      'Saya lulus S1 Informatika dari Universitas Potensi Utama, Medan, dengan predikat cum laude. Lebih dari enam tahun saya bekerja di bank. Di BRI Gunungsitoli saya menjadi IT Support: memasang dan memperbaiki PC, printer, jaringan, ATM, CRM, dan mesin EDC.',
      'Di Kepulauan Nias saya ikut memasang infrastruktur IT untuk 12 kantor BRI, dari PC dan CCTV sampai access point dan Starlink. Untuk website, saya menulis HTML, CSS, JavaScript, dan PHP. Laptop dan website pelanggan saya kerjakan sendiri.',
    ],
    portraitPhotoId: 'ph-demo-about01',
    // Angka dari CV owner: proyek infrastruktur IT 12 kantor BRI Kepulauan Nias (224 CCTV), 6+ tahun di perbankan.
    stats: [
      { id: 'st1', value: 12, suffix: '', label: 'Kantor BRI di Nias' },
      { id: 'st2', value: 224, suffix: '', label: 'CCTV terpasang di Nias' },
      { id: 'st3', value: 6, suffix: '+', label: 'Tahun di perbankan' },
    ],
  },
  work: {
    visible: true,
    label: 'Pekerjaan',
    heading: 'Contoh pekerjaan',
    intro: 'Setiap kartu berisi foto dari satu jenis pekerjaan. Klik kartu untuk melihat semua fotonya dalam ukuran penuh.',
    // coverPhotoId '' = foto pertama seri.
    series: [
      {
        id: 'se-wedding',
        slug: 'deep-cleaning',
        title: 'Deep Cleaning',
        description:
          'Laptop dibongkar, debu di kipas dan heatsink dibersihkan, pasta termal diganti, lalu dirakit dan dites lagi.',
        meta: '',
        coverPhotoId: '',
      },
      {
        id: 'se-portrait',
        slug: 'service-laptop',
        title: 'Service Laptop',
        description: 'Laptop yang lambat, sering hang, atau bermasalah di software: instal ulang, driver, dan upgrade SSD atau RAM.',
        meta: '',
        coverPhotoId: '',
      },
      {
        id: 'se-street',
        slug: 'website',
        title: 'Website',
        description: 'Situs profil usaha, katalog produk, dan landing page, ditulis dengan HTML, CSS, JavaScript, dan PHP.',
        meta: '',
        coverPhotoId: '',
      },
      {
        id: 'se-commercial',
        slug: 'jaringan-cctv',
        title: 'Jaringan & CCTV',
        description: 'Instalasi LAN, access point, dan CCTV, termasuk proyek infrastruktur IT untuk 12 kantor BRI di Kepulauan Nias.',
        meta: '',
        coverPhotoId: '',
      },
    ],
  },
  gallery: {
    visible: true,
    label: 'Galeri',
    heading: 'Dokumentasi pekerjaan',
    intro: 'Klik atau ketuk foto untuk melihat ukuran penuh.',
    rows: 3,
    speed: 'slow',
  },
  services: {
    visible: true,
    label: 'Layanan',
    heading: 'Yang bisa saya kerjakan',
    intro:
      'Biaya tergantung kondisi laptop atau kebutuhan website. Kirim pesan lewat WhatsApp, saya balas dengan perkiraan biaya sebelum mulai mengerjakan.',
    // Tanpa harga (keputusan owner 2026-12-10): setiap paket mengarah ke WhatsApp. Tanpa paket yang disorot.
    packages: [
      {
        id: 'pk1',
        name: 'Deep cleaning laptop',
        price: 'Tanya via WA',
        description: '',
        features: [
          'Bongkar, bersihkan kipas dan heatsink',
          'Ganti pasta termal',
          'Bersihkan keyboard dan bodi',
          'Cek suhu setelah dirakit',
        ],
        highlighted: false,
        highlightLabel: '',
        ctaLabel: 'Tanya deep cleaning',
      },
      {
        id: 'pk2',
        name: 'Service laptop',
        price: 'Tanya via WA',
        description: '',
        features: ['Cek kerusakan hardware dan software', 'Instal ulang Windows dan driver', 'Upgrade SSD dan RAM'],
        highlighted: false,
        highlightLabel: '',
        ctaLabel: 'Tanya service laptop',
      },
      {
        id: 'pk3',
        name: 'Pembuatan website',
        price: 'Tanya via WA',
        description: '',
        features: ['Profil usaha, katalog, atau landing page', 'Rapi dibuka di HP dan laptop', 'HTML, CSS, JavaScript, PHP'],
        highlighted: false,
        highlightLabel: '',
        ctaLabel: 'Tanya pembuatan website',
      },
    ],
    note: '',
  },
  contact: {
    visible: true,
    label: 'Kontak',
    heading: 'Ceritakan keluhan laptop atau kebutuhan website',
    intro:
      'Kirim merek dan tipe laptop beserta keluhannya, atau jenis website yang dibutuhkan, lewat WhatsApp. Saya balas dengan perkiraan biaya dan waktu pengerjaan.',
    availability: 'Menerima pekerjaan baru',
    // Placeholder (repo publik): email dan nomor WhatsApp asli diisi owner saat deploy atau lewat CMS.
    email: '',
    whatsappNumber: '6281200000000',
    // {name} = nama depan dari fullName tanpa inisial ("M. Rio Rivalda" → "Rio").
    whatsappMessage:
      'Halo {name}, saya mau tanya. Layanan: … Merek dan tipe laptop, atau jenis website: … Keluhan atau kebutuhan: …',
    instagramHandle: '',
    instagramUrl: '',
    tiktokUrl: '',
    youtubeUrl: '',
    location: 'Medan, Indonesia',
    quickForm: false,
  },
};
