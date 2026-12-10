import { ResponsiveImage } from '../components/ResponsiveImage';
import { RevealHeading } from '../components/RevealHeading';
import { SectionLabel } from '../components/SectionLabel';
import { useSite } from '../components/SiteContext';
import { findPhoto, formatStat } from '../lib/content';

/**
 * Asimetris (DESIGN §5): potret 5/12 kiri, teks 7/12, stat satu baris. HP: potret, teks, stat 2×2.
 * Plan 3 memasang curtain reveal dan parallax di dalam bingkai potret, serta counter di angka stat.
 */
export function About() {
  const { content } = useSite();
  const { about, meta } = content;
  const portrait = findPhoto(content, about.portraitPhotoId);
  const paragraphs = about.paragraphs.filter((p) => p.trim() !== '');

  return (
    <section id="about" className="bg-bg px-4 pt-24 pb-28 sm:px-8 lg:pt-36 lg:pb-40">
      <div className="grid gap-12 lg:grid-cols-12 lg:gap-x-8">
        {portrait && (
          <figure className="lg:col-span-5 lg:pt-3">
            {/* Bingkai tetap 4:5; pembungkus gambar disiapkan untuk parallax Plan 3 tanpa mengubah markup luar. */}
            <div className="relative aspect-[4/5] overflow-hidden bg-surface">
              <div className="absolute inset-0" data-parallax>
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
          {paragraphs.length > 0 && (
            <div className="mt-10 max-w-[62ch] space-y-5 text-muted lg:mt-12">
              {paragraphs.map((p, i) => (
                <p key={i} className={i === 0 ? 'text-text text-lg' : undefined}>
                  {p}
                </p>
              ))}
            </div>
          )}

          {about.stats.length > 0 && (
            <ul className="mt-14 grid grid-cols-2 gap-x-6 gap-y-10 border-t border-line pt-8 sm:flex sm:flex-wrap sm:gap-x-14 lg:mt-20">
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
