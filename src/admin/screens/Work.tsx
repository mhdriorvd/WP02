import { useState } from 'react';
import { LIMITS, type PortfolioContent, type Series } from '../../../shared';
import { useEditor } from '../EditorContext';
import { newItemId, type Path } from '../paths';
import { useUploadQueue } from '../upload/queue';
import { ACCEPT_ATTR } from '../upload/resize';
import { Section, TextField } from '../ui/fields';
import { ListEditor } from '../ui/ListEditor';
import { Modal } from '../ui/Modal';
import { libraryPhoto, Thumb, UploadStatus } from '../ui/PhotoPicker';
import { SectionHeadFields } from './About';

const SLUG_MAX = 40;

/** Slug dari judul: huruf kecil, tanpa aksen, selain huruf/angka jadi tanda hubung. */
export function slugify(title: string): string {
  const base = title
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, SLUG_MAX)
    .replace(/-+$/, '');
  return base || 'seri';
}

/** Slug yang belum dipakai seri lain: `jaringan`, lalu `jaringan-2`, `jaringan-3`, dan seterusnya. */
export function uniqueSlug(title: string, taken: readonly string[]): string {
  const base = slugify(title);
  if (!taken.includes(base)) return base;
  for (let n = 2; ; n++) {
    const suffix = `-${n}`;
    const candidate = `${base.slice(0, SLUG_MAX - suffix.length).replace(/-+$/, '')}${suffix}`;
    if (!taken.includes(candidate)) return candidate;
  }
}

function setSeriesPhoto(c: PortfolioContent, photoId: string, seriesId: string | null): PortfolioContent {
  return { ...c, photos: c.photos.map((p) => (p.id === photoId ? { ...p, seriesId } : p)) };
}

function SeriesPhotos({ series, index }: { series: Series; index: number }) {
  const { draft, update } = useEditor();
  const [open, setOpen] = useState(false);
  const members = draft.photos.filter((p) => p.seriesId === series.id);
  const titleOf = (id: string | null) => draft.work.series.find((s) => s.id === id)?.title || 'seri lain';
  const queue = useUploadQueue((uploaded) =>
    update((c) => ({ ...c, photos: [...c.photos, { ...libraryPhoto(uploaded), seriesId: series.id }] })),
  );
  const setCover = (photoId: string) =>
    update((c) => ({
      ...c,
      work: { ...c.work, series: c.work.series.map((s, i) => (i === index ? { ...s, coverPhotoId: photoId } : s)) },
    }));

  return (
    <div className="grid gap-3">
      <p className="font-medium">{`Foto seri (${members.length})`}</p>
      {members.length === 0 ? (
        <p className="text-sm text-muted">Belum ada foto. Seri tanpa foto tidak tampil di situs.</p>
      ) : (
        <div className="grid gap-2">
          <p className="text-sm text-muted">Pilih sampul. Tanpa pilihan, foto pertama menjadi sampul.</p>
          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {members.map((p, i) => {
              const isCover = series.coverPhotoId === p.id || (series.coverPhotoId === '' && i === 0);
              return (
                <li key={p.id}>
                  <button
                    type="button"
                    aria-pressed={isCover}
                    aria-label={`Jadikan sampul: ${p.alt || `foto ${i + 1}`}`}
                    onClick={() => setCover(p.id)}
                    className="block w-full outline-offset-2 aria-pressed:outline-2 aria-pressed:outline-text"
                  >
                    <Thumb photo={p} className="aspect-square w-full" />
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => setOpen(true)} className="btn-line px-4">
          Atur foto seri
        </button>
        <label className="btn-line cursor-pointer px-4">
          Unggah ke seri ini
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
      </div>
      <UploadStatus items={queue.items} />
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={`Foto untuk seri ${series.title || index + 1}`}
        className="m-auto max-h-[85svh] w-[min(48rem,calc(100vw-2rem))] overflow-y-auto"
      >
        <p className="text-sm text-muted">Satu foto hanya bisa masuk satu seri. Mencentang foto dari seri lain memindahkannya ke sini.</p>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {draft.photos.map((p, i) => (
            <li key={p.id}>
              <label className="grid min-w-0 cursor-pointer grid-cols-1 gap-1">
                <Thumb photo={p} className="aspect-square w-full" />
                <span className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    aria-label={`Foto ${i + 1} di seri ini`}
                    checked={p.seriesId === series.id}
                    onChange={(e) => update((c) => setSeriesPhoto(c, p.id, e.target.checked ? series.id : null))}
                    className="size-5 shrink-0 accent-[var(--text)]"
                  />
                  <span className="min-w-0 truncate text-muted">
                    {p.seriesId && p.seriesId !== series.id ? `Di ${titleOf(p.seriesId)}` : p.alt || `Foto ${i + 1}`}
                  </span>
                </span>
              </label>
            </li>
          ))}
        </ul>
        <button type="button" onClick={() => setOpen(false)} className="btn-line justify-self-start px-4">
          Selesai
        </button>
      </Modal>
    </div>
  );
}

function SeriesFields({ path, series, index }: { path: Path; series: Series; index: number }) {
  const { update } = useEditor();
  return (
    <div className="grid gap-5">
      <TextField
        path={[...path, 'title']}
        label="Judul seri"
        afterChange={(title) =>
          update((c) => ({
            ...c,
            work: {
              ...c.work,
              series: c.work.series.map((s, i) =>
                i === index ? { ...s, slug: uniqueSlug(title, c.work.series.filter((_, j) => j !== i).map((o) => o.slug)) } : s,
              ),
            },
          }))
        }
      />
      <TextField path={[...path, 'meta']} label="Keterangan singkat" help="Misalnya tahun atau jenis proyek." />
      <TextField path={[...path, 'description']} label="Deskripsi" multiline rows={3} />
      <SeriesPhotos series={series} index={index} />
    </div>
  );
}

export function Work() {
  const { update } = useEditor();
  return (
    <>
      <Section title="Judul">
        <SectionHeadFields section="work" />
        <TextField path={['work', 'intro']} label="Kalimat pembuka" multiline rows={3} />
      </Section>

      <Section title="Seri" intro="Setiap seri berisi beberapa foto. Seri tanpa foto tidak tampil.">
        <ListEditor<Series>
          path={['work', 'series']}
          max={LIMITS.series}
          reorder
          itemLabel={(s, i) => `seri ${s.title.trim() || i + 1}`}
          addLabel="Tambah seri"
          empty="Belum ada seri."
          create={(items) => {
            const id = newItemId('se', items.map((s) => s.id));
            return { id, slug: uniqueSlug(id.replace(/^se-/, 'seri-'), items.map((s) => s.slug)), title: '', description: '', meta: '', coverPhotoId: '' };
          }}
          onRemove={(removed) =>
            update((c) => ({ ...c, photos: c.photos.map((p) => (p.seriesId === removed.id ? { ...p, seriesId: null } : p)) }))
          }
          render={(p, series, i) => <SeriesFields path={p} series={series} index={i} />}
        />
      </Section>
    </>
  );
}
