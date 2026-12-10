import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import { photoSrcSet, type Photo } from '../../shared';
import { useModalDialog } from '../hooks/useModalDialog';
import { formatCounter } from '../lib/content';
import { uiText } from '../lib/uiText';
import { IconArrowLeft, IconArrowRight, IconClose } from './Icons';
import { ResponsiveImage } from './ResponsiveImage';
import { useOptionalSite } from './SiteContext';

export interface ViewerItem {
  photo: Photo;
  caption: string;
  /** Nama kelompok foto, misalnya judul seri. */
  group: string;
}

const VARIANTS = ['md', 'lg'] as const;
const SWIPE_MIN_PX = 50;

interface PhotoViewerProps {
  open: boolean;
  items: readonly ViewerItem[];
  startIndex: number;
  /** Nama dialog untuk pembaca layar. */
  title: string;
  onClose: () => void;
}

/**
 * Viewer layar penuh untuk seri (Karya) dan lightbox (Galeri). Navigasi melingkar lewat tombol, panah keyboard, dan
 * swipe. Fokus terkunci, Esc menutup, dan fokus kembali ke pemicu (useModalDialog). Tidak pernah tampil dengan 0 foto
 * (Review Focus 3). Animasi masuk dan efek F (kartu membesar menjadi viewer) adalah Plan 3.
 */
export function PhotoViewer({ open, items, startIndex, title, onClose }: PhotoViewerProps) {
  const site = useOptionalSite();
  const text = site?.text ?? uiText('id');
  const imageBaseUrl = site?.config.imageBaseUrl ?? '';
  const total = items.length;
  const active = open && total > 0;

  const [index, setIndex] = useState(startIndex);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setIndex(startIndex);
  }
  const current = total > 0 ? ((index % total) + total) % total : 0;

  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const prev = useCallback(() => setIndex((i) => (i - 1 + total) % total), [total]);
  const next = useCallback(() => setIndex((i) => (i + 1) % total), [total]);
  useModalDialog({ open: active, dialogRef, initialFocusRef: closeRef, onClose, onArrowLeft: prev, onArrowRight: next });

  // Foto tetangga dimuat lebih dulu agar geser terasa instan.
  useEffect(() => {
    if (!active || total < 2) return;
    for (const offset of [1, -1]) {
      const photo = items[(current + offset + total) % total].photo;
      const img = new Image();
      img.sizes = '100vw';
      img.srcset = photoSrcSet(photo, imageBaseUrl, VARIANTS);
    }
  }, [active, current, items, total, imageBaseUrl]);

  const swipeStart = useRef<{ x: number; y: number } | null>(null);
  const onPointerDown = (event: PointerEvent) => {
    swipeStart.current = { x: event.clientX, y: event.clientY };
  };
  const onPointerUp = (event: PointerEvent) => {
    const start = swipeStart.current;
    swipeStart.current = null;
    if (!start || total < 2) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) > SWIPE_MIN_PX && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) next();
      else prev();
    }
  };

  if (!active) return null;
  const item = items[current];
  const controlClass =
    'inline-flex size-11 items-center justify-center text-text transition-colors hover:bg-surface disabled:opacity-40';

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      tabIndex={-1}
      className="fixed inset-0 z-[70] flex flex-col bg-bg"
    >
      <div className="flex min-h-16 items-center justify-between gap-4 px-4 sm:px-8">
        <p data-testid="viewer-counter" aria-live="polite" className="type-mono text-muted">
          {formatCounter(current, total)}
        </p>
        <button ref={closeRef} type="button" onClick={onClose} className="-mr-2.5 inline-flex min-h-11 items-center gap-2 px-2.5 type-mono">
          {text.close}
          <IconClose />
        </button>
      </div>

      <div
        data-testid="viewer-stage"
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => (swipeStart.current = null)}
        className="relative min-h-0 flex-1 touch-pan-y select-none px-4 sm:px-8"
      >
        <ResponsiveImage
          key={item.photo.id}
          photo={item.photo}
          priority
          sizes="100vw"
          variants={VARIANTS}
          fit="contain"
          className="size-full"
          style={{ backgroundColor: 'transparent' }}
        />
      </div>

      <div className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-end sm:justify-between sm:gap-8 sm:px-8 sm:py-6">
        <div className="min-w-0">
          {item.caption && <p className="max-w-[60ch]">{item.caption}</p>}
          {item.group && <p className="type-mono mt-1 text-muted">{item.group}</p>}
        </div>
        {total > 1 && (
          <div className="flex shrink-0 gap-2 self-end">
            <button type="button" onClick={prev} aria-label={text.prevPhoto} className={controlClass}>
              <IconArrowLeft />
            </button>
            <button type="button" onClick={next} aria-label={text.nextPhoto} className={controlClass}>
              <IconArrowRight />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
