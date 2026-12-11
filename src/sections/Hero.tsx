import { useEffect, useRef, useState } from 'react';
import { Highlight } from '../components/Highlight';
import { HeroLanyardSlot } from '../components/HeroLanyardSlot';
import { ResponsiveImage } from '../components/ResponsiveImage';
import { useSite } from '../components/SiteContext';
import { useFitText } from '../hooks/useFitText';
import { findPhoto, heroOpensCv, resolveCta, socialLinks, type ResolvedLink } from '../lib/content';
import { lanyardCard } from '../lib/lanyard';
import { gsap, SplitText } from '../motion/gsap';
import type { IntroKind } from '../motion/intro';
import { onIntroExit, resolveIntro } from '../motion/introState';
import { useMotion } from '../motion/useMotion';
import { sanitizeHttpUrl } from '../utils/url';

function linkProps(link: ResolvedLink) {
  return link.external ? { href: link.href, target: '_blank', rel: 'noopener noreferrer' } : { href: link.href };
}

/** Nama sependek ini muncul per huruf di desktop penuh; yang lebih panjang per baris (PRD §9.3). */
const CHAR_REVEAL_MAX = 16;

/**
 * Foto penuh layar, teks di kiri bawah, nama raksasa (DESIGN §5). Gerak: reveal setelah preloader (PRD §9.2).
 * Tanpa gerak (reduced motion, tanpa JS gerak) semuanya statis dalam keadaan akhir.
 */
export function Hero() {
  const { content, text, config } = useSite();
  const { hero, meta } = content;
  const photo = findPhoto(content, hero.photoId);
  const sectionRef = useRef<HTMLElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const mediaRef = useRef<HTMLDivElement>(null);
  const shadeRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const nameRef = useRef<HTMLHeadingElement>(null);
  const eyebrowRef = useRef<HTMLParagraphElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const footRef = useRef<HTMLDivElement>(null);
  const lanyardRef = useRef<HTMLDivElement>(null);
  // Indikator Scroll bergerak hanya sampai scroll pertama (DESIGN §6 aturan 2).
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    if (scrolled) return;
    const onScroll = () => setScrolled(true);
    window.addEventListener('scroll', onScroll, { passive: true, once: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [scrolled]);
  /** Reveal nama sudah diputar sekali; mode yang berganti di tengah sesi tidak memutarnya lagi. */
  const revealedRef = useRef(false);
  const lines = [hero.nameLine1, hero.nameLine2].filter((line) => line.trim() !== '');
  useFitText(nameRef, lines, { min: 40, max: 320, heightShare: 0.58 });

  const primary = resolveCta(hero.primaryCta.target, content);
  const secondary = hero.secondaryCta.visible ? resolveCta(hero.secondaryCta.target, content) : null;
  // Bila salah satu tombol sudah membuka CV, tautan kecil "Unduh CV" tidak ditampilkan lagi.
  const cvUrl = meta.cv.visible && !heroOpensCv(content) ? sanitizeHttpUrl(meta.cv.url) : '';
  const socials = hero.socials ? socialLinks(content, text.website) : [];
  // Kartu lanyard (desktop) berisi foto potret About; tanpa potret, nama tetap selebar layar.
  const card = lanyardCard(content);

  useMotion(
    sectionRef,
    (mode, context) => {
      const section = sectionRef.current;
      const name = nameRef.current;
      if (mode === 'reduced' || !section || !name) return;
      const intro = resolveIntro(content.intro.enabled);
      const rest = [eyebrowRef.current, bodyRef.current, footRef.current].filter((el) => el !== null);
      const frame = frameRef.current;
      const media = mediaRef.current;
      const shade = shadeRef.current;
      const textBlock = textRef.current;
      const lanyard = lanyardRef.current;
      // Desktop penuh memakai karakter nama untuk efek A, jadi split-nya disimpan; mode ringan cukup baris.
      let split: SplitText | null = null;
      const splitName = () =>
        (split ??= SplitText.create(name, {
          type: mode === 'full' ? 'lines,chars' : 'lines',
          mask: 'lines',
          aria: 'auto',
        }));

      /** Efek A (PRD §8.5): hero di-pin dan tertutup bagian berikutnya; foto mengecil, menggelap, nama merenggang. */
      const curtain = () => {
        if (!frame || !media || !shade || !textBlock) return;
        if (mode === 'full') {
          const chars = splitName().chars;
          const box = name.getBoundingClientRect();
          const center = box.left + box.width / 2;
          const tl = gsap
            .timeline({
              scrollTrigger: { trigger: section, start: 'top top', end: '+=100%', pin: true, pinSpacing: false, scrub: true },
            })
            .to(frame, { scale: 0.88, borderRadius: 14, ease: 'none' }, 0)
            .to(shade, { opacity: 0.55, ease: 'none' }, 0)
            .to(media, { yPercent: 12, scale: 1.05, ease: 'none' }, 0)
            .to(
              chars,
              {
                x: (_i: number, el: Element) => {
                  const r = el.getBoundingClientRect();
                  return (r.left + r.width / 2 - center) * 0.35;
                },
                ease: 'none',
              },
              0,
            )
            .to(textBlock, { yPercent: -25, autoAlpha: 0, ease: 'none' }, 0.1);
          // Kartu lanyard ikut pergi bersama teks, tidak mengambang di atas foto yang mengecil.
          if (lanyard) tl.to(lanyard, { autoAlpha: 0, ease: 'none' }, 0.1);
        } else {
          gsap
            .timeline({ scrollTrigger: { trigger: section, start: 'top top', end: 'bottom top', scrub: true } })
            .to(frame, { scale: 0.92, ease: 'none' }, 0)
            .to(shade, { opacity: 0.5, ease: 'none' }, 0)
            .to(media, { yPercent: 8, ease: 'none' }, 0);
        }
      };

      const reveal = (kind: IntroKind) => {
        const byChars = mode === 'full' && (name.textContent ?? '').replace(/\s/g, '').length <= CHAR_REVEAL_MAX;
        const parts = splitName();
        gsap.set(name, { autoAlpha: 1 });
        const nameAt = kind === 'full' ? 0.45 : kind === 'short' ? 0.15 : 0;
        const tl = gsap.timeline({
          onComplete: () => {
            revealedRef.current = true;
            context.add(() => {
              // Mode ringan tidak memakai karakter lagi: DOM nama dikembalikan utuh (§9.9).
              if (mode !== 'full') {
                parts.revert();
                split = null;
              }
              curtain();
            });
          },
        });
        if (kind !== 'none' && media) {
          tl.fromTo(media, { scale: 1.15 }, { scale: 1, duration: 1.4, ease: 'power3.out' }, 0);
        }
        tl.from(
          byChars ? parts.chars : parts.lines,
          { yPercent: 100, duration: 0.9, ease: 'power4.out', stagger: byChars ? 0.04 : 0.08 },
          nameAt,
        );
        if (kind !== 'none' && rest.length > 0) {
          tl.to(rest, { autoAlpha: 1, y: 0, duration: 0.8, ease: 'power4.out', stagger: 0.08 }, nameAt + 0.3);
        }
        return tl;
      };

      if (intro.phase === 'pending') {
        // Disembunyikan di bawah preloader, lalu muncul saat panelnya terbuka.
        gsap.set(name, { autoAlpha: 0 });
        gsap.set(rest, { autoAlpha: 0, y: 24 });
        return onIntroExit((kind) => {
          let timeline: gsap.core.Timeline | undefined;
          context.add(() => {
            timeline = reveal(kind);
          });
          return timeline;
        });
      }
      // Intro dimatikan pemilik: hanya nama yang muncul saat halaman dimuat. Setelah itu (atau bila mode berganti
      // di tengah sesi) efek scroll langsung dipasang.
      if (intro.kind === 'none' && !revealedRef.current) reveal('none');
      else curtain();
    },
    [content.intro.enabled],
  );

  return (
    <section
      ref={sectionRef}
      id="home"
      className="relative flex min-h-[max(36rem,100svh)] flex-col justify-end overflow-hidden bg-bg"
    >
      {photo && (
        <div ref={frameRef} data-hero-frame className="absolute inset-0 overflow-hidden bg-surface">
          <div ref={mediaRef} className="absolute inset-0">
            <ResponsiveImage
              photo={photo}
              priority
              sizes="100vw"
              variants={['md', 'lg']}
              fit="cover"
              className="absolute inset-0 size-full"
            />
          </div>
          {/* Lapisan gelap efek A: menggelap saat hero tertutup bagian berikutnya. */}
          <div ref={shadeRef} aria-hidden="true" className="absolute inset-0 bg-black opacity-0" />
        </div>
      )}
      {/* Scrim tipis di atas agar navbar transparan tetap terbaca di foto yang terang. */}
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-28 bg-linear-to-b from-black/45 to-transparent" />

      {/* Scrim bawah ikut setinggi blok teks, minimal 45% layar, agar teks terbaca di foto apa pun. */}
      <div ref={textRef} className="relative min-h-[45svh] shrink-0 bg-[linear-gradient(to_bottom,transparent,rgb(0_0_0/0.5)_35%,var(--scrim))] px-4 pt-24 pb-6 sm:px-8 lg:pb-8 flex flex-col justify-end">
        {hero.eyebrow && (
          <p ref={eyebrowRef} className="type-mono">
            {hero.eyebrow}
          </p>
        )}
        {/* Dengan kartu lanyard, nama memakai 58% lebar desktop agar kartu di kanan tidak menutupinya. */}
        <h1
          ref={nameRef}
          className={`type-display mt-3 text-[clamp(2.5rem,16vw,20rem)] leading-[0.84] ${card ? 'lg:max-w-[58%]' : ''}`}
        >
          {lines.map((line, i) => (
            <span key={i} className="block">
              <Highlight text={line} />
              {i < lines.length - 1 ? ' ' : ''}
            </span>
          ))}
        </h1>

        <div ref={bodyRef} className="mt-6 flex flex-col gap-6 lg:mt-8 lg:flex-row lg:items-end lg:justify-between lg:gap-16">
          {hero.tagline && <p className="max-w-[46ch] text-base whitespace-pre-line lg:text-lg">{hero.tagline}</p>}
          {(primary || secondary || cvUrl || socials.length > 0) && (
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
              {primary && (
                <a
                  {...linkProps(primary)}
                  className={hero.primaryCta.target === 'whatsapp' ? 'btn-accent' : 'btn-line'}
                >
                  {hero.primaryCta.label}
                </a>
              )}
              {secondary && (
                <a {...linkProps(secondary)} className="inline-flex min-h-11 items-center link-underline">
                  {hero.secondaryCta.label}
                </a>
              )}
              {cvUrl && (
                <a
                  href={cvUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center type-mono link-underline"
                >
                  {text.downloadCv}
                </a>
              )}
              {socials.length > 0 && (
                <ul aria-label={text.socialLinks} className="flex flex-wrap items-center gap-x-6">
                  {socials.map((link) => (
                    <li key={link.id}>
                      <a
                        href={link.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-11 items-center link-underline"
                      >
                        {link.label}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        <div ref={footRef} className="mt-8 flex items-end justify-between gap-6 type-mono text-muted">
          <span aria-hidden="true" data-scrolled={scrolled} className="scroll-cue inline-flex items-center gap-3">
            <span className="scroll-cue-line" />
            {text.scroll}
          </span>
          {hero.cornerLabel && <span className="text-right">{hero.cornerLabel}</span>}
        </div>
      </div>

      {/* Kartu lanyard di kanan. Kotaknya berhenti 13rem dari bawah hero, di atas tombol dan sosmed hero (±8rem
          dari bawah), karena kanvasnya menangkap klik di seluruh kotak. Talinya memudar di bawah navbar agar tidak melintang
          di atas menu. */}
      <HeroLanyardSlot
        ref={lanyardRef}
        card={card}
        introEnabled={content.intro.enabled}
        imageBaseUrl={config.imageBaseUrl}
        brand={meta.brand.trim()}
        className="absolute top-0 right-[2vw] z-10 h-[calc(100%-13rem)] w-[min(40vw,580px)] [mask-image:linear-gradient(to_bottom,transparent_64px,black_136px)]"
      />
    </section>
  );
}
