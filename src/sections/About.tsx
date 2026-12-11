import { useRef } from 'react';
import { ResponsiveImage } from '../components/ResponsiveImage';
import { RevealHeading } from '../components/RevealHeading';
import { SectionLabel } from '../components/SectionLabel';
import { useSite } from '../components/SiteContext';
import { findPhoto, formatStat } from '../lib/content';
import { statFrame } from '../motion/counter';
import { gsap } from '../motion/gsap';
import { curtainReveal } from '../motion/reveal';
import { useMotion } from '../motion/useMotion';

/** Pembungkus parallax lebih tinggi dari bingkai: 118% dengan `top -9%`, jadi geser ±7% tidak memperlihatkan tepi. */
const PARALLAX_HEIGHT = '118%';
const PARALLAX_TOP = '-9%';

/**
 * Asimetris (DESIGN §5): potret 5/12 kiri, teks 7/12, stat satu baris. HP: potret, teks, stat 2×2.
 * Gerak: tirai pada potret, parallax di dalam bingkainya, dan angka stat yang menghitung naik (PRD §9.4).
 */
export function About() {
  const { content } = useSite();
  const { about, meta } = content;
  const portrait = findPhoto(content, about.portraitPhotoId);
  const paragraphs = about.paragraphs.filter((p) => p.trim() !== '');
  const sectionRef = useRef<HTMLElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const parallaxRef = useRef<HTMLDivElement>(null);
  const statsRef = useRef<HTMLUListElement>(null);

  useMotion(
    sectionRef,
    (mode) => {
      if (mode === 'reduced') return;
      const cleanups: Array<() => void> = [];
      const frame = frameRef.current;
      const parallax = parallaxRef.current;
      if (frame && parallax) {
        cleanups.push(curtainReveal(frame, parallax.querySelector('img'), mode));
        const amount = mode === 'full' ? 7 : 4;
        gsap.set(parallax, { top: PARALLAX_TOP, height: PARALLAX_HEIGHT });
        gsap.fromTo(
          parallax,
          { yPercent: -amount },
          {
            yPercent: amount,
            ease: 'none',
            scrollTrigger: { trigger: sectionRef.current, start: 'top bottom', end: 'bottom top', scrub: true },
          },
        );
      }

      const list = statsRef.current;
      const values = list ? [...list.querySelectorAll<HTMLElement>('[data-stat-value]')] : [];
      if (list && values.length === about.stats.length) {
        // Ubah isi node teks milik React (bukan `textContent`), agar React tetap memegang node yang sama.
        const nodes = values.map((el) => el.firstChild).filter((n): n is Text => n instanceof Text);
        if (nodes.length === values.length) {
          // Lebar akhir dikunci selama menghitung, agar stat di sebelahnya tidak ikut bergeser.
          values.forEach((el) => (el.style.minWidth = `${el.offsetWidth}px`));
          const state = { p: 0 };
          const draw = () =>
            nodes.forEach((node, i) => (node.nodeValue = statFrame(about.stats[i], state.p, meta.lang)));
          draw();
          gsap.to(state, {
            p: 1,
            duration: mode === 'full' ? 1.6 : 1.2,
            ease: 'power2.out',
            onUpdate: draw,
            scrollTrigger: { trigger: list, start: 'top 70%', once: true },
          });
          cleanups.push(() => {
            state.p = 1;
            draw();
            values.forEach((el) => (el.style.minWidth = ''));
          });
        }
      }
      return () => cleanups.forEach((cleanup) => cleanup());
    },
    [about.stats, meta.lang],
  );

  return (
    <section ref={sectionRef} id="about" className="bg-bg px-4 pt-24 pb-28 sm:px-8 lg:pt-36 lg:pb-40">
      <div className="grid gap-12 lg:grid-cols-12 lg:gap-x-8">
        {portrait && (
          <figure className="lg:col-span-5 lg:pt-3">
            {/* Bingkai tetap 4:5; pembungkus gambar disiapkan untuk parallax Plan 3 tanpa mengubah markup luar. */}
            <div ref={frameRef} className="relative aspect-[4/5] overflow-hidden bg-surface">
              <div ref={parallaxRef} className="absolute inset-x-0 top-0 h-full" data-parallax>
                <ResponsiveImage
                  photo={portrait}
                  sizes="(min-width: 1024px) 42vw, 100vw"
                  fit="cover"
                  className="size-full"
                />
              </div>
            </div>
          </figure>
        )}

        <div className={portrait ? 'lg:col-span-7' : 'lg:col-span-10'}>
          <SectionLabel id="about" label={about.label} />
          {about.heading && (
            <RevealHeading className="type-display mt-6 text-[clamp(3rem,8vw,9rem)]">{about.heading}</RevealHeading>
          )}
          {/* Paragraf selebar kolom, dan statistik merentang penuh, sehingga keduanya berakhir di tepi kanan yang sama. */}
          {paragraphs.length > 0 && (
            <div className="mt-10 space-y-5 text-muted lg:mt-12">
              {paragraphs.map((p, i) => (
                <p key={i} className={i === 0 ? 'text-text text-lg' : undefined}>
                  {p}
                </p>
              ))}
            </div>
          )}

          {about.stats.length > 0 && (
            <ul ref={statsRef} className="mt-14 grid grid-cols-2 gap-x-6 gap-y-10 border-t border-line pt-8 sm:flex sm:flex-wrap sm:justify-between sm:gap-x-14 lg:mt-20">
              {about.stats.map((stat) => {
                const value = formatStat(stat, meta.lang);
                return (
                  <li key={stat.id} className="min-w-0">
                    <span className="sr-only">
                      {value} {stat.label}
                    </span>
                    <span aria-hidden="true" data-stat-value className="type-display block text-[clamp(2.75rem,5vw,4.5rem)]">
                      {value}
                    </span>
                    <span aria-hidden="true" className="type-mono mt-2 block text-muted">
                      {stat.label}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
