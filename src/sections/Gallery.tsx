import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { IconPause, IconPlay } from '../components/Icons';
import { PhotoViewer, type ViewerItem } from '../components/PhotoViewer';
import { ResponsiveImage } from '../components/ResponsiveImage';
import { RevealHeading } from '../components/RevealHeading';
import { SectionLabel } from '../components/SectionLabel';
import { plainText } from '../lib/highlight';
import { useSite } from '../components/SiteContext';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { formatCounter, gallerySizes, marqueePhotos, rowCount, splitRows } from '../lib/content';
import { gsap, ScrollTrigger } from '../motion/gsap';
import {
  MARQUEE_SPEED,
  MOBILE_SPEED_FACTOR,
  copiesNeeded,
  skewFor,
  velocityBoost,
  wrapOffset,
} from '../motion/marquee';
import type { MotionMode } from '../motion/modes';
import { useMotion } from '../motion/useMotion';

const ROW_HEIGHT = 'h-[clamp(132px,20vh,182px)] md:h-[clamp(192px,28vh,332px)]';
/** Hover baris (desktop penuh) melambat ke 0 dalam sekitar 0,4 s: konstanta waktu peluruhan eksponensial. */
const HOVER_EASE_S = 0.13;

interface MarqueeOptions {
  mode: Exclude<MotionMode, 'reduced'>;
  /** px/s, sudah termasuk faktor HP. */
  speed: number;
  paused: { current: boolean };
}

/**
 * Satu ticker gsap untuk semua baris: satu transform per baris, berhenti saat Galeri di luar layar. Efek B: kecepatan
 * scroll menambah laju (velocityBoost) dan memiringkan baris (skewFor), keduanya diredam per frame.
 */
function startMarquee(section: HTMLElement, { mode, speed, paused }: MarqueeOptions): () => void {
  const maxSkew = mode === 'full' ? 6 : 3;
  const rows = [...section.querySelectorAll<HTMLElement>('[data-marquee-row]')].map((row, i) => ({
    row,
    track: row.querySelector<HTMLElement>('[data-marquee-track]')!,
    set: row.querySelector<HTMLElement>('[data-marquee-set="0"]')!,
    // Arah kiri, kanan, kiri.
    dir: i % 2 === 0 ? -1 : 1,
    x: 0,
    setWidth: 0,
    rate: 1,
    hovered: false,
    focused: false,
  }));
  const measure = () => rows.forEach((r) => (r.setWidth = r.set.offsetWidth));
  measure();

  let velocity = 0;
  let skew = 0;
  const trigger = ScrollTrigger.create({
    trigger: section,
    start: 'top bottom',
    end: 'bottom top',
    onUpdate: (self) => (velocity = self.getVelocity()),
  });

  const tick = (_time: number, deltaMs: number) => {
    const dt = Math.min(deltaMs / 1000, 0.1);
    velocity *= 0.92;
    const still = paused.current;
    skew = still ? 0 : skew + (skewFor(velocity, maxSkew) - skew) * 0.12;
    const boost = velocityBoost(velocity);
    for (const r of rows) {
      if (r.setWidth <= 0) continue;
      // Baris dengan fokus keyboard diam di posisi yang memperlihatkan foto terfokus (lihat focusIn): tidak dibungkus
      // ulang, karena pembungkusan memindahkan set asli (tempat fokus berada) sejauh satu set.
      if (r.focused) {
        r.rate = 0;
        r.track.style.transform = `translate3d(${r.x}px, 0, 0) skewX(${skew}deg)`;
        continue;
      }
      const target = still || r.focused || (r.hovered && mode === 'full') ? 0 : 1;
      r.rate = still || r.focused ? 0 : r.rate + (target - r.rate) * (1 - Math.exp(-dt / HOVER_EASE_S));
      r.x = wrapOffset(r.x + r.dir * speed * boost * r.rate * dt, r.setWidth);
      r.track.style.transform = `translate3d(${r.x}px, 0, 0) skewX(${skew}deg)`;
    }
  };

  let running = false;
  const run = (on: boolean) => {
    if (on === running) return;
    running = on;
    if (on) gsap.ticker.add(tick);
    else gsap.ticker.remove(tick);
  };
  const observer = new IntersectionObserver(([entry]) => run(entry.isIntersecting));
  observer.observe(section);

  const cleanups = rows.map((r) => {
    const enter = () => (r.hovered = true);
    const leave = () => (r.hovered = false);
    // Hanya fokus keyboard yang menghentikan baris; klik foto (yang juga memfokuskan tombolnya) tidak. Foto yang
    // menerima fokus digeser masuk layar bila sedang di luar (WCAG 2.4.11), dengan sisa jarak setara padding halaman.
    const focusIn = (event: FocusEvent) => {
      const target = event.target as HTMLElement;
      r.focused = target.matches(':focus-visible');
      if (!r.focused) return;
      const box = target.getBoundingClientRect();
      const margin = 16;
      const shift =
        box.left < margin ? margin - box.left : box.right > innerWidth - margin ? innerWidth - margin - box.right : 0;
      if (shift === 0) return;
      r.x += shift;
      r.track.style.transform = `translate3d(${r.x}px, 0, 0) skewX(${skew}deg)`;
    };
    const focusOut = () => (r.focused = false);
    r.row.addEventListener('pointerenter', enter);
    r.row.addEventListener('pointerleave', leave);
    r.row.addEventListener('focusin', focusIn);
    r.row.addEventListener('focusout', focusOut);
    return () => {
      r.row.removeEventListener('pointerenter', enter);
      r.row.removeEventListener('pointerleave', leave);
      r.row.removeEventListener('focusin', focusIn);
      r.row.removeEventListener('focusout', focusOut);
    };
  });
  window.addEventListener('resize', measure);

  return () => {
    run(false);
    observer.disconnect();
    trigger.kill();
    window.removeEventListener('resize', measure);
    cleanups.forEach((c) => c());
    rows.forEach((r) => r.track.style.removeProperty('transform'));
  };
}

/**
 * Strip foto full-bleed 2–3 baris, tinggi tetap, rasio asli (DESIGN §5). Dengan gerak, setiap baris menjadi marquee
 * (kiri, kanan, kiri) berisi set asli dan salinan `aria-hidden` yang tidak bisa di-Tab, dengan efek B dan tombol Jeda.
 * Reduced motion dan tanpa JS gerak: strip yang digeser sendiri dengan snap ringan (Plan 2), tanpa tombol Jeda.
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

  const sectionRef = useRef<HTMLElement>(null);
  const [mode, setMode] = useState<MotionMode>('reduced');
  useMotion(
    sectionRef,
    (next) => {
      setMode(next);
      return () => setMode('reduced');
    },
    [],
  );
  const marquee = mode !== 'reduced';

  // Salinan per baris: cukup untuk menutup dua kali lebar layar, dihitung dari set asli tersempit.
  const [copies, setCopies] = useState(2);
  useLayoutEffect(() => {
    const section = sectionRef.current;
    if (!marquee || !section) return;
    const measure = () => {
      const widths = [...section.querySelectorAll<HTMLElement>('[data-marquee-set="0"]')].map((el) => el.offsetWidth);
      setCopies(Math.max(2, ...widths.map((w) => copiesNeeded(w, window.innerWidth))));
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [marquee, rows.length, photos]);

  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  useEffect(() => {
    const section = sectionRef.current;
    if (mode === 'reduced' || !section) return;
    const speed = MARQUEE_SPEED[gallery.speed] * (mobile ? MOBILE_SPEED_FACTOR : 1);
    return startMarquee(section, { mode, speed, paused: pausedRef });
  }, [mode, copies, rows.length, photos, gallery.speed, mobile]);

  const [openAt, setOpenAt] = useState<number | null>(null);
  const close = useCallback(() => setOpenAt(null), []);
  const open = (event: MouseEvent<HTMLButtonElement>, index: number) => {
    event.currentTarget.focus();
    setOpenAt(index);
  };

  return (
    <section ref={sectionRef} id="gallery" className="overflow-hidden bg-bg-2 pt-24 pb-28 lg:pt-32 lg:pb-36">
      <div className="grid gap-6 px-4 sm:px-8 lg:grid-cols-12 lg:items-end lg:gap-8">
        <div className="lg:col-span-7">
          <SectionLabel id="gallery" label={gallery.label} />
          {gallery.heading && <RevealHeading className="type-display mt-6 text-[clamp(3rem,7vw,8rem)]" text={gallery.heading} />}
        </div>
        {(gallery.intro || marquee) && (
          <div className="flex flex-col items-start gap-6 lg:col-span-4 lg:col-start-9">
            {gallery.intro && <p className="max-w-[46ch] text-muted">{gallery.intro}</p>}
            {marquee && (
              <button
                type="button"
                aria-pressed={paused}
                onClick={() => setPaused((p) => !p)}
                className="btn-line type-mono transition-colors aria-pressed:bg-text aria-pressed:text-bg"
              >
                {paused ? <IconPlay /> : <IconPause />}
                {text.pauseGallery}
              </button>
            )}
          </div>
        )}
      </div>

      <div className="mt-12 flex flex-col gap-3 lg:mt-16 lg:gap-4">
        {rows.map((row, r) => {
          const photoButton = ({ photo, index }: (typeof row)[number], copy: number) => (
            <li key={photo.id} className="h-full shrink-0 snap-start" style={{ aspectRatio: `${photo.w} / ${photo.h}` }}>
              <button
                type="button"
                tabIndex={copy > 0 ? -1 : undefined}
                aria-label={text.openPhoto(photo.alt.trim() || photo.caption.trim() || formatCounter(index, photos.length))}
                onClick={(event) => open(event, index)}
                className="block size-full"
              >
                <ResponsiveImage photo={photo} sizes={gallerySizes(photo)} fit="cover" className="size-full" />
              </button>
            </li>
          );
          if (!marquee) {
            return (
              <ul
                key={r}
                data-gallery-row
                className={`flex ${ROW_HEIGHT} snap-x snap-proximity gap-3 overflow-x-auto overscroll-x-contain px-4 py-1.5 [scrollbar-color:var(--line)_transparent] [scrollbar-width:thin] sm:px-8 lg:gap-4`}
              >
                {row.map((item) => photoButton(item, 0))}
              </ul>
            );
          }
          // Marquee: tidak bisa di-drag (touch-pan-y hanya meneruskan scroll vertikal). Salinan tetap bisa diklik,
          // tetapi tersembunyi dari pembaca layar dan dari Tab.
          return (
            <div key={r} data-gallery-row data-marquee-row className={`${ROW_HEIGHT} touch-pan-y overflow-hidden py-1.5`}>
              <div data-marquee-track className="flex h-full w-max will-change-transform">
                {Array.from({ length: copies }, (_, c) => (
                  <ul
                    key={c}
                    data-marquee-set={c}
                    aria-hidden={c > 0 ? true : undefined}
                    className="flex h-full shrink-0 gap-3 pr-3 lg:gap-4 lg:pr-4"
                  >
                    {row.map((item) => photoButton(item, c))}
                  </ul>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <PhotoViewer
        open={openAt !== null}
        items={items}
        startIndex={openAt ?? 0}
        title={plainText(gallery.heading) || text.nav.gallery}
        onClose={close}
      />
    </section>
  );
}
