import { LIMITS, type PortfolioContent } from '../../../shared';
import { useEditor } from '../EditorContext';
import { useUploadQueue } from '../upload/queue';
import { ACCEPT_ATTR } from '../upload/resize';
import { Section, SelectField, TextField } from '../ui/fields';
import { libraryPhoto, Thumb, UploadStatus } from '../ui/PhotoPicker';
import { SectionHeadFields } from './About';

const ROW_OPTIONS = [
  { value: 2, label: '2 rows' },
  { value: 3, label: '3 rows' },
] as const;
const SPEED_OPTIONS = [
  { value: 'slow', label: 'Slow' },
  { value: 'medium', label: 'Medium' },
] as const;

const marqueeCount = (c: PortfolioContent) => c.photos.filter((p) => p.inMarquee).length;

export function Gallery() {
  const { draft, update } = useEditor();
  const count = marqueeCount(draft);
  const full = count >= LIMITS.marquee;
  const queue = useUploadQueue((uploaded) =>
    update((c) => ({
      ...c,
      photos: [...c.photos, { ...libraryPhoto(uploaded), inMarquee: marqueeCount(c) < LIMITS.marquee }],
    })),
  );

  const toggle = (id: string, on: boolean) =>
    update((c) => {
      if (on && marqueeCount(c) >= LIMITS.marquee) return c;
      return { ...c, photos: c.photos.map((p) => (p.id === id ? { ...p, inMarquee: on } : p)) };
    });

  return (
    <>
      <Section title="Heading">
        <SectionHeadFields section="gallery" />
        <TextField path={['gallery', 'intro']} label="Intro text" multiline rows={3} />
        <SelectField path={['gallery', 'rows']} label="Number of rows" options={ROW_OPTIONS} />
        <SelectField path={['gallery', 'speed']} label="Scroll speed" options={SPEED_OPTIONS} />
      </Section>

      <Section title="Gallery photos" intro="Check the photos that scroll in the gallery.">
        <div className="flex flex-wrap items-center gap-3">
          <p className="type-mono" aria-live="polite">
            {`${count}/${LIMITS.marquee}`}
          </p>
          {full && <p className="text-sm text-muted">The gallery is full. Uncheck another photo first.</p>}
        </div>
        <label className="btn-line cursor-pointer justify-self-start px-4">
          Upload photos to the gallery
          <input
            type="file"
            accept={ACCEPT_ATTR}
            multiple
            hidden
            onChange={(event) => {
              if (event.target.files?.length) queue.add(event.target.files);
              event.target.value = '';
            }}
          />
        </label>
        <UploadStatus items={queue.items} />
        {draft.photos.length === 0 ? (
          <p className="text-muted">No photos yet. Upload photos to the gallery first.</p>
        ) : (
          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
            {draft.photos.map((p, i) => (
              <li key={p.id}>
                <label className="grid min-w-0 cursor-pointer grid-cols-1 gap-1">
                  <Thumb photo={p} className={`aspect-square w-full ${p.inMarquee ? '' : 'opacity-50'}`} />
                  <span className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      aria-label={`Photo ${i + 1} in the gallery`}
                      checked={p.inMarquee}
                      disabled={!p.inMarquee && full}
                      onChange={(e) => toggle(p.id, e.target.checked)}
                      className="size-5 shrink-0 accent-[var(--text)]"
                    />
                    <span className="min-w-0 truncate text-muted">{p.alt || `Photo ${i + 1}`}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </>
  );
}
