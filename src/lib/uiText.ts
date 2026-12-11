// Teks UI halaman publik, mengikuti `meta.lang` (PRD §14 Q8 default sementara). Teks isi situs berasal dari konten.
// Aturan DESIGN §8: tanpa em dash, CTA menyebut tindakan dan tujuannya.
import type { Lang } from '../../shared';
import type { SectionId } from './content';

export interface UiText {
  skipLink: string;
  mainNav: string;
  footerNav: string;
  menu: string;
  close: string;
  contactButton: string;
  nav: Record<SectionId, string>;
  swipe: string;
  /** Nama aksesibel tombol geser carousel; diawali teks `swipe` yang terlihat (WCAG 2.5.3). */
  swipeNext: string;
  scroll: string;
  backToTop: string;
  prevPhoto: string;
  nextPhoto: string;
  photoCount: (n: number) => string;
  openSeries: (title: string) => string;
  openPhoto: (alt: string) => string;
  toGallery: string;
  /** Tombol toggle (`aria-pressed`) yang menghentikan marquee Galeri; namanya tetap, keadaannya dari aria-pressed. */
  pauseGallery: string;
  /** Label kursor di kartu Karya (efek C). */
  view: string;
  loading: string;
  /** Label mono di preloader, PRD §9.2. */
  introLabel: (name: string) => string;
  loadError: string;
  adminPlaceholder: string;
  packageMessage: (name: string, pkg: string) => string;
  whatsappButton: string;
  emailButton: string;
  downloadCv: string;
  admin: string;
  quickForm: {
    heading: string;
    name: string;
    eventType: string;
    date: string;
    location: string;
    submit: string;
  };
}

export const UI_TEXT: Record<Lang, UiText> = {
  id: {
    skipLink: 'Langsung ke konten',
    mainNav: 'Navigasi utama',
    footerNav: 'Navigasi footer',
    menu: 'Menu',
    close: 'Tutup',
    contactButton: 'Hubungi',
    nav: { about: 'Tentang', work: 'Karya', gallery: 'Galeri', services: 'Layanan', contact: 'Kontak' },
    swipe: 'Geser',
    swipeNext: 'Geser ke kartu berikutnya',
    scroll: 'Scroll',
    backToTop: 'Kembali ke atas',
    prevPhoto: 'Foto sebelumnya',
    nextPhoto: 'Foto berikutnya',
    photoCount: (n) => `${n} foto`,
    openSeries: (title) => `Buka seri ${title}`,
    openPhoto: (alt) => `Perbesar foto: ${alt}`,
    toGallery: 'Lanjut ke galeri',
    pauseGallery: 'Jeda galeri',
    view: 'Lihat',
    loading: 'Memuat…',
    introLabel: (name) => `${name}: Portfolio`,
    loadError: 'Konten tidak bisa dimuat. Muat ulang halaman untuk mencoba lagi.',
    adminPlaceholder: 'Panel admin sedang disiapkan.',
    packageMessage: (name, pkg) => `Halo ${name}, saya tertarik dengan paket ${pkg}.`,
    whatsappButton: 'Chat WhatsApp',
    emailButton: 'Kirim email',
    downloadCv: 'Unduh CV',
    admin: 'Admin',
    quickForm: {
      heading: 'Tanya jadwal lewat WhatsApp',
      name: 'Nama',
      eventType: 'Jenis acara',
      date: 'Tanggal',
      location: 'Lokasi',
      submit: 'Kirim lewat WhatsApp',
    },
  },
  en: {
    skipLink: 'Skip to content',
    mainNav: 'Main navigation',
    footerNav: 'Footer navigation',
    menu: 'Menu',
    close: 'Close',
    contactButton: 'Contact',
    nav: { about: 'About', work: 'Work', gallery: 'Gallery', services: 'Services', contact: 'Contact' },
    swipe: 'Swipe',
    swipeNext: 'Swipe to the next card',
    scroll: 'Scroll',
    backToTop: 'Back to top',
    prevPhoto: 'Previous photo',
    nextPhoto: 'Next photo',
    photoCount: (n) => `${n} ${n === 1 ? 'photo' : 'photos'}`,
    openSeries: (title) => `Open the ${title} series`,
    openPhoto: (alt) => `Enlarge photo: ${alt}`,
    toGallery: 'See the gallery',
    pauseGallery: 'Pause gallery',
    view: 'View',
    loading: 'Loading…',
    introLabel: (name) => `${name}: Portfolio`,
    loadError: 'The content could not be loaded. Reload the page to try again.',
    adminPlaceholder: 'The admin panel is being prepared.',
    packageMessage: (name, pkg) => `Hi ${name}, I am interested in the ${pkg} package.`,
    whatsappButton: 'Chat on WhatsApp',
    emailButton: 'Send email',
    downloadCv: 'Download CV',
    admin: 'Admin',
    quickForm: {
      heading: 'Ask about dates on WhatsApp',
      name: 'Name',
      eventType: 'Type of event',
      date: 'Date',
      location: 'Location',
      submit: 'Send via WhatsApp',
    },
  },
};

export function uiText(lang: Lang): UiText {
  return UI_TEXT[lang] ?? UI_TEXT.id;
}
