/**
 * Tiga mode gerak (PRD §9, DESIGN §6). `full` hanya di layar lebar dengan pointer halus, `light` di sentuh atau layar
 * sempit dengan amplitudo kira-kira setengahnya, `reduced` statis.
 */
export type MotionMode = 'full' | 'light' | 'reduced';

/**
 * Kondisi dasar untuk `gsap.matchMedia().add()`. Ketiganya dipantau sekaligus lalu dipetakan lewat `motionModeFrom`,
 * karena media query tidak bisa menyatakan "bukan full tetapi tetap boleh bergerak" dalam satu string.
 */
export const MOTION_CONDITIONS = {
  // gsap.matchMedia hanya memanggil fungsinya bila minimal satu kondisi cocok. Di HP ketiga kondisi di bawah
  // false, jadi tanpa kondisi yang selalu cocok ini mode `light` tidak pernah berjalan.
  any: 'all',
  wide: '(min-width: 1024px)',
  finePointer: '(hover: hover) and (pointer: fine)',
  reduced: '(prefers-reduced-motion: reduce)',
} as const;

export interface MotionFlags {
  wide: boolean;
  finePointer: boolean;
  reduced: boolean;
}

export function motionModeFrom({ wide, finePointer, reduced }: MotionFlags): MotionMode {
  if (reduced) return 'reduced';
  return wide && finePointer ? 'full' : 'light';
}

/** Mode saat ini. Tanpa `matchMedia` (jsdom, peramban sangat lama) halaman diperlakukan statis. */
export function currentMotionMode(win: Window = window): MotionMode {
  if (typeof win.matchMedia !== 'function') return 'reduced';
  return motionModeFrom({
    wide: win.matchMedia(MOTION_CONDITIONS.wide).matches,
    finePointer: win.matchMedia(MOTION_CONDITIONS.finePointer).matches,
    reduced: win.matchMedia(MOTION_CONDITIONS.reduced).matches,
  });
}
