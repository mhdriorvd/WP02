import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

/**
 * Plugin hanya didaftarkan bila `matchMedia` ada: ScrollTrigger memanggilnya saat registrasi, dan tanpa `matchMedia`
 * (jsdom) `useMotion` dan Lenis memang tidak dipasang, jadi halaman statis.
 */
export const motionSupported = typeof window !== 'undefined' && typeof window.matchMedia === 'function';

if (motionSupported) {
  gsap.registerPlugin(ScrollTrigger, SplitText);
  // Bilah alamat HP yang muncul dan hilang mengubah tinggi viewport; tanpa ini setiap scroll di HP memicu refresh.
  ScrollTrigger.config({ ignoreMobileResize: true });
}

export { gsap, ScrollTrigger, SplitText };

/** Hitung ulang semua trigger setelah tinggi halaman berubah di luar resize (filter, daftar yang dibuka). */
export function refreshScrollTriggers(): void {
  if (motionSupported) ScrollTrigger.refresh();
}

/**
 * Posisi pin dan trigger dihitung ulang setelah font dan foto hero siap (PRD §8.4), karena keduanya mengubah tinggi
 * halaman setelah render pertama.
 */
export function refreshAfterAssets(doc: Document = document): void {
  if (!motionSupported) return;
  const refresh = () => ScrollTrigger.refresh();
  doc.fonts?.ready.then(refresh, () => {});
  const hero = doc.querySelector<HTMLImageElement>('#home img');
  if (hero && !hero.complete) hero.decode().then(refresh, refresh);
}
