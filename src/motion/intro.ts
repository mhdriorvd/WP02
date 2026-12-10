// Aturan preloader (PRD §9.2), murni agar bisa diuji tanpa peramban. Nilai dari uji rasa Plan 2.
import type { MotionMode } from './modes';

/** Kunjungan ulang dalam sesi yang sama hanya mendapat split-open singkat. */
export const INTRO_SEEN_KEY = 'wp02-intro-seen';

export type IntroKind = 'full' | 'short' | 'none';

export interface IntroLimits {
  minMs: number;
  maxMs: number;
}

export function introKind({ enabled, seen, mode }: { enabled: boolean; seen: boolean; mode: MotionMode }): IntroKind {
  if (mode === 'reduced' || !enabled) return 'none';
  return seen ? 'short' : 'full';
}

/** Minimum 1,0 s; maksimum 2,5 s di desktop penuh dan 2,0 s di HP/tablet. */
export function introLimits(mode: MotionMode): IntroLimits {
  return { minMs: 1000, maxMs: mode === 'full' ? 2500 : 2000 };
}

/**
 * Progres yang dikejar counter: bobot konten 34, font 33, foto hero 33, tetapi tidak lebih cepat dari garis lurus
 * menuju 100 di `minMs` (counter tidak melompat ke 99 lalu diam). Di `maxMs` intro selesai walau belum siap.
 */
export function introTarget({
  content,
  fonts,
  hero,
  elapsedMs,
  limits,
}: {
  content: boolean;
  fonts: boolean;
  hero: boolean;
  elapsedMs: number;
  limits: IntroLimits;
}): number {
  if (elapsedMs >= limits.maxMs) return 100;
  const signals = (content ? 34 : 0) + (fonts ? 33 : 0) + (hero ? 33 : 0);
  const timeCap = (100 * elapsedMs) / limits.minMs;
  return Math.min(signals, timeCap, 100);
}

/** Satu frame counter: mendekati target 12% per frame, langsung ke target bila selisihnya < 0,5. */
export function stepCounter(shown: number, target: number): number {
  return Math.abs(target - shown) < 0.5 ? target : shown + (target - shown) * 0.12;
}
