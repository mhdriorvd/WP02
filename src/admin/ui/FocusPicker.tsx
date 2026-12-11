// Titik fokus foto (focusX/focusY, 0–100): menentukan bagian yang tetap terlihat saat foto dipotong.
import { useId, type KeyboardEvent, type MouseEvent } from 'react';
import { photoVariantUrl } from '../../../shared';
import { useEditor } from '../EditorContext';
import { T } from '../text';

const clamp = (n: number) => Math.min(100, Math.max(0, Math.round(n)));
const KEY_STEP: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

export function FocusPicker({ photoId }: { photoId: string }) {
  const { draft, update, config } = useEditor();
  const id = useId();
  const index = draft.photos.findIndex((p) => p.id === photoId);
  if (index < 0) return null;
  const photo = draft.photos[index];
  const url = photoVariantUrl(photo, 'md', config.imageBaseUrl);
  const position = `${photo.focusX}% ${photo.focusY}%`;

  const setFocus = (x: number, y: number) =>
    update((c) => ({
      ...c,
      photos: c.photos.map((p) => (p.id === photoId ? { ...p, focusX: clamp(x), focusY: clamp(y) } : p)),
    }));

  const onClick = (event: MouseEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    setFocus(((event.clientX - rect.left) / rect.width) * 100, ((event.clientY - rect.top) / rect.height) * 100);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = KEY_STEP[event.key];
    if (!step) return;
    event.preventDefault();
    const size = event.shiftKey ? 10 : 1;
    setFocus(photo.focusX + step[0] * size, photo.focusY + step[1] * size);
  };

  return (
    <div className="grid gap-3">
      <p id={`${id}-label`} className="font-medium">
        {T.focusLabel}
      </p>
      <p id={`${id}-help`} className="text-sm text-muted">
        {T.focusHelp}
      </p>
      <div
        role="group"
        tabIndex={0}
        aria-labelledby={`${id}-label`}
        aria-describedby={`${id}-help ${id}-value`}
        onClick={onClick}
        onKeyDown={onKeyDown}
        className="relative w-full max-w-md cursor-crosshair touch-manipulation"
        style={{ backgroundColor: photo.color, aspectRatio: `${photo.w} / ${photo.h}` }}
      >
        <img src={url} alt="" draggable={false} className="absolute inset-0 size-full select-none" />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute size-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.7)]"
          style={{ left: `${photo.focusX}%`, top: `${photo.focusY}%` }}
        />
      </div>
      <p id={`${id}-value`} className="type-mono text-muted" aria-live="polite">
        {T.focusValue(photo.focusX, photo.focusY)}
      </p>
      <div className="flex flex-wrap items-end gap-4">
        <figure className="grid gap-1">
          <img src={url} alt="" className="aspect-[16/9] w-48 object-cover" style={{ objectPosition: position, backgroundColor: photo.color }} />
          <figcaption className="text-sm text-muted">{T.cropWide}</figcaption>
        </figure>
        <figure className="grid gap-1">
          <img src={url} alt="" className="aspect-[9/16] w-20 object-cover" style={{ objectPosition: position, backgroundColor: photo.color }} />
          <figcaption className="text-sm text-muted">{T.cropTall}</figcaption>
        </figure>
      </div>
    </div>
  );
}
