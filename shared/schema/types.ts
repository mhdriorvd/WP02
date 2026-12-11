export type Lang = 'id' | 'en';
export type AccentId = 'tungsten' | 'safelight' | 'olive' | 'steel' | 'bone';
/** `instagram` = profil di bagian Kontak; `cv` = tautan `meta.cv` (tombol hilang bila CV belum diisi). */
export type CtaTarget = 'work' | 'contact' | 'whatsapp' | 'instagram' | 'cv';

export interface Photo {
  id: string;
  /** Basis path tanpa sufiks varian, misalnya `/images/uploads/ph-7f3a9c0b12de`. */
  src: string;
  ext: 'webp' | 'jpg';
  /** Lebar aktual tiap file varian, untuk deskriptor `w` di srcset. */
  variants: { sm: number; md: number; lg: number };
  /** Dimensi varian lg. */
  w: number;
  h: number;
  color: string;
  alt: string;
  caption: string;
  seriesId: string | null;
  inMarquee: boolean;
  focusX: number;
  focusY: number;
}

export interface Series {
  id: string;
  slug: string;
  title: string;
  description: string;
  meta: string;
  /** `''` berarti foto pertama seri. */
  coverPhotoId: string;
}

export interface Stat {
  id: string;
  value: number;
  suffix: string;
  label: string;
}

export type ExperienceKind = 'work' | 'organization';

/** Satu peran di timeline Experience. Tanggal berformat `YYYY-MM`; `end: ''` berarti masih berjalan. */
export interface ExperienceEntry {
  id: string;
  kind: ExperienceKind;
  organization: string;
  location: string;
  role: string;
  start: string;
  end: string;
  duties: string[];
  /** Tampilkan tautan ke bagian Work (Skills). */
  workLink: boolean;
  /** `''` berarti tanpa logo. */
  logoPhotoId: string;
}

export interface EducationEntry {
  id: string;
  institution: string;
  location: string;
  degree: string;
  start: string;
  end: string;
  /** Satu baris pencapaian di kaki kartu, misalnya IPK. */
  milestone: string;
  highlights: string[];
  /** `''` berarti tanpa logo. */
  logoPhotoId: string;
}

export interface ServicePackage {
  id: string;
  name: string;
  price: string;
  description: string;
  features: string[];
  highlighted: boolean;
  highlightLabel: string;
  ctaLabel: string;
}

export interface PortfolioContent {
  schemaVersion: number;
  meta: {
    lang: Lang;
    fullName: string;
    /** Tulisan logo di navbar dan menu HP. `''` berarti pakai `fullName`. Judul tab dan SEO tetap memakai `fullName`. */
    brand: string;
    /** Tulisan tombol oranye di navbar. `''` berarti teks UI ("Hubungi"/"Contact"). */
    contactButton: string;
    location: string;
    siteTitle: string;
    siteDescription: string;
    /** `''` berarti pakai foto hero. */
    ogPhotoId: string;
    siteUrl: string;
    footerText: string;
    showFooterAdminLink: boolean;
    /** Tulisan tautan ke /admin di samping teks footer. `''` berarti teks UI ("Admin"). */
    adminLinkLabel: string;
    /** Default sementara untuk PRD §14 Q17. */
    cv: { visible: boolean; url: string };
  };
  theme: { accent: AccentId; grain: boolean };
  intro: { enabled: boolean };
  hero: {
    photoId: string;
    eyebrow: string;
    nameLine1: string;
    nameLine2: string;
    tagline: string;
    primaryCta: { label: string; target: CtaTarget };
    secondaryCta: { label: string; target: CtaTarget; visible: boolean };
    cornerLabel: string;
    /** Tampilkan daftar sosmed yang terisi di bagian Kontak (Instagram, LinkedIn, Website, …) di bawah tombol hero. */
    socials: boolean;
    /** Teks jabatan di kartu lanyard hero (desktop). `''` = peran kerja terbaru dari Experience. */
    cardRole: string;
  };
  about: {
    visible: boolean;
    label: string;
    heading: string;
    paragraphs: string[];
    portraitPhotoId: string;
    stats: Stat[];
  };
  experience: { visible: boolean; label: string; heading: string; entries: ExperienceEntry[] };
  education: { visible: boolean; label: string; heading: string; entries: EducationEntry[] };
  work: { visible: boolean; label: string; heading: string; intro: string; series: Series[] };
  photos: Photo[];
  gallery: {
    visible: boolean;
    label: string;
    heading: string;
    intro: string;
    rows: 2 | 3;
    speed: 'slow' | 'medium';
  };
  services: {
    visible: boolean;
    label: string;
    heading: string;
    intro: string;
    packages: ServicePackage[];
    note: string;
  };
  contact: {
    visible: boolean;
    label: string;
    heading: string;
    intro: string;
    availability: string;
    email: string;
    whatsappNumber: string;
    whatsappMessage: string;
    instagramHandle: string;
    instagramUrl: string;
    linkedinUrl: string;
    /** Situs pribadi atau tautan lain milik owner, tampil dengan label Website. */
    websiteUrl: string;
    /** Teks di baris Website pada Kontak selama `websiteUrl` kosong (bukan tautan). `''` berarti baris tidak tampil. */
    websitePendingText: string;
    tiktokUrl: string;
    youtubeUrl: string;
    location: string;
    quickForm: boolean;
  };
}
