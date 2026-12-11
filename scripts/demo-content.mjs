// Sumber seed: objek konten tanpa `photos` (daftar foto dibuat make-demo.mjs dari file yang dirender).
// Semua teks disalin apa adanya dari docs/superpowers/specs/2026-12-09-wp02-demo-copy.md (disetujui owner).
// Jangan ubah teks di sini tanpa memperbarui dokumen itu. Persona: M. Rio Rivalda, portofolio untuk HRD dalam
// bahasa Inggris (data dari CV owner, 2026-12-11). Tidak ada fakta di luar CV.
// Nomor WhatsApp dan email asli sengaja tidak di-commit (repo publik): nomor di bawah adalah placeholder.
// Id seri dan foto (se-wedding, ph-demo-w01, …) adalah sisa persona lama dan tidak tampil; dipertahankan agar
// nama file placeholder dan id di R2 tidak berubah.

/** Harus sama dengan CURRENT_SCHEMA_VERSION di shared/schema/migrate.ts (dijaga tes seed lewat validateContent). */
const SCHEMA_VERSION = 1;

export const demoContent = {
  schemaVersion: SCHEMA_VERSION,
  meta: {
    lang: 'en',
    fullName: 'M. Rio Rivalda',
    location: 'Medan, Indonesia',
    siteTitle: 'M. Rio Rivalda, IT Support and web programmer in Medan',
    siteDescription:
      'Informatics graduate with over six years in Indonesian banks, including IT Support at BRI and an IT rollout across 12 BRI offices in Nias.',
    ogPhotoId: '',
    siteUrl: '',
    footerText: '© {year} M. Rio Rivalda. Photos on this site are placeholders.',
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
      'Informatics graduate, cum laude, with over six years in Indonesian banks, including 15 months as IT Support at BRI.',
    primaryCta: { label: 'See my work', target: 'work' },
    secondaryCta: { label: 'Contact me', target: 'contact', visible: true },
    cornerLabel: '',
  },
  about: {
    visible: true,
    label: 'About',
    heading: 'Over six years in banking, with my focus on IT',
    paragraphs: [
      "I hold a bachelor's degree in Informatics from Universitas Potensi Utama in Medan (2023, GPA 3.70 out of 4.00, cum laude) and a Networking Security certification. Before university I studied computer and network engineering at SMK Tritech Informatika, where I won second place in the 2019 vocational competency test for MikroTik installation.",
      "I started in March 2020 as Back Office Support at Bank BTPN in Medan, verifying pensioner data and processing pension payments. After a period as a teller at Bank SMBC Indonesia, I worked as IT Support at BRI's Gunungsitoli branch from December 2024 to March 2026. There I installed and repaired hardware, software, ATMs, CRMs, and EDC machines and supported branch staff. My latest role was Micro Business Marketing at BRI's Stabat branch, from April to July 2026.",
      'My technical skills cover LAN, SD-WAN, and V-SAT networks, troubleshooting PCs, CCTV, ATMs, CRMs, EDC machines, and banking apps, web programming in HTML, CSS, JavaScript, and PHP, and data work in Microsoft Office. Outside work I handled public relations for Centra Mitra Remaja and led the Red Cross youth unit (PMR) at my vocational school.',
    ],
    portraitPhotoId: 'ph-demo-about01',
    // Angka dari CV owner: proyek infrastruktur IT 12 kantor BRI Kepulauan Nias (60 PC, 224 CCTV), 6+ tahun di perbankan.
    stats: [
      { id: 'st1', value: 6, suffix: '+', label: 'Years in banking' },
      { id: 'st2', value: 12, suffix: '', label: 'BRI offices in Nias' },
      { id: 'st3', value: 60, suffix: '', label: 'PCs installed in Nias' },
      { id: 'st4', value: 224, suffix: '', label: 'CCTV cameras in Nias' },
    ],
  },
  work: {
    visible: true,
    label: 'Work',
    heading: 'Projects and skills',
    intro: 'Each card holds photos from one area of my work. Open a card to see its photos at full size.',
    // coverPhotoId '' = foto pertama seri. Panjang teks kartu sengaja setara versi sebelumnya (judul pendek, meta
    // kosong, deskripsi ±115 karakter, tiap kata judul maks 8 huruf): lebar kartu mengikuti kata terpanjangnya, dan
    // trek yang terlalu lebar ikut di-pin dengan cover yang mengecil sampai batas minimum.
    series: [
      {
        id: 'se-wedding',
        slug: 'nias-project',
        title: 'Nias Project',
        description:
          '12 BRI offices in Nias: 60 PCs, 30 printers, 224 CCTV cameras, 26 access points, 12 Starlink units, and 6 ATMs.',
        meta: '',
        coverPhotoId: '',
      },
      {
        id: 'se-portrait',
        slug: 'atm-crm-edc',
        title: 'ATM, CRM, EDC',
        description: 'Installing, troubleshooting, and expansion analysis of ATMs, CRMs, and EDC machines at BRI Gunungsitoli.',
        meta: '',
        coverPhotoId: '',
      },
      {
        id: 'se-street',
        slug: 'network',
        title: 'Network',
        description: 'LAN, SD-WAN, and V-SAT installation and troubleshooting. Second place, 2019 MikroTik installation test.',
        meta: '',
        coverPhotoId: '',
      },
      {
        id: 'se-commercial',
        slug: 'websites',
        title: 'Websites',
        description: 'Web programming in HTML, CSS, JavaScript, and PHP.',
        meta: '',
        coverPhotoId: '',
      },
    ],
  },
  gallery: {
    visible: true,
    label: 'Gallery',
    heading: 'Photos from my work',
    intro: 'Click or tap a photo to see it at full size.',
    rows: 3,
    speed: 'slow',
  },
  services: {
    // Disembunyikan (keputusan 2026-12-11): situs ini portofolio untuk HRD, bukan jasa. Setiap paket selalu memuat
    // tautan WhatsApp "interested in the … package", yang tidak cocok untuk daftar keahlian.
    visible: false,
    label: 'Skills',
    heading: 'Technical skills',
    intro: '',
    packages: [
      {
        id: 'pk1',
        name: 'IT support',
        price: '',
        description: '',
        features: ['Hardware and software', 'CCTV', 'ATM and CRM', 'EDC', 'Banking apps'],
        highlighted: false,
        highlightLabel: '',
        ctaLabel: '',
      },
      {
        id: 'pk2',
        name: 'Networking',
        price: '',
        description: '',
        features: ['LAN', 'SD-WAN', 'V-SAT'],
        highlighted: false,
        highlightLabel: '',
        ctaLabel: '',
      },
      {
        id: 'pk3',
        name: 'Web programming',
        price: '',
        description: '',
        features: ['HTML', 'CSS', 'JavaScript', 'PHP'],
        highlighted: false,
        highlightLabel: '',
        ctaLabel: '',
      },
    ],
    note: '',
  },
  contact: {
    visible: true,
    label: 'Contact',
    heading: 'Open to IT Support and web programming roles',
    intro: 'I am based in Medan. For interviews or questions about my experience, message me on WhatsApp.',
    availability: 'Open to new roles',
    // Placeholder (repo publik): email dan nomor WhatsApp asli diisi owner saat deploy atau lewat CMS.
    email: '',
    whatsappNumber: '6281200000000',
    // {name} = nama depan dari fullName tanpa inisial ("M. Rio Rivalda" → "Rio").
    whatsappMessage: 'Hi {name}, my name is … from … I would like to talk with you about the … role.',
    instagramHandle: '',
    instagramUrl: '',
    tiktokUrl: '',
    youtubeUrl: '',
    location: 'Medan, Indonesia',
    quickForm: false,
  },
};
