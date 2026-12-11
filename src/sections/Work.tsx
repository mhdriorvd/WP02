import { useCallback, useMemo, useRef, useState, type FocusEvent as ReactFocusEvent, type MouseEvent } from 'react';
import { IconArrowRight } from '../components/Icons';
import { PhotoViewer, type ViewerItem } from '../components/PhotoViewer';
import { ResponsiveImage } from '../components/ResponsiveImage';
import { RevealHeading } from '../components/RevealHeading';
import { SectionLabel } from '../components/SectionLabel';
import { useSite } from '../components/SiteContext';
import { formatCounter, seriesWithPhotos, type SeriesEntry } from '../lib/content';
import { gsap, ScrollTrigger } from '../motion/gsap';
import { scrollToY } from '../motion/smoothScroll';
import { useMotion } from '../motion/useMotion';
import { curtainReveal } from '../motion/reveal';
import { scrollYForCard, shouldPinWork, tiltFor } from '../motion/work';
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
 * Desktop penuh: trek horizontal yang di-pin dengan parallax di dalam kartu (PRD §9.5). Selain itu tata letak
 * Plan 2 (carousel atau grid, lihat `work.css`).
 */
export function Work() {
  const { content, text, visible } = useSite();
  const { work } = content;
  const entries = seriesWithPhotos(content);
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [flipFrom, setFlipFrom] = useState<HTMLElement | null>(null);
  const close = useCallback(() => setOpenIndex(null), []);
  const sectionRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLUListElement>(null);
  const barRef = useRef<HTMLSpanElement>(null);
  const countRef = useRef<HTMLSpanElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);

  useMotion(
    sectionRef,
    (mode) => {
      const section = sectionRef.current;
      const track = trackRef.current;
      if (mode === 'reduced' || !section || !track) return;
      const cards = [...track.querySelectorAll<HTMLElement>('[data-series-card]')];
      const cleanups: Array<() => void> = [];
      if (mode === 'full') {
        cleanups.push(pinTrack(section, track, cards));
        cleanups.push(...cards.map(tiltCard));
      } else {
        cleanups.push(carouselParallax(section, track, cards));
        for (const card of cards) {
          const cover = card.querySelector<HTMLElement>('.work-cover');
          if (cover) cleanups.push(curtainReveal(cover, cover.querySelector('img'), mode, 'x'));
        }
      }
      return () => cleanups.forEach((cleanup) => cleanup());
    },
    [entries.length],
  );

  /** Desktop penuh dengan cukup seri: trek di-pin dan digeser `x`, parallax di dalam kartu, Tab ikut menggulir. */
  function pinTrack(section: HTMLElement, track: HTMLElement, cards: HTMLElement[]): () => void {
    // Tata letak baris (CSS `data-pinned`) dipasang dulu, baru lebar treknya bisa diukur.
    section.dataset.pinned = 'true';
    if (!shouldPinWork(entries.length, track.scrollWidth, window.innerWidth)) {
      delete section.dataset.pinned;
      return () => {};
    }
    // Kartu kami lebih tinggi dari prototipe (bingkai, deskripsi): bila bagian melebihi layar, cover dikecilkan
    // sebesar kelebihannya. Dihitung ulang setiap ScrollTrigger refresh (resize, font).
    const fitCovers = () => {
      section.style.removeProperty('--work-cover-h');
      const progress = progressRef.current;
      if (!progress) return;
      const paddingBottom = parseFloat(getComputedStyle(section).paddingBottom) || 0;
      const over = progress.getBoundingClientRect().bottom + paddingBottom - section.getBoundingClientRect().bottom;
      const cover = track.querySelector<HTMLElement>('.work-cover');
      if (over > 0 && cover) section.style.setProperty('--work-cover-h', `${Math.max(160, cover.offsetHeight - over)}px`);
    };
    fitCovers();
    ScrollTrigger.addEventListener('refreshInit', fitCovers);
    const pad = () => parseFloat(getComputedStyle(section).paddingLeft) || 0;
    const trackWidth = () => track.scrollWidth + 2 * pad();
    const distance = () => Math.max(0, trackWidth() - window.innerWidth);
    const total = cards.length;
    let shownIndex = -1;

    const tween = gsap.to(track, {
      x: () => -distance(),
      ease: 'none',
      scrollTrigger: {
        trigger: section,
        start: 'top top',
        end: () => `+=${distance()}`,
        pin: true,
        scrub: 1,
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          if (barRef.current) barRef.current.style.transform = `scaleX(${self.progress})`;
          const index = Math.min(total - 1, Math.floor(self.progress * total));
          // Teks hanya ditulis saat berganti: menulis ulang setiap frame membatalkan style dan layout.
          if (countRef.current && index !== shownIndex) {
            shownIndex = index;
            countRef.current.textContent = formatCounter(index, total);
          }
        },
      },
    });

    // Parallax di dalam kartu: foto 120% lebar bergeser ±8% selama kartu melintas (PRD §8.5).
    for (const card of cards) {
      const img = card.querySelector('img');
      if (!img) continue;
      gsap.fromTo(
        img,
        { xPercent: -8 },
        {
          xPercent: 8,
          ease: 'none',
          scrollTrigger: { trigger: card, containerAnimation: tween, start: 'left right', end: 'right left', scrub: true },
        },
      );
    }

    // Tab ke kartu yang belum terlihat: gulir halaman sampai kartu itu berada di tengah layar. Diputuskan satu frame
    // kemudian, setelah gulir bawaan browser untuk fokus, dan dari progres ScrollTrigger (posisi tujuan trek), bukan
    // dari posisi visual: trek tertinggal karena scrub, jadi kartu bisa tampak di layar padahal sedang bergeser keluar.
    // Kartu yang memang akan tetap terlihat dibiarkan, agar klik kartu dan fokus yang kembali dari viewer tidak
    // menggeser halaman.
    let focusFrame = 0;
    const onFocusIn = (event: FocusEvent) => {
      // Tautan "Lanjut ke galeri" di ujung trek juga bisa berada di luar layar; tujuannya selalu akhir pin.
      const card = (event.target as HTMLElement).closest<HTMLElement>('[data-series-card], .work-track-end');
      const trigger = tween.scrollTrigger;
      if (!card || !trigger) return;
      cancelAnimationFrame(focusFrame);
      focusFrame = requestAnimationFrame(() => {
        const scroll = trigger.scroll();
        const left = pad() + card.offsetLeft - distance() * trigger.progress;
        const settled =
          scroll >= trigger.start && scroll <= trigger.end && left >= 0 && left + card.offsetWidth <= window.innerWidth;
        if (settled) return;
        if (card.classList.contains('work-track-end')) {
          scrollToY(trigger.end, true);
          return;
        }
        scrollToY(
          scrollYForCard({
            cardLeft: pad() + card.offsetLeft,
            cardWidth: card.offsetWidth,
            trackWidth: trackWidth(),
            viewportWidth: window.innerWidth,
            start: trigger.start,
            end: trigger.end,
          }),
          true,
        );
      });
    };
    track.addEventListener('focusin', onFocusIn);
    return () => {
      track.removeEventListener('focusin', onFocusIn);
      cancelAnimationFrame(focusFrame);
      ScrollTrigger.removeEventListener('refreshInit', fitCovers);
      section.style.removeProperty('--work-cover-h');
      delete section.dataset.pinned;
    };
  }

  /** Efek C (desktop penuh): kartu miring menghadap pointer, foto sedikit membesar, label "Lihat" mengikuti pointer. */
  function tiltCard(card: HTMLElement): () => void {
    const img = card.querySelector('img');
    const label = card.querySelector<HTMLElement>('[data-view-label]');
    gsap.set(card, { transformPerspective: 900 });
    const rotateX = gsap.quickTo(card, 'rotateX', { duration: 0.6, ease: 'power3.out' });
    const rotateY = gsap.quickTo(card, 'rotateY', { duration: 0.6, ease: 'power3.out' });
    const labelX = label ? gsap.quickTo(label, 'x', { duration: 0.3, ease: 'power3.out' }) : null;
    const labelY = label ? gsap.quickTo(label, 'y', { duration: 0.3, ease: 'power3.out' }) : null;
    const onMove = (event: PointerEvent) => {
      const r = card.getBoundingClientRect();
      const tilt = tiltFor((event.clientX - r.left) / r.width - 0.5, (event.clientY - r.top) / r.height - 0.5, 5);
      rotateX(tilt.rotateX);
      rotateY(tilt.rotateY);
      labelX?.(event.clientX - r.left);
      labelY?.(event.clientY - r.top);
    };
    const onEnter = (event: PointerEvent) => {
      if (label) {
        const r = card.getBoundingClientRect();
        gsap.set(label, { x: event.clientX - r.left, y: event.clientY - r.top });
        gsap.to(label, { autoAlpha: 1, duration: 0.3, ease: 'power3.out' });
      }
      if (img) gsap.to(img, { scale: 1.03, duration: 0.6, ease: 'power4.out' });
    };
    const onLeave = () => {
      gsap.to(card, { rotateX: 0, rotateY: 0, duration: 0.6, ease: 'power4.out' });
      if (label) gsap.to(label, { autoAlpha: 0, duration: 0.3 });
      if (img) gsap.to(img, { scale: 1, duration: 0.6, ease: 'power4.out' });
    };
    card.addEventListener('pointerenter', onEnter);
    card.addEventListener('pointermove', onMove);
    card.addEventListener('pointerleave', onLeave);
    return () => {
      card.removeEventListener('pointerenter', onEnter);
      card.removeEventListener('pointermove', onMove);
      card.removeEventListener('pointerleave', onLeave);
    };
  }

  /**
   * Sentuh dan layar kecil: foto 112% di dalam bingkai bergeser ±5% mengikuti posisi kartu di carousel, ditambah
   * ±4% vertikal selama bagian melintas. Listener hanya bekerja saat Karya terlihat.
   */
  function carouselParallax(section: HTMLElement, track: HTMLElement, cards: HTMLElement[]): () => void {
    const imgs = cards.map((card) => card.querySelector('img'));
    gsap.set(imgs, { position: 'absolute', left: '-6%', top: '-6%', width: '112%', height: '112%', maxWidth: 'none' });
    let frame = 0;
    let visible = false;
    const update = () => {
      frame = 0;
      const box = track.getBoundingClientRect();
      cards.forEach((card, i) => {
        const r = card.getBoundingClientRect();
        const t = Math.min(1, Math.max(-1, (r.left + r.width / 2 - (box.left + box.width / 2)) / box.width));
        if (imgs[i]) gsap.set(imgs[i], { xPercent: -t * 5 });
      });
    };
    const onScroll = () => {
      if (visible && !frame) frame = requestAnimationFrame(update);
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) onScroll();
    });
    observer.observe(section);
    track.addEventListener('scroll', onScroll, { passive: true });
    gsap.fromTo(
      imgs,
      { yPercent: -4 },
      {
        yPercent: 4,
        ease: 'none',
        scrollTrigger: { trigger: section, start: 'top bottom', end: 'bottom top', scrub: true },
      },
    );
    update();
    return () => {
      observer.disconnect();
      track.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(frame);
    };
  }

  // Carousel HP (scroll-snap mandatory): gulir bawaan saat fokus bisa ditarik kembali ke titik snap lama, sehingga
  // kartu terfokus tetap di luar layar. Kartu yang belum utuh disejajarkan ke awal carousel. Trek yang di-pin diurus
  // oleh pinTrack, dan grid tidak menggulir ke samping.
  const onTrackFocus = (event: ReactFocusEvent<HTMLUListElement>) => {
    const track = event.currentTarget;
    if (sectionRef.current?.dataset.pinned === 'true' || getComputedStyle(track).overflowX !== 'auto') return;
    const card = (event.target as HTMLElement).closest<HTMLElement>('[data-series-card]');
    if (!card) return;
    const t = track.getBoundingClientRect();
    const c = card.getBoundingClientRect();
    // Juga saat kartu terpotong di bawah layar: dari tombol "Geser" tepat di atasnya, judul kartu sudah terlihat
    // sehingga peramban tidak menggulir halaman, padahal bagian bawah kartu masih di luar layar.
    if (c.left >= t.left && c.right <= t.right && c.top >= 0 && c.bottom <= window.innerHeight) return;
    card.scrollIntoView({ inline: 'start', block: 'nearest' });
  };

  // Tombol "Geser" di atas carousel HP: kartu yang sedang di awal carousel diganti kartu sesudahnya; dari kartu
  // terakhir (atau saat carousel sudah mentok di ujung) kembali ke kartu pertama.
  const swipeNext = () => {
    const track = trackRef.current;
    if (!track) return;
    const cards = [...track.querySelectorAll<HTMLElement>('[data-series-card]')];
    if (cards.length === 0) return;
    const start = track.getBoundingClientRect().left + (parseFloat(getComputedStyle(track).paddingLeft) || 0);
    let current = 0;
    cards.forEach((card, i) => {
      if (Math.abs(card.getBoundingClientRect().left - start) < Math.abs(cards[current].getBoundingClientRect().left - start)) current = i;
    });
    const atEnd = track.scrollWidth > track.clientWidth && track.scrollLeft >= track.scrollWidth - track.clientWidth - 1;
    const next = atEnd ? 0 : (current + 1) % cards.length;
    cards[next].scrollIntoView({ inline: 'start', block: 'nearest', behavior: 'smooth' });
  };

  const open = (event: MouseEvent<HTMLButtonElement>, index: number) => {
    // Safari tidak memfokuskan tombol saat diklik; fokus dipasang di sini agar viewer bisa mengembalikannya.
    event.currentTarget.focus();
    // Efek F terbang dari bingkai cover (bagian yang terlihat), bukan dari <img> yang lebih besar karena paralaks.
    setFlipFrom(event.currentTarget.closest('[data-series-card]')?.querySelector<HTMLElement>('.work-cover') ?? null);
    setOpenIndex(index);
  };

  const opened = openIndex === null ? null : entries[openIndex];
  const viewerItems: ViewerItem[] = useMemo(
    () => (opened ? opened.photos.map((photo) => ({ photo, caption: photo.caption, group: opened.series.title })) : []),
    [opened],
  );

  return (
    <section
      ref={sectionRef}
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

      <button
        type="button"
        onClick={swipeNext}
        aria-label={text.swipeNext}
        className="work-swipe type-mono mt-12 min-h-11 cursor-pointer items-center gap-2 text-muted transition-colors hover:text-text"
      >
        {text.swipe}
        <IconArrowRight width={18} height={18} />
      </button>

      <ul ref={trackRef} onFocus={onTrackFocus} className="work-track mt-4 lg:mt-16">
        {entries.map((entry, i) => (
          // Hanya judul yang menjadi tombol (nama aksesibel "Buka seri X" memuat teks yang terlihat, WCAG 2.5.3);
          // `after:` merentangkan area kliknya ke seluruh kartu, dan ring fokus digambar di kartu.
          <li
            key={entry.series.id}
            data-series-card
            className="relative min-w-0 border border-line p-3 transition-colors hover:border-muted has-[button:focus-visible]:outline-2 has-[button:focus-visible]:outline-offset-3 has-[button:focus-visible]:outline-text sm:p-4"
          >
            <div
              className="work-cover relative max-h-[68svh] w-full overflow-hidden bg-surface"
              style={{ aspectRatio: coverRatio(entry) }}
            >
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
            {/* Label kursor efek C; hanya dimunculkan oleh gerak desktop penuh. */}
            <span
              data-view-label
              aria-hidden="true"
              className="pointer-events-none invisible absolute top-0 left-0 z-[2] -translate-x-1/2 -translate-y-1/2 bg-text px-2.5 py-1.5 type-mono text-bg opacity-0"
            >
              {text.view}
            </span>
          </li>
        ))}
        {/* Ujung trek yang di-pin; di tata letak lain tersembunyi dan tautan di bawah trek yang dipakai. */}
        {visible.includes('gallery') && (
          <li className="work-track-end">
            <a href="#gallery" className="btn-line">
              {text.toGallery}
            </a>
          </li>
        )}
      </ul>

      <div ref={progressRef} className="work-progress type-mono text-muted" aria-hidden="true">
        <span ref={countRef}>{formatCounter(0, entries.length)}</span>
        <span className="relative h-px flex-1 bg-line">
          <span ref={barRef} className="absolute inset-0 origin-left bg-accent" style={{ transform: 'scaleX(0)' }} />
        </span>
      </div>

      {visible.includes('gallery') && (
        <p className="work-gallery-link mt-10 flex justify-end">
          <a href="#gallery" className="inline-flex min-h-11 items-center type-mono link-underline">
            {text.toGallery}
          </a>
        </p>
      )}

      <PhotoViewer
        open={opened !== null}
        items={viewerItems}
        startIndex={opened ? Math.max(0, opened.photos.indexOf(opened.cover)) : 0}
        title={opened ? seriesTitle(opened, openIndex ?? 0) : ''}
        onClose={close}
        flipFrom={flipFrom}
      />
    </section>
  );
}
