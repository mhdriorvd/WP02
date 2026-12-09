import { useCallback, useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);

export function useSmoothScroll(enabled: boolean) {
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    if (!enabled) return;

    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let cleanupLenis: (() => void) | null = null;

    const start = () => {
      if (cleanupLenis || mediaQuery.matches) return;

      const lenis = new Lenis({
        duration: 1.05,
        easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true,
        touchMultiplier: 1.4,
      });

      lenisRef.current = lenis;
      lenis.on('scroll', ScrollTrigger.update);

      const onTick = (time: number) => {
        lenis.raf(time * 1000);
      };

      gsap.ticker.add(onTick);
      gsap.ticker.lagSmoothing(0);

      cleanupLenis = () => {
        gsap.ticker.remove(onTick);
        lenis.off('scroll', ScrollTrigger.update);
        lenis.destroy();
        lenisRef.current = null;
        cleanupLenis = null;
      };
    };

    const onPreferenceChange = () => {
      if (mediaQuery.matches) {
        cleanupLenis?.();
      } else {
        start();
      }
    };

    start();
    mediaQuery.addEventListener('change', onPreferenceChange);

    return () => {
      mediaQuery.removeEventListener('change', onPreferenceChange);
      cleanupLenis?.();
    };
  }, [enabled]);

  const scrollToTarget = useCallback((selector: string) => {
    const target = document.querySelector<HTMLElement>(selector);
    if (!target) return;

    if (lenisRef.current) {
      lenisRef.current.scrollTo(target, { offset: -20 });
    } else {
      target.scrollIntoView({ behavior: 'auto', block: 'start' });
    }
  }, []);

  return { scrollToTarget };
}
