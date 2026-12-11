import { useState } from 'react';
import { LogoTile } from '../components/LogoTile';
import { RevealHeading } from '../components/RevealHeading';
import { SectionLabel } from '../components/SectionLabel';
import { useSite } from '../components/SiteContext';
import { findPhoto } from '../lib/content';
import { educationStatus, formatDuration, formatPeriod, monthsInclusive, sortByRecency } from '../lib/timeline';

/**
 * Kartu pendidikan (Plan 4), terbaru dulu. Status dihitung dari tanggal selesai. Pencapaian kartu teratas memakai
 * aksen, satu-satunya aksen di bagian ini. Gerak hanya reveal judul.
 */
export function Education() {
  const { content, text } = useSite();
  const { education, meta } = content;
  const [now] = useState(() => new Date());
  const entries = sortByRecency(education.entries);

  return (
    <section id="education" className="bg-bg-2 px-4 pt-24 pb-28 sm:px-8 lg:pt-36 lg:pb-40">
      <SectionLabel id="education" label={education.label} />
      {education.heading && (
        <RevealHeading className="type-display mt-6 text-[clamp(2.5rem,6vw,6rem)]">{education.heading}</RevealHeading>
      )}
      <ol className="mt-12 grid gap-6 md:grid-cols-2 lg:mt-16">
        {entries.map((entry, i) => {
          const logo = findPhoto(content, entry.logoPhotoId);
          const status = educationStatus(entry.end, now) === 'graduated' ? text.graduated : text.inProgress;
          const details = [entry.location, formatDuration(monthsInclusive(entry.start, entry.end, now), meta.lang)].filter(Boolean);
          return (
            <li key={entry.id} className="flex flex-col border border-line p-6 lg:p-8">
              <div className="flex items-center gap-4">
                {logo && <LogoTile photo={logo} />}
                <p className="type-mono text-muted">
                  {status} · {formatPeriod(entry.start, entry.end, meta.lang, text.present)}
                </p>
              </div>
              <h3 className="type-display mt-6 text-[clamp(1.5rem,2.4vw,2.25rem)]">{entry.institution}</h3>
              <p className="mt-2 text-lg text-text">{entry.degree}</p>
              {details.length > 0 && <p className="type-mono mt-1 text-muted">{details.join(' · ')}</p>}
              {entry.highlights.length > 0 && (
                <ul className="mt-5 list-[square] space-y-2 pl-5 text-muted marker:text-line">
                  {entry.highlights.map((h, j) => (
                    <li key={j}>{h}</li>
                  ))}
                </ul>
              )}
              {entry.milestone && (
                <p className="mt-auto pt-8">
                  <span
                    data-milestone
                    className={`type-display block border-t border-line pt-5 text-2xl ${i === 0 ? 'text-accent' : 'text-text'}`}
                  >
                    {entry.milestone}
                  </span>
                </p>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
