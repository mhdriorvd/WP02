import { useLayoutEffect, useRef, useState } from 'react';
import { gsap } from '../motion/gsap';
import { introLimits, introTarget, stepCounter } from '../motion/intro';
import { finishIntro, resolveIntro, startIntroExit } from '../motion/introState';
import { currentMotionMode } from '../motion/modes';
import { pauseScroll } from '../motion/smoothScroll';
import { useSite } from './SiteContext';

const SCRAMBLE_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

function pad3(value: number): string {
  return String(Math.floor(value)).padStart(3, '0');
}

/** Huruf yang belum "terkunci" diganti acak; spasi dan tanda baca tetap. */
function scrambled(label: string, progress: number): string {
  const locked = Math.floor(label.length * progress);
  return Array.from(label, (char, i) =>
    i < locked || !/[\p{L}\p{N}]/u.test(char)
      ? char
      : SCRAMBLE_CHARS[Math.floor(Math.random() * SCRAMBLE_CHARS.length)],
  ).join('');
}

/** Selesai saat janji terpenuhi atau gagal; intro tidak pernah menunggu sesuatu yang rusak. */
function settled(promise: Promise<unknown> | undefined): Promise<void> {
  return Promise.resolve(promise).then(
    () => undefined,
    () => undefined,
  );
}

/**
 * Preloader (PRD §9.2): counter mengikuti sinyal nyata (konten, font, foto hero), lalu layar terbelah. Hero sudah
 * dirender di bawahnya sejak awal. Status dibaca lewat `html[data-intro]` (`running`, lalu `done`).
 */
export function Preloader() {
  const { content, text } = useSite();
  const [intro] = useState(() => resolveIntro(content.intro.enabled));
  const [gone, setGone] = useState(intro.phase !== 'pending');
  const topRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const countRef = useRef<HTMLSpanElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);
  const label = text.introLabel(content.meta.fullName);

  useLayoutEffect(() => {
    const html = document.documentElement;
    if (gone) {
      html.dataset.intro = 'done';
      return;
    }
    html.dataset.intro = 'running';
    const releaseScroll = pauseScroll();
    const short = intro.kind === 'short';
    const limits = introLimits(currentMotionMode());
    const ready = { content: true, fonts: false, hero: false };
    const heroImg = document.querySelector<HTMLImageElement>('#home img');
    const fonts = settled(document.fonts?.ready).then(() => {
      ready.fonts = true;
    });
    const hero = settled(heroImg && !heroImg.complete ? heroImg.decode() : undefined).then(() => {
      ready.hero = true;
    });

    let cancelled = false;
    let exit: gsap.core.Timeline | null = null;
    const start = performance.now();
    let shown = 0;

    const finish = () => {
      gsap.ticker.remove(tick);
      if (cancelled || exit) return;
      const at = short ? 0 : 0.5;
      const duration = short ? 0.55 : 1;
      // `done` baru setelah reveal hero dan navbar juga berhenti: efek scroll hero dibangun di atas keadaan akhirnya.
      const timeline = gsap.timeline({
        onComplete: () => {
          finishIntro();
          setGone(true);
        },
      });
      exit = timeline;
      if (!short) timeline.to(countRef.current, { yPercent: -105, duration: 0.5, ease: 'power4.in' }, 0.15);
      timeline
        .call(() => startIntroExit().forEach((reveal) => timeline.add(reveal, at)), [], at)
        .to(topRef.current, { yPercent: -100, duration, ease: 'expo.inOut' }, at)
        .to(bottomRef.current, { yPercent: 100, duration, ease: 'expo.inOut' }, at)
        // Scroll dibuka begitu panel keluar (PRD §9.2 langkah 5), tanpa menunggu reveal teks.
        .call(releaseScroll, [], at + duration);
    };

    const tick = () => {
      shown = stepCounter(shown, introTarget({ ...ready, elapsedMs: performance.now() - start, limits }));
      if (countRef.current) countRef.current.textContent = pad3(shown);
      if (progressRef.current) progressRef.current.style.transform = `scaleX(${shown / 100})`;
      if (shown >= 100) finish();
    };

    let scramble: gsap.core.Tween | null = null;
    if (short) {
      // Foto dan font sudah ada di cache pada kunjungan ulang; jangan tunggu lebih dari 300 ms.
      const wait = new Promise((resolve) => setTimeout(resolve, 300));
      Promise.race([Promise.all([fonts, hero]), wait]).then(finish);
    } else {
      gsap.ticker.add(tick);
      const state = { p: 0 };
      scramble = gsap.to(state, {
        p: 1,
        duration: 0.6,
        ease: 'none',
        onUpdate: () => {
          if (labelRef.current) labelRef.current.textContent = scrambled(label, state.p);
        },
      });
    }

    return () => {
      cancelled = true;
      gsap.ticker.remove(tick);
      scramble?.kill();
      exit?.kill();
      releaseScroll();
    };
  }, [gone, intro, label]);

  if (gone) return null;
  const full = intro.kind === 'full';
  return (
    <>
      <div aria-hidden="true" className="fixed inset-0 z-[80]">
        <div ref={topRef} className="absolute inset-x-0 top-0 h-[calc(50%+1px)] bg-bg px-4 pt-6 sm:px-8">
          {full && (
            <span ref={labelRef} className="type-mono text-muted">
              {label}
            </span>
          )}
        </div>
        <div ref={bottomRef} className="absolute inset-x-0 bottom-0 flex h-1/2 items-end bg-bg px-4 pb-6 sm:px-8">
          {full && (
            <>
              <span className="block overflow-hidden">
                <span
                  ref={countRef}
                  className="block type-display text-[clamp(5rem,24vw,16rem)] leading-[0.8] tabular-nums"
                >
                  000
                </span>
              </span>
              <div
                ref={progressRef}
                className="absolute inset-x-0 bottom-0 h-0.5 origin-left bg-accent"
                style={{ transform: 'scaleX(0)' }}
              />
            </>
          )}
        </div>
      </div>
      <p role="status" className="sr-only">
        {text.loading}
      </p>
    </>
  );
}
