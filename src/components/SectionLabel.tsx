import { useRef } from 'react';
import { sectionNumber, type SectionId } from '../lib/content';
import { gsap } from '../motion/gsap';
import { useMotion } from '../motion/useMotion';
import { useSite } from './SiteContext';

const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

/**
 * Label bab mono, misalnya `03 / 06 · KARYA`. Nomor bab adalah penanda urutan, bukan aksen (DESIGN §2).
 * Efek D: setiap digit nomor bab saat ini adalah kolom 0–9 yang bergulir ke digitnya saat label masuk layar.
 * Kolom itu `aria-hidden`; pembaca layar mendapat nomornya sekali sebagai teks biasa. Tanpa gerak, kolom sudah
 * berhenti di digitnya lewat CSS.
 */
export function SectionLabel({ id, label, className = '' }: { id: SectionId | 'home'; label: string; className?: string }) {
  const { content } = useSite();
  const number = sectionNumber(content, id);
  const [current, total] = number.split(' / ');
  const ref = useRef<HTMLParagraphElement>(null);

  useMotion(
    ref,
    (mode) => {
      const columns = ref.current?.querySelectorAll<HTMLElement>('[data-odometer]');
      if (mode === 'reduced' || !columns?.length) return;
      gsap.fromTo(
        columns,
        // `y: 0` karena GSAP membaca translateY(%) dari style statis sebagai piksel.
        { yPercent: 0, y: 0 },
        {
          y: 0,
          yPercent: (i: number) => -10 * Number(columns[i].dataset.odometer),
          duration: 0.9,
          ease: 'power4.out',
          stagger: 0.08,
          scrollTrigger: { trigger: ref.current, start: 'top 85%', once: true },
        },
      );
    },
    [number],
  );

  return (
    <p ref={ref} className={`type-mono flex flex-wrap gap-x-3 text-muted ${className}`}>
      <span className="text-text">
        <span className="sr-only">{number}</span>
        {total !== undefined && (
          <span aria-hidden="true" className="inline-flex">
            {Array.from(current, (digit, i) => (
              <span key={i} className="inline-block h-[1lh] overflow-hidden">
                <span
                  data-odometer={digit}
                  className="block"
                  style={{ transform: `translateY(${-10 * Number(digit)}%)` }}
                >
                  {DIGITS.map((d) => (
                    <span key={d} className="block h-[1lh]">
                      {d}
                    </span>
                  ))}
                </span>
              </span>
            ))}
            <span className="whitespace-pre">{` / ${total}`}</span>
          </span>
        )}
      </span>
      {label && (
        <>
          <span aria-hidden="true">·</span>
          <span>{label}</span>
        </>
      )}
    </p>
  );
}
