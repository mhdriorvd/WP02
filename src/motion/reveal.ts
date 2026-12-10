// Reveal bersama (PRD §9.9, §9.10). Semua dipanggil dari dalam `useMotion`, jadi ikut di-revert saat unmount.
import { gsap, ScrollTrigger, SplitText } from './gsap';
import type { MotionMode } from './modes';

/** Split text hanya untuk judul pendek (DESIGN §6 aturan 4). */
const MAX_SPLIT_WORDS = 8;

/**
 * Judul naik per baris dari balik mask saat masuk layar, sekali. Setelah selesai DOM dikembalikan utuh
 * (`revert`), jadi pembaca layar dan pencarian teks melihat judul biasa.
 */
export function revealHeading(el: HTMLElement, mode: MotionMode): void {
  if (mode === 'reduced') return;
  const words = (el.textContent ?? '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0 || words.length > MAX_SPLIT_WORDS) return;
  SplitText.create(el, {
    type: 'lines',
    mask: 'lines',
    aria: 'auto',
    autoSplit: true,
    onSplit: (self) =>
      gsap.from(self.lines, {
        yPercent: 100,
        duration: 0.9,
        ease: 'power4.out',
        stagger: 0.08,
        scrollTrigger: { trigger: el, start: 'top 85%', once: true },
        onComplete: () => self.revert(),
      }),
  });
}

/** Selesai saat foto siap tampil, gagal dimuat, atau `timeoutMs` lewat; tirai tidak pernah menunggu selamanya. */
export function waitForImage(img: HTMLImageElement | null, timeoutMs: number): Promise<void> {
  if (!img || (img.complete && img.naturalWidth > 0)) return Promise.resolve();
  const decoded = img.decode().then(
    () => undefined,
    () => undefined,
  );
  const timeout = new Promise<void>((resolve) => setTimeout(resolve, timeoutMs));
  return Promise.race([decoded, timeout]);
}

/**
 * Tirai foto (§9.10): panel `--bg` menyusut dan memperlihatkan foto yang sedikit mengecil ke ukuran asli. `frame`
 * harus `relative` dan `overflow-hidden`. Panel dibuat di sini dan dibuang setelah selesai atau saat di-revert;
 * fungsi kembalian membersihkannya.
 */
export function curtainReveal(
  frame: HTMLElement,
  img: HTMLImageElement | null,
  mode: MotionMode,
  axis: 'y' | 'x' = 'y',
): () => void {
  if (mode === 'reduced') return () => {};
  const panel = document.createElement('div');
  panel.dataset.curtain = '';
  panel.setAttribute('aria-hidden', 'true');
  Object.assign(panel.style, {
    position: 'absolute',
    inset: '0',
    zIndex: '1',
    background: 'var(--bg)',
    transformOrigin: axis === 'y' ? 'top' : 'right',
    pointerEvents: 'none',
  });
  frame.appendChild(panel);
  if (img) gsap.set(img, { scale: 1.2 });

  const duration = mode === 'full' ? 1.1 : 0.88;
  let cancelled = false;
  const trigger = ScrollTrigger.create({
    trigger: frame,
    start: 'top 80%',
    once: true,
    onEnter: () => {
      waitForImage(img, 600).then(() => {
        if (cancelled) return;
        const tl = gsap.timeline({ onComplete: () => panel.remove() });
        tl.to(panel, { [axis === 'y' ? 'scaleY' : 'scaleX']: 0, duration, ease: 'power4.inOut' }, 0);
        if (img) tl.to(img, { scale: 1, duration: duration + 0.3, ease: 'power3.out' }, 0);
      });
    },
  });
  return () => {
    cancelled = true;
    trigger.kill();
    panel.remove();
  };
}
