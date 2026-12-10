import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { photoSrcSet, type Photo } from '../../shared';
import { useModalDialog } from '../hooks/useModalDialog';
import { formatCounter } from '../lib/content';
import { gsap, motionSupported } from '../motion/gsap';
import { currentMotionMode } from '../motion/modes';
import { containRect, flipDelta, type Box } from '../motion/viewerFlip';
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
/** Gerak pointer di atas ini dianggap geser, sehingga klik yang menyusul tidak menutup viewer. */
const TAP_MAX_PX = 10;

interface PhotoViewerProps {
  open: boolean;
  items: readonly ViewerItem[];
  startIndex: number;
  /** Nama dialog untuk pembaca layar. */
  title: string;
  onClose: () => void;
  /**
   * Bingkai cover kartu pemicu (efek F): foto `startIndex` terbang dari kotak ini saat dibuka, dan kembali ke sana
   * saat ditutup bila foto itu yang masih tampil. Tanpa ini viewer memudar masuk dan keluar.
   */
  flipFrom?: HTMLElement | null;
}

const FADE_S = 0.3;

/** Sama dengan useMotion: tanpa dukungan gerak (jsdom, browser lama) semuanya langsung. */
const viewerMotion = () => (motionSupported ? currentMotionMode() : 'reduced');

/** Kotak `el` hanya bila terlihat di layar; kartu yang sudah tergulir keluar tidak dijadikan tujuan terbang. */
function visibleBox(el: HTMLElement | null | undefined): Box | null {
  if (!el?.isConnected) return null;
  const r = el.getBoundingClientRect();
  const visible = r.width > 0 && r.height > 0 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth;
  return visible ? { left: r.left, top: r.top, width: r.width, height: r.height } : null;
}

/**
 * Viewer layar penuh untuk seri (Karya) dan lightbox (Galeri). Navigasi melingkar lewat tombol, panah keyboard, dan
 * swipe. Fokus terkunci, Esc menutup, dan fokus kembali ke pemicu (useModalDialog). Tidak pernah tampil dengan 0 foto
 * (Review Focus 3). Masuk dan keluar dianimasikan (efek F atau pudar); reduced motion langsung, dan onClose
 * baru dipanggil setelah animasi keluar selesai sehingga fokus kembali ke pemicu tepat setelahnya.
 */
export function PhotoViewer({ open, items, startIndex, title, onClose, flipFrom }: PhotoViewerProps) {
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
  const photoRef = useRef<HTMLDivElement>(null);
  const chromeRefs = useRef<(HTMLDivElement | null)[]>([]);
  const prev = useCallback(() => setIndex((i) => (i - 1 + total) % total), [total]);
  const next = useCallback(() => setIndex((i) => (i + 1) % total), [total]);

  // Nilai terbaru untuk requestClose, agar fungsinya stabil: identitas baru akan memicu ulang useModalDialog
  // (fokus dan kunci gulir) di tengah dialog.
  const latest = useRef({ onClose, flipFrom, current: 0, startIndex, photo: items[0]?.photo });
  const motion = useRef<gsap.Context | null>(null);
  const closing = useRef(false);

  /** Kotak foto viewer yang benar-benar terlihat (`contain`) dan transform yang menaruhnya di atas kartu. */
  const flipToCard = (): gsap.TweenVars | null => {
    const { flipFrom: card, photo } = latest.current;
    const wrap = photoRef.current;
    const cardBox = visibleBox(card);
    if (!wrap || !photo || !cardBox) return null;
    const r = wrap.getBoundingClientRect();
    const shown = containRect({ left: r.left, top: r.top, width: r.width, height: r.height }, photo.w, photo.h);
    return { ...flipDelta(shown, cardBox), transformOrigin: '50% 50%' };
  };

  const requestClose = useCallback(() => {
    const state = latest.current;
    const mode = viewerMotion();
    const dialog = dialogRef.current;
    if (mode === 'reduced' || !dialog) {
      state.onClose();
      return;
    }
    if (closing.current) return;
    closing.current = true;
    motion.current?.revert();
    const ctx = gsap.context(() => {});
    motion.current = ctx;
    const done = () => {
      closing.current = false;
      latest.current.onClose();
    };
    const toCard = state.current === state.startIndex ? flipToCard() : null;
    ctx.add(() => {
      if (!toCard) {
        gsap.to(dialog, { autoAlpha: 0, duration: FADE_S, ease: 'power2.in', onComplete: done });
        return;
      }
      const duration = mode === 'full' ? 0.7 : 0.5;
      const tl = gsap.timeline({ onComplete: done });
      tl.to(chromeRefs.current, { autoAlpha: 0, duration: 0.2, ease: 'power1.in' }, 0)
        .to(dialog, { backgroundColor: 'transparent', duration: duration * 0.8, ease: 'power2.inOut' }, 0)
        .to(photoRef.current, { ...toCard, duration, ease: 'expo.inOut' }, 0);
    });
    // Semua yang dibaca ada di ref, jadi fungsinya cukup dibuat sekali.
  }, []);

  useModalDialog({ open: active, dialogRef, initialFocusRef: closeRef, onClose: requestClose, onArrowLeft: prev, onArrowRight: next });

  // Animasi masuk: efek F dari kartu, atau memudar. Status awal dipasang sebelum paint agar tidak berkedip.
  useLayoutEffect(() => {
    if (!active) return;
    closing.current = false;
    const mode = viewerMotion();
    const dialog = dialogRef.current;
    if (mode === 'reduced' || !dialog) return;
    const ctx = gsap.context(() => {
      const fromCard = flipToCard();
      if (!fromCard) {
        gsap.from(dialog, { autoAlpha: 0, duration: FADE_S, ease: 'power2.out', clearProps: 'opacity,visibility' });
        return;
      }
      const duration = mode === 'full' ? 0.7 : 0.5;
      gsap
        .timeline()
        .from(photoRef.current, { ...fromCard, duration, ease: 'expo.inOut', clearProps: 'transform' }, 0)
        .from(dialog, { backgroundColor: 'transparent', duration: duration * 0.8, ease: 'power2.inOut', clearProps: 'backgroundColor' }, 0)
        .from(chromeRefs.current, { autoAlpha: 0, duration: FADE_S, ease: 'power1.out', clearProps: 'opacity,visibility' }, duration);
    });
    motion.current = ctx;
    return () => {
      ctx.revert();
      motion.current?.revert();
      motion.current = null;
      closing.current = false;
    };
    // Hanya saat viewer terbuka atau tertutup; foto berikutnya di dalam viewer tidak dianimasikan ulang.
  }, [active]);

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
  const dragged = useRef(false);
  const onPointerUp = (event: PointerEvent) => {
    const start = swipeStart.current;
    swipeStart.current = null;
    if (!start) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    dragged.current = Math.hypot(dx, dy) > TAP_MAX_PX;
    if (total < 2) return;
    if (Math.abs(dx) > SWIPE_MIN_PX && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) next();
      else prev();
    }
  };

  latest.current = { onClose, flipFrom, current, startIndex, photo: items[startIndex]?.photo };

  // Klik di mana saja menutup viewer (koreksi owner, cek rasa 2), kecuali di tombol dan di akhir sebuah geseran.
  const onDialogClick = (event: MouseEvent) => {
    if (dragged.current) {
      dragged.current = false;
      return;
    }
    if ((event.target as HTMLElement).closest('button')) return;
    requestClose();
  };

  if (!active) return null;
  const item = items[current];
  const controlClass =
    'pointer-events-auto inline-flex size-11 items-center justify-center bg-bg/70 text-text transition-colors hover:bg-surface disabled:opacity-40';

  // Portal ke <body>: section Karya yang di-pin membuat stacking context sendiri, sehingga dialog di dalamnya akan
  // tertutup navbar dan ikut bergeser bersama pin.
  return createPortal(
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      tabIndex={-1}
      onClick={onDialogClick}
      className="fixed inset-0 z-[70] flex cursor-zoom-out flex-col bg-bg [&_button]:cursor-pointer"
    >
      <div ref={(el) => void (chromeRefs.current[0] = el)} className="flex min-h-16 items-center justify-between gap-4 px-4 sm:px-8">
        <p data-testid="viewer-counter" aria-live="polite" className="type-mono text-muted">
          {formatCounter(current, total)}
        </p>
        <button ref={closeRef} type="button" onClick={requestClose} className="-mr-2.5 inline-flex min-h-11 items-center gap-2 px-2.5 type-mono">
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
        {/* Container query: lebar foto yang terlihat = min(100cqw, 100cqh × rasio), dipakai untuk menaruh panah. */}
        <div className="relative size-full [container-type:size]">
          <div ref={photoRef} className="size-full">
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
          {total > 1 && (
            // Panah menempel di sisi foto, sejajar tengahnya (koreksi owner, cek rasa 2): tepat di luar tepi foto bila
            // ada ruang, selain itu sedikit di dalam tepinya dengan latar tipis untuk kontras. Wadahnya tidak menangkap
            // pointer agar geser di atas foto tetap jalan.
            <div
              ref={(el) => void (chromeRefs.current[2] = el)}
              className="pointer-events-none absolute inset-0"
              style={{ '--arrow-x': `max(0.5rem, calc((100cqw - min(100cqw, 100cqh * ${item.photo.w / item.photo.h})) / 2 - 3.25rem))` } as CSSProperties}
            >
              <button
                type="button"
                onClick={prev}
                aria-label={text.prevPhoto}
                className={`${controlClass} absolute top-1/2 left-[var(--arrow-x)] -translate-y-1/2`}
              >
                <IconArrowLeft />
              </button>
              <button
                type="button"
                onClick={next}
                aria-label={text.nextPhoto}
                className={`${controlClass} absolute top-1/2 right-[var(--arrow-x)] -translate-y-1/2`}
              >
                <IconArrowRight />
              </button>
            </div>
          )}
        </div>
      </div>

      <div
        ref={(el) => void (chromeRefs.current[1] = el)}
        className="min-h-16 px-4 py-4 sm:px-8 sm:py-6"
      >
        {item.caption && <p className="max-w-[60ch]">{item.caption}</p>}
        {item.group && <p className="type-mono mt-1 text-muted">{item.group}</p>}
      </div>
    </div>,
    document.body,
  );
}
