// Pilih foto untuk satu field (Hero, potret Tentang, sampul seri, gambar share): dari library di draft, atau unggah
// foto baru yang langsung masuk library dan terpilih.
import { useId, useRef, useState, type ReactNode } from 'react';
import { photoVariantUrl, type Photo } from '../../../shared';
import { findPhoto } from '../../lib/content';
import { pathAttr, useEditor } from '../EditorContext';
import { getIn, setIn, type Path } from '../paths';
import { T } from '../text';
import { useUploadQueue, type UploadItem } from '../upload/queue';
import { ACCEPT_ATTR } from '../upload/resize';
import { Modal } from './Modal';

/** Foto baru dari server masuk library tanpa seri, di luar marquee, alt kosong, fokus di tengah. */
export function libraryPhoto(photo: Photo): Photo {
  return { ...photo, alt: '', caption: '', seriesId: null, inMarquee: false, focusX: 50, focusY: 50 };
}

export function Thumb({ photo, className = 'size-24' }: { photo: Photo; className?: string }) {
  const { config } = useEditor();
  return (
    <img
      src={photoVariantUrl(photo, 'sm', config.imageBaseUrl)}
      alt=""
      loading="lazy"
      className={`${className} object-cover`}
      style={{ backgroundColor: photo.color, objectPosition: `${photo.focusX}% ${photo.focusY}%` }}
    />
  );
}

export function UploadStatus({ items }: { items: UploadItem[] }) {
  if (items.length === 0) return null;
  return (
    <ul role="status" className="grid gap-1 text-sm">
      {items.map((item) => (
        <li key={item.key} className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="min-w-0 truncate">{item.name}</span>
          <span className={item.state === 'failed' ? 'font-medium text-[#ff8a75]' : 'text-muted'}>
            {T.uploadState[item.state]}
            {item.error ? `: ${item.error}` : ''}
          </span>
          {item.retry && (
            <button type="button" onClick={item.retry} className="min-h-11 underline">
              {T.retryUpload}
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

interface PhotoPickerProps {
  path: Path;
  label: string;
  help?: ReactNode;
  allowEmpty?: boolean;
}

export function PhotoPicker({ path, label, help, allowEmpty }: PhotoPickerProps) {
  const { draft, set, update, errorFor } = useEditor();
  const id = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const value = String(getIn(draft, path) ?? '');
  const photo = value ? findPhoto(draft, value) : undefined;
  const error = errorFor(path);
  const queue = useUploadQueue((uploaded) =>
    update((c) => setIn({ ...c, photos: [...c.photos, libraryPhoto(uploaded)] }, path, uploaded.id)),
  );

  return (
    <fieldset className="grid gap-3" aria-describedby={[help ? `${id}-help` : '', error ? `${id}-error` : ''].join(' ').trim() || undefined}>
      <legend className="pb-1.5 font-medium">{label}</legend>
      <div className="flex flex-wrap items-start gap-4">
        {photo ? (
          <Thumb photo={photo} className="size-24 sm:size-28" />
        ) : (
          <div className="grid size-24 place-items-center border border-dashed border-line p-2 text-center text-sm text-muted sm:size-28">
            {T.noPhoto}
          </div>
        )}
        <div className="flex min-w-0 flex-1 flex-wrap gap-2">
          <button
            type="button"
            data-path={pathAttr(path)}
            onClick={() => setLibraryOpen(true)}
            className="btn-line px-4"
          >
            {T.pickFromLibrary}
          </button>
          <button type="button" onClick={() => fileRef.current?.click()} className="btn-line px-4">
            {T.uploadNew}
          </button>
          {allowEmpty && value && (
            <button type="button" onClick={() => set(path, '')} className="min-h-11 px-2 text-sm underline">
              {T.clearPhoto}
            </button>
          )}
          <input
            ref={fileRef}
            type="file"
            accept={ACCEPT_ATTR}
            hidden
            data-upload-for={pathAttr(path)}
            onChange={(event) => {
              if (event.target.files?.length) queue.add(event.target.files);
              event.target.value = '';
            }}
          />
        </div>
      </div>
      <UploadStatus items={queue.items} />
      {help && (
        <p id={`${id}-help`} className="text-sm text-muted">
          {help}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-sm font-medium text-[#ff8a75]">
          {error}
        </p>
      )}
      <Modal
        open={libraryOpen}
        onClose={() => setLibraryOpen(false)}
        title={T.libraryTitle}
        className="m-auto max-h-[85svh] w-[min(48rem,calc(100vw-2rem))] overflow-y-auto"
      >
        {draft.photos.length === 0 ? (
          <p className="text-muted">{T.libraryEmpty}</p>
        ) : (
          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
            {draft.photos.map((p, i) => (
              <li key={p.id}>
                <button
                  type="button"
                  aria-label={p.alt || p.caption || T.photoNumber(i + 1)}
                  aria-pressed={p.id === value}
                  onClick={() => {
                    set(path, p.id);
                    setLibraryOpen(false);
                  }}
                  className="block w-full outline-offset-2 aria-pressed:outline-2 aria-pressed:outline-text"
                >
                  <Thumb photo={p} className="aspect-square w-full" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <button type="button" onClick={() => setLibraryOpen(false)} className="btn-line justify-self-start px-4">
          {T.cancel}
        </button>
      </Modal>
    </fieldset>
  );
}
