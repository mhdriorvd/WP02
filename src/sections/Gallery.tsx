import { useCallback, useMemo, useState, type MouseEvent } from 'react';
import { PhotoViewer, type ViewerItem } from '../components/PhotoViewer';
import { ResponsiveImage } from '../components/ResponsiveImage';
import { RevealHeading } from '../components/RevealHeading';
import { SectionLabel } from '../components/SectionLabel';
import { useSite } from '../components/SiteContext';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { formatCounter, gallerySizes, marqueePhotos, rowCount, splitRows } from '../lib/content';

/**
 * Strip foto full-bleed 2–3 baris, tinggi tetap, rasio asli (DESIGN §5). Setiap baris bisa digeser sendiri dengan
 * snap ringan; ini juga bentuk permanen untuk reduced motion. Marquee otomatis, efek B, dan tombol Jeda adalah Plan 3.
 */
export function Gallery() {
  const { content, text } = useSite();
  const { gallery } = content;
  const mobile = useMediaQuery('(max-width: 767px)');
  const photos = useMemo(() => marqueePhotos(content), [content]);

  const seriesTitle = useMemo(() => new Map(content.work.series.map((s) => [s.id, s.title])), [content.work.series]);
  const items: ViewerItem[] = useMemo(
    () =>
      photos.map((photo) => ({
        photo,
        caption: photo.caption,
        group: photo.seriesId ? (seriesTitle.get(photo.seriesId) ?? '') : '',
      })),
    [photos, seriesTitle],
  );
  // Setiap foto tetap membawa urutan library-nya, karena pembagian ke baris bersifat round-robin.
  const rows = splitRows(
    photos.map((photo, index) => ({ photo, index })),
    rowCount(gallery.rows, photos.length, mobile),
  );

  const [openAt, setOpenAt] = useState<number | null>(null);
  const close = useCallback(() => setOpenAt(null), []);
  const open = (event: MouseEvent<HTMLButtonElement>, index: number) => {
    event.currentTarget.focus();
    setOpenAt(index);
  };

  return (
    <section id="gallery" className="overflow-hidden bg-bg-2 pt-24 pb-28 lg:pt-32 lg:pb-36">
      <div className="grid gap-6 px-4 sm:px-8 lg:grid-cols-12 lg:items-end lg:gap-8">
        <div className="lg:col-span-7">
          <SectionLabel id="gallery" label={gallery.label} />
          {gallery.heading && <RevealHeading className="type-display mt-6 text-[clamp(3rem,7vw,8rem)]">{gallery.heading}</RevealHeading>}
        </div>
        {gallery.intro && <p className="max-w-[46ch] text-muted lg:col-span-4 lg:col-start-9">{gallery.intro}</p>}
      </div>

      <div className="mt-12 flex flex-col gap-3 lg:mt-16 lg:gap-4">
        {rows.map((row, r) => (
          <ul
            key={r}
            data-gallery-row
            className="flex h-[clamp(132px,20vh,182px)] snap-x snap-proximity gap-3 overflow-x-auto overscroll-x-contain px-4 py-1.5 [scrollbar-color:var(--line)_transparent] [scrollbar-width:thin] sm:px-8 md:h-[clamp(192px,28vh,332px)] lg:gap-4"
          >
            {row.map(({ photo, index }) => (
              <li key={photo.id} className="h-full shrink-0 snap-start" style={{ aspectRatio: `${photo.w} / ${photo.h}` }}>
                <button
                  type="button"
                  aria-label={text.openPhoto(photo.alt.trim() || photo.caption.trim() || formatCounter(index, photos.length))}
                  onClick={(event) => open(event, index)}
                  className="block size-full"
                >
                  <ResponsiveImage photo={photo} sizes={gallerySizes(photo)} fit="cover" className="size-full" />
                </button>
              </li>
            ))}
          </ul>
        ))}
      </div>

      <PhotoViewer
        open={openAt !== null}
        items={items}
        startIndex={openAt ?? 0}
        title={gallery.heading || text.nav.gallery}
        onClose={close}
      />
    </section>
  );
}
