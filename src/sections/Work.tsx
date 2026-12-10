import { useCallback, useMemo, useState, type MouseEvent } from 'react';
import { IconArrowRight } from '../components/Icons';
import { PhotoViewer, type ViewerItem } from '../components/PhotoViewer';
import { ResponsiveImage } from '../components/ResponsiveImage';
import { RevealHeading } from '../components/RevealHeading';
import { SectionLabel } from '../components/SectionLabel';
import { useSite } from '../components/SiteContext';
import { seriesWithPhotos, type SeriesEntry } from '../lib/content';
import './work.css';

const two = (n: number) => String(n).padStart(2, '0');

/**
 * Lebar tampil cover, sejajar dengan `work.css`: grid 2 kolom (desktop penuh, atau reduced motion ≥ 768 px), grid
 * 1 kolom (reduced motion di HP), selain itu kartu carousel `min(80vw, 28rem)`.
 */
const COVER_SIZES = [
  '(prefers-reduced-motion: reduce) and (min-width: 768px) 48vw',
  '(prefers-reduced-motion: reduce) 100vw',
  '(min-width: 1024px) and (hover: hover) 48vw',
  'min(80vw, 28rem)',
].join(', ');

/** Rasio kartu mengikuti cover, dibatasi 4:5 (tegak) sampai 3:2 (melebar). */
function coverRatio(entry: SeriesEntry): number {
  return Math.min(1.5, Math.max(0.8, entry.cover.w / entry.cover.h));
}

function seriesTitle(entry: SeriesEntry, index: number): string {
  return entry.series.title.trim() || two(index + 1);
}

/**
 * Kartu seri bernomor frame (DESIGN §5). Klik membuka viewer seri; fokus kembali ke kartu saat viewer ditutup.
 * Trek horizontal yang di-pin, parallax, tilt, dan efek F adalah Plan 3.
 */
export function Work() {
  const { content, text, visible } = useSite();
  const { work } = content;
  const entries = seriesWithPhotos(content);
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const close = useCallback(() => setOpenIndex(null), []);

  const open = (event: MouseEvent<HTMLButtonElement>, index: number) => {
    // Safari tidak memfokuskan tombol saat diklik; fokus dipasang di sini agar viewer bisa mengembalikannya.
    event.currentTarget.focus();
    setOpenIndex(index);
  };

  const opened = openIndex === null ? null : entries[openIndex];
  const viewerItems: ViewerItem[] = useMemo(
    () => (opened ? opened.photos.map((photo) => ({ photo, caption: photo.caption, group: opened.series.title })) : []),
    [opened],
  );

  return (
    <section
      id="work"
      className="px-[var(--section-pad)] pt-28 pb-24 [--section-pad:1rem] sm:[--section-pad:2rem] lg:pt-40 lg:pb-32"
    >
      <div className="grid gap-6 lg:grid-cols-12 lg:items-end lg:gap-8">
        <div className="lg:col-span-8">
          <SectionLabel id="work" label={work.label} />
          {work.heading && <RevealHeading className="type-display mt-6 text-[clamp(3rem,7vw,8rem)]">{work.heading}</RevealHeading>}
        </div>
        {work.intro && <p className="max-w-[46ch] text-muted lg:col-span-4">{work.intro}</p>}
      </div>

      <p className="work-swipe type-mono mt-12 items-center gap-2 text-muted" aria-hidden="true">
        {text.swipe}
        <IconArrowRight width={18} height={18} />
      </p>

      <ul className="work-track mt-4 lg:mt-16">
        {entries.map((entry, i) => (
          // Hanya judul yang menjadi tombol (nama aksesibel "Buka seri X" memuat teks yang terlihat, WCAG 2.5.3);
          // `after:` merentangkan area kliknya ke seluruh kartu, dan ring fokus digambar di kartu.
          <li
            key={entry.series.id}
            className="relative min-w-0 border border-line p-3 transition-colors hover:border-muted has-[button:focus-visible]:outline-2 has-[button:focus-visible]:outline-offset-3 has-[button:focus-visible]:outline-text sm:p-4"
          >
            <div className="max-h-[68svh] w-full overflow-hidden bg-surface" style={{ aspectRatio: coverRatio(entry) }}>
              <ResponsiveImage
                photo={entry.cover}
                sizes={COVER_SIZES}
                variants={['sm', 'md', 'lg']}
                fit="cover"
                className="size-full"
              />
            </div>
            <p className="mt-4 flex items-baseline justify-between gap-4 type-mono text-muted">
              <span>{two(i + 1)}</span>
              <span className="text-right">
                {[entry.series.meta, text.photoCount(entry.photos.length)].filter(Boolean).join(' · ')}
              </span>
            </p>
            <h3 className="type-display mt-3 text-[clamp(2rem,4vw,3.5rem)]">
              <button
                type="button"
                aria-label={text.openSeries(seriesTitle(entry, i))}
                onClick={(event) => open(event, i)}
                className="text-left uppercase after:absolute after:inset-0 focus-visible:outline-none"
              >
                {seriesTitle(entry, i)}
              </button>
            </h3>
            {entry.series.description && (
              <p className="mt-3 max-w-[52ch] text-sm text-muted">{entry.series.description}</p>
            )}
          </li>
        ))}
      </ul>

      {visible.includes('gallery') && (
        <p className="mt-10 flex justify-end">
          <a href="#gallery" className="inline-flex min-h-11 items-center type-mono link-underline">
            {text.toGallery}
          </a>
        </p>
      )}

      <PhotoViewer
        open={opened !== null}
        items={viewerItems}
        startIndex={0}
        title={opened ? seriesTitle(opened, openIndex ?? 0) : ''}
        onClose={close}
      />
    </section>
  );
}
