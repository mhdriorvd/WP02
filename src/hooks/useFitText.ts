import { useEffect, type RefObject } from 'react';
import { fitFontSize } from '../lib/fitText';

const REF_SIZE = 100;

interface FitOptions {
  min: number;
  max: number;
  /** Tinggi blok teks maksimum sebagai bagian dari tinggi layar, agar layar pendek tidak memotong teks di atasnya. */
  heightShare?: number;
}

/**
 * Lebar baris terlebar dan tinggi satu baris pada `REF_SIZE` px, diukur di salinan tersembunyi yang memakai kelas
 * elemen yang sama (jadi `font-stretch`, `letter-spacing` em, dan `line-height` ikut).
 */
function measure(target: HTMLElement, lines: readonly string[]): { width: number; lineHeight: number } {
  const probe = document.createElement('span');
  probe.setAttribute('aria-hidden', 'true');
  probe.className = target.className;
  Object.assign(probe.style, {
    position: 'absolute',
    visibility: 'hidden',
    whiteSpace: 'nowrap',
    left: '0',
    top: '0',
    fontSize: `${REF_SIZE}px`,
    width: 'auto',
    margin: '0',
    padding: '0',
  });
  (target.parentElement ?? document.body).appendChild(probe);
  let width = 0;
  let lineHeight = 0;
  for (const line of lines) {
    probe.textContent = line;
    const rect = probe.getBoundingClientRect();
    width = Math.max(width, rect.width);
    lineHeight = Math.max(lineHeight, rect.height);
  }
  probe.remove();
  return { width, lineHeight };
}

/**
 * Nama hero sebesar mungkin: baris terlebar mengisi lebar elemen (PRD §8.5 aturan 2), dijepit `min`/`max`.
 * Diukur setelah font selesai dimuat dan setiap kali lebar elemen berubah. Tanpa ResizeObserver (tes, browser lama)
 * ukuran CSS cadangan tetap berlaku.
 */
export function useFitText(
  ref: RefObject<HTMLElement | null>,
  lines: readonly string[],
  { min, max, heightShare }: FitOptions,
) {
  const key = lines.join('\n');

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const all = key.split('\n').filter(Boolean);
    let size = { width: 0, lineHeight: 0 };
    let cancelled = false;

    const apply = () => {
      if (cancelled || size.width <= 0) return;
      let cap = max;
      if (heightShare && size.lineHeight > 0) {
        const byHeight = (REF_SIZE * window.innerHeight * heightShare) / (size.lineHeight * all.length);
        cap = Math.min(max, Math.floor(byHeight * 2) / 2);
      }
      el.style.fontSize = `${fitFontSize(size.width, REF_SIZE, el.clientWidth, min, Math.max(min, cap))}px`;
    };
    const remeasure = () => {
      if (cancelled) return;
      size = measure(el, all);
      apply();
    };

    remeasure();
    void document.fonts?.ready.then(remeasure);
    const observer = new ResizeObserver(apply);
    observer.observe(el);
    window.addEventListener('resize', apply);
    return () => {
      cancelled = true;
      observer.disconnect();
      window.removeEventListener('resize', apply);
      el.style.fontSize = '';
    };
  }, [ref, key, min, max, heightShare]);
}
