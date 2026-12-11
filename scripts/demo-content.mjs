// Sumber seed: objek konten tanpa `photos` (daftar foto dibuat make-demo.mjs dari file yang dirender).
// Semua teks disalin apa adanya dari docs/superpowers/specs/2026-12-09-wp02-demo-copy.md (disetujui owner).
// Jangan ubah teks di sini tanpa memperbarui dokumen itu. `*frasa*` di judul = frasa berwarna aksen (oranye).
// Persona: M. Rio Rivalda, portofolio untuk HRD dalam bahasa Inggris (data dari CV owner, 2026-12-11). Tidak ada
// fakta di luar CV.
// Nomor WhatsApp dan email asli sengaja tidak di-commit (repo publik): nomor di bawah adalah placeholder.
// Id seri dan foto (se-wedding, ph-demo-w01, …) adalah sisa persona lama dan tidak tampil; dipertahankan agar
// nama file placeholder dan id di R2 tidak berubah.

/** Harus sama dengan CURRENT_SCHEMA_VERSION di shared/schema/migrate.ts (dijaga tes seed lewat validateContent). */
const SCHEMA_VERSION = 2;

export const demoContent = {
  schemaVersion: SCHEMA_VERSION,
  meta: {
    lang: 'en',
    fullName: 'M. Rio Rivalda',
    brand: 'Portfolio',
    contactButton: 'HIRE ME',
    location: 'Medan, Indonesia',
    siteTitle: 'M. Rio Rivalda, IT Support and web programmer in Medan',
    siteDescription:
      'Informatics graduate with over six years in Indonesian banks, including IT Support at BRI and an IT rollout across 12 BRI offices in Nias.',
    ogPhotoId: '',
    siteUrl: '',
    footerText: '© {year} M. Rio Rivalda.',
    // Tautan CMS tersamar di samping teks copyright (permintaan owner 2026-12-11).
    showFooterAdminLink: true,
    adminLinkLabel: 'Copyright',
    // CV ATS di Google Drive, dikirim owner 2026-12-11.
    cv: { visible: true, url: 'https://drive.google.com/file/d/1mcgu220j6xip4lsxOJXRl4wTpvYOwCEk/view?usp=sharing' },
  },
  theme: { accent: 'tungsten', grain: true },
  intro: { enabled: true },
  hero: {
    photoId: 'ph-demo-hero01',
    eyebrow: 'Medan, Indonesia • Open for Remote Work',
    // Huruf kapital lewat CSS, bukan di data, agar pembaca layar tidak mengejanya huruf per huruf.
    nameLine1: 'M. Rio',
    nameLine2: '*Rivalda*',
    tagline: 'Professional IT Support and Full-Stack Developer\nwith 6 years experience in the Banking Industry',
    // CV ATS: tombol tampil setelah owner mengisi meta.cv.url (file CV berisi kontak pribadi, tidak disimpan di repo publik).
    primaryCta: { label: 'CV ATS', target: 'cv' },
    // Tombol kedua diganti daftar sosmed (hero.socials) atas permintaan owner; tetap ada bila ingin dinyalakan lagi.
    secondaryCta: { label: 'Contact me', target: 'contact', visible: false },
    cornerLabel: '',
    socials: true,
    // Teks di kartu lanyard hero (permintaan owner 2026-12-11); kosong = peran terbaru dari Experience.
    cardRole: 'IT Support and Full-Stack Developer',
  },
  about: {
    visible: true,
    label: 'About',
    heading: 'High-integrity *professional*',
    paragraphs: [
      "I started in March 2020 as outsourced staff at PT Bank Tabungan Pensiunan Nasional in Medan, verifying pensioner data and processing pension payments. After three months as a teller at PT Bank SMBC Indonesia in late 2024, I worked as IT Support at PT Bank Rakyat Indonesia, Gunungsitoli branch, from December 2024 to March 2026. There I installed and repaired hardware, software, ATMs, CRMs, and EDC machines and supported branch staff. Since October 2026 I have worked as IT Support Area at PT Berca Kawan Sejati, covering North Sumatra.",
      "My technical skills span IT infrastructure and software engineering, covering LAN, SD-WAN, and VSAT networks, troubleshooting PCs, CCTV, ATMs, CRMs, EDC machines, and Banking Apps, alongside full-stack web development with React, JavaScript/Node.js, PostgreSQL, REST APIs, Git/GitHub, and modern cloud hosting.",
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
  experience: {
    visible: true,
    label: 'Experience',
    heading: 'Six years in banking and *IT support*',
    // Urutan tampil dihitung dari tanggal (yang berjalan dulu), bukan dari urutan di sini.
    // logoPhotoId diisi make-demo.mjs bila demo-source/logo-<id>.<ext> ada.
    entries: [
      {
        id: 'berca-it-support',
        kind: 'work',
        organization: 'PT Berca Kawan Sejati',
        location: 'North Sumatra area',
        role: 'IT Support Area',
        start: '2026-10',
        end: '',
        // Draf yang diminta owner (tidak ada di CV), umum tanpa angka atau nama klien.
        duties: [
          'Install, maintain, and troubleshoot client IT hardware and software across the North Sumatra area.',
          'Handle service tickets on site and remotely, and document each case until it is closed.',
          'Coordinate with the regional team and client staff to schedule site visits and keep service levels on track.',
          'Check and restore network connectivity at client sites, including LAN and SD-WAN links.',
        ],
        workLink: false,
        logoPhotoId: '',
      },
      {
        id: 'bri-it-support',
        kind: 'work',
        organization: 'PT Bank Rakyat Indonesia',
        location: 'Gunungsitoli branch',
        role: 'IT Support',
        start: '2024-12',
        end: '2026-03',
        duties: [
          'Installed and troubleshot IT infrastructure, hardware, software, ATMs, CRMs, and EDC machines.',
          'Set up IT infrastructure across 12 BRI offices in the Nias Islands: 60 PCs, 30 printers, 224 CCTV cameras, 26 access points, 12 Starlink terminals, and 6 ATMs.',
          'Provided technical support to users and kept IT operations running to standard.',
          'Analyzed ATM and CRM expansion and coordinated with the parties involved.',
          "Built working relationships with the company's partners to keep banking operations running to standard.",
        ],
        workLink: true,
        logoPhotoId: '',
      },
      {
        id: 'smbc-teller',
        kind: 'work',
        organization: 'PT Bank SMBC Indonesia',
        location: 'Medan Putri Hijau branch',
        role: 'Teller',
        start: '2024-09',
        end: '2024-11',
        duties: [
          'Processed banking transactions accurately and efficiently, in line with banking standards.',
          'Managed cash and reconciled daily transactions so that physical balances matched the system.',
          'Served customers with attention to transaction quality, rapport, and professional procedure.',
          'Carried out transactions in line with banking regulations, mitigating financial, operational, and reputational risk.',
        ],
        workLink: false,
        logoPhotoId: '',
      },
      {
        id: 'btpn-back-office',
        kind: 'work',
        organization: 'PT Bank Tabungan Pensiunan Nasional',
        location: 'Medan Gatot Subroto branch',
        role: 'Under Outsource',
        start: '2020-03',
        end: '2024-08',
        duties: [
          'Verified, validated, and updated pension recipient data to keep their records correct.',
          'Processed pension benefit payments in line with banking regulations.',
          'Gave information and assistance to pension recipients and their families.',
          'Visited pension recipients in the field when they had not yet reported.',
        ],
        workLink: false,
        logoPhotoId: '',
      },
      {
        id: 'centra-mitra-remaja',
        kind: 'organization',
        organization: 'Centra Mitra Remaja',
        location: 'Medan',
        role: 'Public Relations',
        start: '2020-01',
        end: '2020-12',
        duties: [
          "Managed strategic partnerships and the organization's communication.",
          'Coordinated programs and events, including seminars, webinars, and youth training.',
        ],
        workLink: false,
        logoPhotoId: '',
      },
      {
        id: 'pmr-070',
        kind: 'organization',
        organization: 'PMR 070 SMK Tritech Informatika',
        location: 'Medan',
        role: 'Leader',
        start: '2018-01',
        end: '2019-06',
        duties: [
          'Led the organization and managed its operations.',
          "Coordinated work programs, training, and competition preparation that contributed to the team's results in provincial competitions.",
        ],
        workLink: false,
        logoPhotoId: '',
      },
    ],
  },
  education: {
    visible: true,
    label: 'Education',
    heading: 'Informatics *engineering*',
    entries: [
      {
        id: 'potensi-utama',
        institution: 'Universitas Potensi Utama',
        location: 'Medan',
        degree: "Bachelor's degree in Informatics",
        start: '2019-09',
        end: '2023-10',
        milestone: 'GPA 3.70 / 4.00, cum laude',
        highlights: ['Networking Security Certification'],
        logoPhotoId: '',
      },
      {
        id: 'smk-tritech',
        institution: 'SMK Tritech Informatika',
        location: 'Medan',
        degree: 'Computer and Network Engineering',
        start: '2016-06',
        end: '2019-06',
        milestone: 'MikroTik installation test 2019',
        highlights: ['2nd place, Jumbara PMR-PMI Medan North Sumatera 2018'],
        logoPhotoId: '',
      },
    ],
  },
  work: {
    visible: true,
    // "Skills" atas keputusan owner 2026-12-11; menu ikut label ini.
    label: 'Skills',
    heading: 'Projects and *skills*',
    intro: 'Each card holds photos from one area of my work. Open a card to see its photos at full size.',
    // coverPhotoId '' = foto pertama seri. Panjang teks kartu sengaja setara versi sebelumnya (judul pendek, meta
    // kosong, deskripsi ±115 karakter, tiap kata judul maks 8 huruf): lebar kartu mengikuti kata terpanjangnya, dan
    // trek yang terlalu lebar ikut di-pin dengan cover yang mengecil sampai batas minimum.
    series: [
      {
        id: 'se-wedding',
        slug: 'network',
        title: 'Network',
        description: 'LAN, SD-WAN, and VSAT installation and troubleshooting. Second place, 2019 MikroTik installation test.',
        meta: '',
        coverPhotoId: '',
      },
      {
        id: 'se-portrait',
        slug: 'atm-crm',
        title: 'ATM & CRM',
        description: 'Installing, troubleshooting, and expansion analysis of ATMs, CRMs, and EDC machines at BRI Gunungsitoli.',
        meta: '',
        coverPhotoId: '',
      },
      {
        id: 'se-street',
        slug: 'hardware-cctv',
        title: 'Hardware & CCTV',
        description: 'PC and hardware repair, plus CCTV setup and troubleshooting, including 224 cameras across 12 BRI offices in Nias.',
        meta: '',
        coverPhotoId: '',
      },
      {
        id: 'se-commercial',
        slug: 'apps-website',
        title: 'Apps & Website',
        description: 'Banking app troubleshooting and full-stack web development with React, Node.js, PostgreSQL, and REST APIs.',
        meta: '',
        coverPhotoId: '',
      },
    ],
  },
  gallery: {
    visible: true,
    label: 'Gallery',
    heading: 'Documentation from *my work*',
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
    heading: 'Open to IT Support & *Full-Stack Developer*',
    intro: 'I am based in Medan. For interviews or questions about my experience, message me on WhatsApp.',
    availability: 'Open to new roles',
    // Placeholder (repo publik): email dan nomor WhatsApp asli diisi owner saat deploy atau lewat CMS.
    email: '',
    whatsappNumber: '6281200000000',
    // {name} = nama depan dari fullName tanpa inisial ("M. Rio Rivalda" → "Rio").
    whatsappMessage: 'Hi {name}, my name is … from … I would like to talk with you about the … role.',
    instagramHandle: 'mhdriorvd',
    instagramUrl: '',
    // LinkedIn dikirim owner 2026-12-11 untuk ditampilkan; Website diisi owner nanti (sementara teks saja).
    linkedinUrl: 'https://id.linkedin.com/in/mhdriorivalda',
    websiteUrl: '',
    websitePendingText: 'Coming soon',
    tiktokUrl: '',
    youtubeUrl: '',
    location: 'Medan, Indonesia',
    quickForm: false,
  },
};
