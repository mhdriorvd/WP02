import Lenis from 'lenis';
import { gsap, ScrollTrigger } from './gsap';
import { MOTION_CONDITIONS, currentMotionMode } from './modes';

/** Tinggi navbar tetap; tujuan anchor mendarat di bawahnya (sama dengan `scroll-margin-top` di tokens.css). */
/** Tinggi navbar; tujuan gulir diletakkan tepat di bawahnya. */
export const NAV_OFFSET = 64;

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

/**
 * Posisi scroll untuk anchor ke bagian yang di-pin (hero, trek Karya), atau `null` bila posisi bawaan sudah benar.
 * Elemen yang di-pin berposisi fixed selama pin dan bergeser ke bawah sesudahnya, jadi posisinya saat itu bukan
 * tujuannya: tujuannya awal pin. Bagian lain tetap memakai posisi bawaan (pin-spacer sudah menghitung tingginya).
 */
export function pinnedAnchorY(el: HTMLElement): number | null {
  if (typeof window.matchMedia !== 'function') return null;
  const trigger = ScrollTrigger.getAll().find((st) => st.pin instanceof HTMLElement && st.pin.contains(el));
  return trigger ? Math.max(0, Math.round(trigger.start)) : null;
}

/** Gulir ke sebuah bagian: halus lewat Lenis bila aktif, selain itu `scrollIntoView` (memakai `scroll-margin-top`). */
export function scrollToElement(el: HTMLElement): void {
  const pinnedY = pinnedAnchorY(el);
  if (pinnedY !== null) scrollToY(pinnedY);
  else if (lenis) lenis.scrollTo(el, { offset: -NAV_OFFSET });
  else el.scrollIntoView({ block: 'start' });
}

/**
 * Tautan `#…` di halaman ke bagian yang di-pin dibelokkan ke awal pin (lihat `pinnedAnchorY`); tautan lain dibiarkan
 * bawaan peramban. Hash tetap dicatat, dan fokus dipindah ke tujuan agar Tab berikutnya berlanjut dari sana.
 */
export function initPinnedAnchors(): () => void {
  const onClick = (event: MouseEvent) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = (event.target as Element | null)?.closest?.('a[href^="#"]');
    const href = link?.getAttribute('href');
    if (!href || href.length < 2) return;
    const target = document.getElementById(decodeURIComponent(href.slice(1)));
    const y = target ? pinnedAnchorY(target) : null;
    if (!target || y === null) return;
    event.preventDefault();
    scrollToY(y);
    if (window.location.hash === href) window.history.replaceState(null, '', href);
    else window.history.pushState(null, '', href);
    if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
    target.focus({ preventScroll: true });
  };
  document.addEventListener('click', onClick);
  return () => document.removeEventListener('click', onClick);
}

/** Gulir ke posisi halaman tertentu, misalnya agar kartu yang terfokus di trek Karya berada di viewport. */
export function scrollToY(y: number, immediate = false): void {
  if (lenis) lenis.scrollTo(y, { immediate, force: true });
  else window.scrollTo({ top: y, behavior: 'auto' });
}
