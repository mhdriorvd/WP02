import { useRef, type ReactNode } from 'react';
import { revealHeading } from '../motion/reveal';
import { useMotion } from '../motion/useMotion';

/** Judul bagian (`h2`) yang naik per baris saat masuk layar (PRD §9.9). Tanpa gerak tampil biasa. */
export function RevealHeading({ className, children }: { className: string; children: ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useMotion(
    ref,
    (mode) => {
      if (ref.current) revealHeading(ref.current, mode);
    },
    [children],
  );
  return (
    <h2 ref={ref} className={className}>
      {children}
    </h2>
  );
}
