import { useLayoutEffect, type RefObject } from 'react';
import { gsap, motionSupported } from './gsap';
import { MOTION_CONDITIONS, motionModeFrom, type MotionFlags, type MotionMode } from './modes';

/**
 * `context` adalah konteks matchMedia: animasi yang dibuat nanti (di callback event) dibungkus `context.add(() => …)`
 * agar ikut di-revert.
 */
type MotionSetup = (mode: MotionMode, context: gsap.Context) => void | (() => void);

/**
 * Satu `gsap.matchMedia()` per komponen (PRD §8.4). `setup` dijalankan ulang setiap mode berubah; semua tween,
 * ScrollTrigger, dan SplitText yang dibuatnya ber-scope `scope` dan di-revert saat mode berubah, deps berubah,
 * atau komponen dilepas. Keadaan awal animasi dipasang di sini (bukan di CSS), jadi tanpa JS gerak halaman tetap utuh.
 * `setup` yang melempar error dicatat sekali lalu di-revert seluruhnya: komponen tetap tampil tanpa gerak.
 */
export function useMotion(scope: RefObject<HTMLElement | null>, setup: MotionSetup, deps: unknown[]): void {
  useLayoutEffect(() => {
    if (!motionSupported || !scope.current) return;
    const mm = gsap.matchMedia(scope.current);
    let failed = false;
    mm.add(MOTION_CONDITIONS, (context) => {
      try {
        return setup(motionModeFrom(context.conditions as unknown as MotionFlags), context);
      } catch (error) {
        // Gerak adalah lapisan tambahan: error di sini tidak boleh menjatuhkan halaman (Review Focus 5).
        failed = true;
        console.error('[motion] efek gerak dilewati:', error);
      }
    });
    // Revert membuang keadaan awal yang sudah sempat dipasang, sehingga konten tampil dalam keadaan akhir.
    if (failed) mm.revert();
    return () => mm.revert();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
