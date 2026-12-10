import { useRef } from 'react';
import { ResponsiveImage } from '../components/ResponsiveImage';
import { useSite } from '../components/SiteContext';
import { useFitText } from '../hooks/useFitText';
import { findPhoto, resolveCta, type ResolvedLink } from '../lib/content';
import { sanitizeHttpUrl } from '../utils/url';

function linkProps(link: ResolvedLink) {
  return link.external ? { href: link.href, target: '_blank', rel: 'noopener noreferrer' } : { href: link.href };
}

/**
 * Foto penuh layar, teks di kiri bawah, nama raksasa (DESIGN §5). Gerak efek A (pin, foto mengecil) adalah Plan 3;
 * di sini semuanya statis.
 */
export function Hero() {
  const { content, text } = useSite();
  const { hero, meta } = content;
  const photo = findPhoto(content, hero.photoId);
  const nameRef = useRef<HTMLHeadingElement>(null);
  const lines = [hero.nameLine1, hero.nameLine2].filter((line) => line.trim() !== '');
  useFitText(nameRef, lines, { min: 40, max: 320, heightShare: 0.58 });

  const primary = resolveCta(hero.primaryCta.target, content);
  const secondary = hero.secondaryCta.visible ? resolveCta(hero.secondaryCta.target, content) : null;
  const cvUrl = meta.cv.visible ? sanitizeHttpUrl(meta.cv.url) : '';

  return (
    <section id="home" className="relative flex min-h-[max(36rem,100svh)] flex-col justify-end overflow-hidden bg-surface">
      {photo && (
        <ResponsiveImage
          photo={photo}
          priority
          sizes="100vw"
          variants={['md', 'lg']}
          fit="cover"
          className="absolute inset-0 size-full"
        />
      )}
      {/* Scrim tipis di atas agar navbar transparan tetap terbaca di foto yang terang. */}
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-28 bg-linear-to-b from-black/45 to-transparent" />

      {/* Scrim bawah ikut setinggi blok teks, minimal 45% layar, agar teks terbaca di foto apa pun. */}
      <div className="relative min-h-[45svh] shrink-0 bg-[linear-gradient(to_bottom,transparent,rgb(0_0_0/0.5)_35%,var(--scrim))] px-4 pt-24 pb-6 sm:px-8 lg:pb-8 flex flex-col justify-end">
        {hero.eyebrow && <p className="type-mono">{hero.eyebrow}</p>}
        <h1 ref={nameRef} className="type-display mt-3 text-[clamp(2.5rem,16vw,20rem)] leading-[0.84]">
          {lines.map((line, i) => (
            <span key={i} className="block">
              {line}
              {i < lines.length - 1 ? ' ' : ''}
            </span>
          ))}
        </h1>

        <div className="mt-6 flex flex-col gap-6 lg:mt-8 lg:flex-row lg:items-end lg:justify-between lg:gap-16">
          {hero.tagline && <p className="max-w-[46ch] text-base lg:text-lg">{hero.tagline}</p>}
          {(primary || secondary || cvUrl) && (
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
            </div>
          )}
        </div>

        <div className="mt-8 flex items-end justify-between gap-6 type-mono text-muted">
          <span aria-hidden="true">{text.scroll}</span>
          {hero.cornerLabel && <span className="text-right">{hero.cornerLabel}</span>}
        </div>
      </div>
    </section>
  );
}
