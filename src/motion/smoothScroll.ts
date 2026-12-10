import Lenis from 'lenis';
import { gsap, ScrollTrigger } from './gsap';
import { MOTION_CONDITIONS, currentMotionMode } from './modes';

/** Tinggi navbar tetap; tujuan anchor mendarat di bawahnya (sama dengan `scroll-margin-top` di tokens.css). */
const NAV_OFFSET = 64;

let lenis: Lenis | null = null;
let pauseCount = 0;

function applyPause(): void {
  if (!lenis) return;
  if (pauseCount > 0) lenis.stop();
  else lenis.start();
}

function createLenis(): () => void {
  // Hanya wheel yang dihaluskan; sentuh tetap scroll native (`syncTouch` mati secara bawaan).
  const instance = new Lenis({
    duration: 1.05,
    easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    smoothWheel: true,
  });
  lenis = instance;
  instance.on('scroll', ScrollTrigger.update);
  const onTick = (time: number) => instance.raf(time * 1000);
  gsap.ticker.add(onTick);
  gsap.ticker.lagSmoothing(0);
  if (pauseCount > 0) instance.stop();
  return () => {
    gsap.ticker.remove(onTick);
    instance.off('scroll', ScrollTrigger.update);
    instance.destroy();
    if (lenis === instance) lenis = null;
  };
}

/**
 * Memasang Lenis untuk halaman publik bila gerak diizinkan, dan mencopotnya bila pengguna menyalakan reduced motion
 * di tengah sesi. Fungsi kembalian membersihkan semuanya.
 */
export function initSmoothScroll(): () => void {
  // Lenis mengukur halaman lewat ResizeObserver; tanpa itu scroll native saja.
  if (typeof window.matchMedia !== 'function' || typeof ResizeObserver === 'undefined' || lenis) return () => {};
  const query = window.matchMedia(MOTION_CONDITIONS.reduced);
  let destroyLenis: (() => void) | null = currentMotionMode() === 'reduced' ? null : createLenis();
  const onChange = () => {
    if (query.matches) {
      destroyLenis?.();
      destroyLenis = null;
    } else if (!destroyLenis) {
      destroyLenis = createLenis();
    }
  };
  query.addEventListener('change', onChange);
  return () => {
    query.removeEventListener('change', onChange);
    destroyLenis?.();
    destroyLenis = null;
  };
}

/**
 * Mengunci scroll halus selama preloader, menu, viewer, atau lightbox terbuka. Kunci dihitung, jadi dua dialog
 * yang tumpang tindih tidak saling melepas. Fungsi kembalian melepas kunci ini sekali saja.
 */
export function pauseScroll(): () => void {
  pauseCount += 1;
  applyPause();
  let released = false;
  return () => {
    if (released) return;
    released = true;
    pauseCount = Math.max(0, pauseCount - 1);
    applyPause();
  };
}

export function isScrollPaused(): boolean {
  return pauseCount > 0;
}

/** Gulir ke sebuah bagian: halus lewat Lenis bila aktif, selain itu `scrollIntoView` (memakai `scroll-margin-top`). */
export function scrollToElement(el: HTMLElement): void {
  if (lenis) lenis.scrollTo(el, { offset: -NAV_OFFSET });
  else el.scrollIntoView({ block: 'start' });
}

/** Gulir ke posisi halaman tertentu, misalnya agar kartu yang terfokus di trek Karya berada di viewport. */
export function scrollToY(y: number, immediate = false): void {
  if (lenis) lenis.scrollTo(y, { immediate, force: true });
  else window.scrollTo({ top: y, behavior: 'auto' });
}
