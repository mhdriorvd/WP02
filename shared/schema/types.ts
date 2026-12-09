export type Lang = 'id' | 'en';
export type AccentId = 'tungsten' | 'safelight' | 'olive' | 'steel' | 'bone';
export type CtaTarget = 'work' | 'contact' | 'whatsapp';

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
    location: string;
    siteTitle: string;
    siteDescription: string;
    /** `''` berarti pakai foto hero. */
    ogPhotoId: string;
    siteUrl: string;
    footerText: string;
    showFooterAdminLink: boolean;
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
  };
  about: {
    visible: boolean;
    label: string;
    heading: string;
    paragraphs: string[];
    portraitPhotoId: string;
    stats: Stat[];
  };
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
    tiktokUrl: string;
    youtubeUrl: string;
    location: string;
    quickForm: boolean;
  };
}
