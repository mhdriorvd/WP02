import { useRef } from 'react';
import { revealHeading } from '../motion/reveal';
import { useMotion } from '../motion/useMotion';
import { Highlight } from './Highlight';

/**
 * Judul bagian (`h2`) yang naik per baris saat masuk layar (PRD §9.9). Tanpa gerak tampil biasa. Frasa bertanda
 * `*…*` tampil berwarna aksen.
 */
export function RevealHeading({ className, text }: { className: string; text: string }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useMotion(
    ref,
    (mode) => {
      if (ref.current) revealHeading(ref.current, mode);
    },
    [text],
  );
  return (
    <h2 ref={ref} className={className}>
      <Highlight text={text} />
    </h2>
  );
}
