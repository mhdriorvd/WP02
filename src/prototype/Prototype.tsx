// Prototipe uji rasa (Plan 2 Task 3, PRD §8.5 "Gerbang prototipe"). Sekali buang: hanya di branch proto/uji-rasa.
// Isi: Preloader, Hero efek A, Karya (pin horizontal + parallax cards; carousel ringan di HP), Galeri (marquee +
// efek B). Mode dibaca sekali saat halaman dimuat: ubah ukuran jendela lalu muat ulang untuk mencoba mode lain.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import type { Photo, PortfolioContent } from '../../shared';
import { ResponsiveImage } from '../components/ResponsiveImage';
import { IconArrowRight } from '../components/Icons';
import { useSmoothScroll } from '../hooks/useSmoothScroll';
import './prototype.css';

gsap.registerPlugin(ScrollTrigger, SplitText);
ScrollTrigger.config({ ignoreMobileResize: true });

const INTRO_SEEN_KEY = 'wp02-intro-seen';

interface Mode {
  reduced: boolean;
  /** ≥ 1024 px dan pointer halus (PRD §9 "desktop penuh"). */
  desktop: boolean;
  mobile: boolean;
}

function readMode(): Mode {
  const mq = (q: string) => window.matchMedia(q).matches;
  return {
    reduced: mq('(prefers-reduced-motion: reduce)'),
    desktop: mq('(min-width: 1024px) and (hover: hover) and (pointer: fine)'),
    mobile: mq('(max-width: 767px)'),
  };
}

const pad3 = (n: number) => String(Math.round(n)).padStart(3, '0');
const pad2 = (n: number) => String(n).padStart(2, '0');
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export function Prototype({ content }: { content: PortfolioContent }) {
  const mode = useMemo(readMode, []);
  const [introDone, setIntroDone] = useState(mode.reduced);
  useSmoothScroll(introDone && mode.desktop && !mode.reduced);

  const photoById = useMemo(() => new Map(content.photos.map((p) => [p.id, p])), [content]);
  const heroPhoto = photoById.get(content.hero.photoId);
  const aboutPhoto = photoById.get(content.about.portraitPhotoId);
  const series = useMemo(
    () =>
      content.work.series
        .map((s) => {
          const photos = content.photos.filter((p) => p.seriesId === s.id);
          const cover = photos.find((p) => p.id === s.coverPhotoId) ?? photos[0];
          return cover ? { series: s, photos, cover } : null;
        })
        .filter((x) => x !== null),
    [content],
  );
  const marquee = useMemo(() => content.photos.filter((p) => p.inMarquee).slice(0, 36), [content]);
  const rowCount = marquee.length < 6 ? 1 : mode.mobile ? Math.min(content.gallery.rows, 2) : content.gallery.rows;
  const rows = useMemo(() => {
    const out: Photo[][] = Array.from({ length: rowCount }, () => []);
    marquee.forEach((p, i) => out[i % rowCount].push(p));
    return out;
  }, [marquee, rowCount]);
  const pinWork = mode.desktop && !mode.reduced && series.length >= 3;

  // ---------- refs ----------
  const plRef = useRef<HTMLDivElement>(null);
  const plTop = useRef<HTMLDivElement>(null);
  const plBottom = useRef<HTMLDivElement>(null);
  const plCount = useRef<HTMLSpanElement>(null);
  const plProgress = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const heroRef = useRef<HTMLElement>(null);
  const heroFrame = useRef<HTMLDivElement>(null);
  const heroMedia = useRef<HTMLDivElement>(null);
  const heroShade = useRef<HTMLDivElement>(null);
  const heroText = useRef<HTMLDivElement>(null);
  const heroName = useRef<HTMLHeadingElement>(null);
  const heroRest = useRef<HTMLDivElement>(null);
  const workRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLSpanElement>(null);
  const [workIndex, setWorkIndex] = useState(1);
  const galleryRef = useRef<HTMLElement>(null);
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  pausedRef.current = paused;
  const splitRef = useRef<SplitText | null>(null);

  // ---------- Preloader + reveal hero ----------
  useLayoutEffect(() => {
    if (mode.reduced) return;
    const root = document.documentElement;
    root.classList.add('is-locked');
    const seen = sessionStorage.getItem(INTRO_SEEN_KEY) === '1';
    const minMs = seen ? 0 : 1000;
    const maxMs = seen ? 0 : mode.mobile ? 2000 : 2500;
    const start = performance.now();
    let target = 34; // konten sudah siap (inline)
    let shown = 0;
    let finished = false;

    const restEls = heroRest.current ? Array.from(heroRest.current.children) : [];
    gsap.set([...restEls, navRef.current], { autoAlpha: 0, y: 24 });
    gsap.set(heroName.current, { autoAlpha: 0 });

    const img = heroMedia.current?.querySelector('img');
    const fontsReady = document.fonts.ready.then(() => {
      target += 33;
    });
    const imgReady = (img ? img.decode().catch(() => undefined) : Promise.resolve()).then(() => {
      target += 33;
    });

    const reveal = () => {
      const name = heroName.current;
      if (!name) return gsap.timeline();
      gsap.set(name, { autoAlpha: 1 });
      const split = SplitText.create(name, {
        type: mode.mobile ? 'lines' : 'chars,lines',
        mask: mode.mobile ? 'lines' : 'chars',
        linesClass: 'line',
        aria: 'auto',
      });
      splitRef.current = split;
      return gsap.from(mode.mobile ? split.lines : split.chars, {
        yPercent: 100,
        duration: 0.9,
        ease: 'power4.out',
        stagger: mode.mobile ? 0.08 : 0.035,
      });
    };

    const finish = () => {
      finished = true;
      gsap.ticker.remove(tick);
      const short = seen;
      const tl = gsap.timeline({
        onComplete: () => {
          root.classList.remove('is-locked');
          sessionStorage.setItem(INTRO_SEEN_KEY, '1');
          if (plRef.current) plRef.current.style.display = 'none';
          setIntroDone(true);
        },
      });
      if (!short) tl.to(plCount.current, { yPercent: -105, duration: 0.5, ease: 'power4.in' }, 0.15);
      tl.to(plTop.current, { yPercent: -100, duration: short ? 0.55 : 1, ease: 'expo.inOut' }, short ? 0 : '>-0.15')
        .to(plBottom.current, { yPercent: 100, duration: short ? 0.55 : 1, ease: 'expo.inOut' }, '<')
        .fromTo(heroMedia.current, { scale: 1.15 }, { scale: 1, duration: 1.4, ease: 'power3.out' }, '<')
        .add(reveal(), short ? '<0.15' : '<0.45')
        .to([...restEls, navRef.current], { autoAlpha: 1, y: 0, duration: 0.8, ease: 'power4.out', stagger: 0.08 }, '<0.3');
    };

    const tick = () => {
      const elapsed = performance.now() - start;
      const goal = elapsed >= maxMs ? 100 : target;
      const timeCap = minMs === 0 ? 100 : (100 * elapsed) / minMs;
      shown += (Math.min(goal, timeCap) - shown) * 0.12;
      if (goal >= 100 && timeCap >= 100 && shown > 99.4) shown = 100;
      if (plCount.current) plCount.current.textContent = pad3(shown);
      if (plProgress.current) plProgress.current.style.transform = `scaleX(${shown / 100})`;
      if (shown >= 100 && !finished) finish();
    };

    // Kunjungan ulang: langsung split-open singkat, tanpa counter.
    if (seen) {
      if (plCount.current) plCount.current.style.visibility = 'hidden';
      Promise.all([fontsReady, imgReady]).finally(() => !finished && finish());
    } else {
      gsap.ticker.add(tick);
    }

    return () => {
      gsap.ticker.remove(tick);
      root.classList.remove('is-locked');
    };
  }, [mode]);

  // ---------- Navbar solid setelah hero ----------
  useEffect(() => {
    if (!introDone) return;
    const st = ScrollTrigger.create({
      trigger: heroRef.current,
      start: 'bottom 64px',
      onToggle: (self) => navRef.current?.classList.toggle('is-solid', self.isActive || self.progress === 1),
      onUpdate: (self) => navRef.current?.classList.toggle('is-solid', self.progress > 0),
      end: 'max',
    });
    return () => st.kill();
  }, [introDone]);

  // ---------- Hero efek A ----------
  useEffect(() => {
    if (!introDone || mode.reduced) return;
    const ctx = gsap.context(() => {
      if (mode.desktop) {
        const name = heroName.current!;
        const box = name.getBoundingClientRect();
        const center = box.left + box.width / 2;
        const chars = splitRef.current?.chars ?? [];
        const tl = gsap.timeline({
          scrollTrigger: { trigger: heroRef.current, start: 'top top', end: '+=100%', pin: true, pinSpacing: false, scrub: true },
        });
        tl.to(heroFrame.current, { scale: 0.88, borderRadius: 14, ease: 'none' }, 0)
          .to(heroShade.current, { opacity: 0.55, ease: 'none' }, 0)
          .to(heroMedia.current, { yPercent: 12, scale: 1.05, ease: 'none' }, 0)
          .to(
            chars,
            {
              x: (_i: number, el: Element) => {
                const r = el.getBoundingClientRect();
                return (r.left + r.width / 2 - center) * 0.35;
              },
              ease: 'none',
            },
            0,
          )
          .to(heroText.current, { yPercent: -25, autoAlpha: 0, ease: 'none' }, 0.1);
      } else {
        gsap
          .timeline({ scrollTrigger: { trigger: heroRef.current, start: 'top top', end: 'bottom top', scrub: true } })
          .to(heroFrame.current, { scale: 0.92, ease: 'none' }, 0)
          .to(heroShade.current, { opacity: 0.5, ease: 'none' }, 0)
          .to(heroMedia.current, { yPercent: 8, ease: 'none' }, 0);
      }
    });
    return () => ctx.revert();
  }, [introDone, mode]);

  // ---------- Karya: pin horizontal + parallax cards (desktop) ----------
  useEffect(() => {
    if (!introDone || !pinWork) return;
    const ctx = gsap.context(() => {
      const track = trackRef.current!;
      const distance = () => Math.max(0, track.scrollWidth - window.innerWidth);
      const n = series.length;
      const tween = gsap.to(track, {
        x: () => -distance(),
        ease: 'none',
        scrollTrigger: {
          trigger: workRef.current,
          start: 'top top',
          end: () => `+=${distance()}`,
          pin: true,
          scrub: 1,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            if (barRef.current) barRef.current.style.transform = `scaleX(${self.progress})`;
            setWorkIndex(Math.min(n, Math.floor(self.progress * n) + 1));
          },
        },
      });
      track.querySelectorAll<HTMLElement>('.p-card').forEach((card) => {
        const img = card.querySelector('img');
        const title = card.querySelector('.p-card-title-inner');
        if (img)
          gsap.fromTo(
            img,
            { xPercent: -8 },
            {
              xPercent: 8,
              ease: 'none',
              scrollTrigger: { trigger: card, containerAnimation: tween, start: 'left right', end: 'right left', scrub: true },
            },
          );
        if (title)
          gsap.from(title, {
            yPercent: 100,
            duration: 0.9,
            ease: 'power4.out',
            scrollTrigger: { trigger: card, containerAnimation: tween, start: 'left 85%', once: true },
          });
      });
    });
    ScrollTrigger.refresh();
    return () => ctx.revert();
  }, [introDone, pinWork, series.length]);

  // ---------- Karya: carousel ringan (sentuh / layar kecil) ----------
  useEffect(() => {
    if (!introDone || pinWork || mode.reduced) return;
    const track = trackRef.current;
    const section = workRef.current;
    if (!track || !section) return;
    const imgs = Array.from(track.querySelectorAll<HTMLElement>('.p-card img'));
    let frame = 0;
    let visible = false;
    const update = () => {
      frame = 0;
      const vw = window.innerWidth;
      track.querySelectorAll<HTMLElement>('.p-card').forEach((card, i) => {
        const r = card.getBoundingClientRect();
        const t = clamp((r.left + r.width / 2 - vw / 2) / vw, -1, 1);
        gsap.set(imgs[i], { xPercent: -t * 5 });
      });
    };
    const onScroll = () => {
      if (visible && !frame) frame = requestAnimationFrame(update);
    };
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) onScroll();
    });
    io.observe(section);
    track.addEventListener('scroll', onScroll, { passive: true });
    const ctx = gsap.context(() => {
      gsap.fromTo(
        imgs,
        { yPercent: -4 },
        { yPercent: 4, ease: 'none', scrollTrigger: { trigger: section, start: 'top bottom', end: 'bottom top', scrub: true } },
      );
    });
    update();
    return () => {
      io.disconnect();
      track.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(frame);
      ctx.revert();
    };
  }, [introDone, pinWork, mode.reduced]);

  // ---------- Galeri: marquee + efek B ----------
  useEffect(() => {
    if (!introDone || mode.reduced) return;
    const section = galleryRef.current;
    if (!section) return;
    const rowEls = Array.from(section.querySelectorAll<HTMLElement>('.p-row'));
    const state = rowEls.map((row, i) => {
      const track = row.querySelector<HTMLElement>('.p-row-track')!;
      const copy = track.querySelector<HTMLElement>('[data-copy="0"]')!;
      return {
        row,
        track,
        copy,
        dir: i % 2 === 0 ? -1 : 1,
        // Baris 1 dan 3 searah: titik awal digeser agar tidak tampak sejajar.
        x: i % 2 === 0 ? -copy.offsetWidth * 0.37 * (i / 2) : -copy.offsetWidth,
        hover: 1,
        hoverTarget: 1,
        setX: gsap.quickSetter(track, 'x', 'px') as (v: number) => void,
        setSkew: gsap.quickSetter(row, 'skewX', 'deg') as (v: number) => void,
      };
    });
    const base = (content.gallery.speed === 'medium' ? 52 : 34) * (mode.mobile ? 0.7 : 1);
    const maxSkew = mode.mobile ? 3 : 6;
    let velocity = 0;
    let skew = 0;
    let active = false;

    const st = ScrollTrigger.create({
      trigger: section,
      start: 'top bottom',
      end: 'bottom top',
      onUpdate: (self) => {
        velocity = self.getVelocity();
      },
    });
    const io = new IntersectionObserver(([entry]) => {
      active = entry.isIntersecting;
    });
    io.observe(section);
    const listeners = state.map((s) => {
      const enter = () => (s.hoverTarget = 0);
      const leave = () => (s.hoverTarget = 1);
      if (mode.desktop) {
        s.row.addEventListener('pointerenter', enter);
        s.row.addEventListener('pointerleave', leave);
      }
      return () => {
        s.row.removeEventListener('pointerenter', enter);
        s.row.removeEventListener('pointerleave', leave);
      };
    });

    const tick = (_time: number, deltaMs: number) => {
      if (!active) return;
      const dt = Math.min(deltaMs, 50) / 1000;
      velocity *= 0.92;
      const skewTarget = clamp(-velocity / 250, -maxSkew, maxSkew);
      skew += (skewTarget - skew) * 0.12;
      const boost = 1 + Math.min(Math.abs(velocity) / 350, 5);
      for (const s of state) {
        s.hover += (s.hoverTarget - s.hover) * Math.min(1, dt / 0.4 * 3);
        const w = s.copy.offsetWidth + 14;
        const speed = pausedRef.current ? 0 : base * s.hover * boost;
        s.x += s.dir * speed * dt;
        s.x = ((s.x % w) - w) % w;
        s.setX(s.x);
        s.setSkew(skew);
      }
    };
    gsap.ticker.add(tick);
    return () => {
      gsap.ticker.remove(tick);
      st.kill();
      io.disconnect();
      listeners.forEach((off) => off());
      state.forEach((s) => gsap.set([s.track, s.row], { clearProps: 'transform' }));
    };
  }, [introDone, mode, content.gallery.speed]);

  const animated = !mode.reduced;
  const cards = series.map(({ series: s, photos, cover }, i) => (
    <button type="button" className="p-card" key={s.id}>
      <div
        className="p-card-frame"
        style={pinWork ? { aspectRatio: `${clamp(cover.w / cover.h, 0.75, 1.5)}` } : undefined}
      >
        <ResponsiveImage photo={cover} imageBaseUrl="" sizes={pinWork ? '50vw' : '80vw'} variants={['sm', 'md', 'lg']} />
      </div>
      <div className="p-card-meta type-mono">
        <span>{pad2(i + 1)}</span>
        <span>{photos.length} foto</span>
      </div>
      <div className="p-card-title type-display">
        <div className="p-card-title-inner">{s.title}</div>
      </div>
    </button>
  ));

  return (
    <>
      {animated && (
        <div className="pl" ref={plRef} aria-hidden="true">
          <div className="pl-panel pl-top" ref={plTop}>
            <span className="pl-label type-mono">{content.meta.fullName}: Portfolio</span>
          </div>
          <div className="pl-panel pl-bottom" ref={plBottom}>
            <span className="pl-count-mask">
              <span className="pl-count type-display" ref={plCount}>
                000
              </span>
            </span>
            <div className="pl-progress" ref={plProgress} />
          </div>
        </div>
      )}

      <header className="p-nav" ref={navRef}>
        <span className="p-nav-name">{content.meta.fullName}</span>
        <a className="btn-accent" href="#contact">
          Hubungi
        </a>
      </header>

      <main>
        <section className="p-hero" ref={heroRef} id="home">
          <div className="p-hero-frame" ref={heroFrame}>
            <div className="p-hero-media" ref={heroMedia}>
              {heroPhoto && (
                <ResponsiveImage photo={heroPhoto} imageBaseUrl="" sizes="100vw" variants={['md', 'lg']} priority />
              )}
            </div>
            <div className="p-hero-shade" ref={heroShade} />
            <div className="p-hero-scrim" />
          </div>
          <div className="p-hero-text" ref={heroText}>
            <p className="type-mono" style={{ margin: 0, color: 'var(--text)' }}>
              {content.hero.eyebrow}
            </p>
            <h1 className="p-hero-name type-display" ref={heroName}>
              <span className="line">{content.hero.nameLine1}</span>
              {content.hero.nameLine2 && <span className="line">{content.hero.nameLine2}</span>}
            </h1>
            <div ref={heroRest}>
              <p className="p-hero-tagline">{content.hero.tagline}</p>
              <div className="p-hero-ctas">
                <a className="btn-line" href="#work">
                  {content.hero.primaryCta.label}
                </a>
                <a className="btn-accent" href="#contact">
                  {content.hero.secondaryCta.label}
                </a>
              </div>
            </div>
          </div>
        </section>

        <section className="p-cover" id="about">
          {aboutPhoto && (
            <div className="p-cover-frame">
              <ResponsiveImage photo={aboutPhoto} imageBaseUrl="" sizes="(min-width: 1024px) 42vw, 100vw" />
            </div>
          )}
          <div>
            <p className="type-mono" style={{ color: 'var(--muted)', margin: 0 }}>
              02 / 06 · {content.about.label}
            </p>
            <h2 className="p-h2 type-display">{content.about.heading}</h2>
          </div>
        </section>

        <section className={`p-work${pinWork ? ' is-pinned' : ''}`} ref={workRef} id="work">
          <div className="p-work-pin">
            <div className="p-work-head">
              <p className="type-mono" style={{ color: 'var(--muted)', margin: 0 }}>
                03 / 06 · {content.work.label}
              </p>
              <h2 className="p-h2 type-display">{content.work.heading}</h2>
            </div>
            {pinWork ? (
              <>
                <div className="p-track" ref={trackRef}>
                  {cards}
                  <a className="p-track-end btn-line" href="#gallery">
                    Lanjut ke galeri
                  </a>
                </div>
                <div className="p-work-progress type-mono">
                  <span>
                    {pad2(workIndex)} / {pad2(series.length)}
                  </span>
                  <span className="p-work-bar">
                    <span ref={barRef} />
                  </span>
                </div>
              </>
            ) : mode.reduced ? (
              <div className="p-grid">{cards}</div>
            ) : (
              <>
                <div className="p-carousel" ref={trackRef}>
                  {cards}
                </div>
                <p className="p-swipe type-mono">
                  Geser <IconArrowRight width={16} height={16} />
                </p>
              </>
            )}
          </div>
        </section>

        <section className="p-gallery" ref={galleryRef} id="gallery">
          <div className="p-gallery-head">
            <div>
              <p className="type-mono" style={{ color: 'var(--muted)', margin: 0 }}>
                04 / 06 · {content.gallery.label}
              </p>
              <h2 className="p-h2 type-display">{content.gallery.heading}</h2>
            </div>
            {animated && (
              <button type="button" className="btn-line type-mono" onClick={() => setPaused((p) => !p)}>
                {paused ? 'Putar' : 'Jeda'}
              </button>
            )}
          </div>
          <div className="p-rows">
            {rows.map((row, r) => (
              <div className={`p-row${animated ? '' : ' is-static'}`} key={r}>
                <div className="p-row-track">
                  {(animated ? [0, 1] : [0]).map((copy) => (
                    <div
                      key={copy}
                      data-copy={copy}
                      style={{ display: 'flex', gap: 14, height: '100%' }}
                      aria-hidden={copy === 1 ? true : undefined}
                    >
                      {row.map((p) => (
                        <button type="button" className="p-row-item" key={p.id} tabIndex={copy === 1 ? -1 : undefined}>
                          <ResponsiveImage
                            photo={p}
                            imageBaseUrl=""
                            sizes={`(max-width: 767px) ${Math.round((170 * p.w) / p.h)}px, ${Math.round((320 * p.w) / p.h)}px`}
                            variants={['sm', 'md']}
                            style={{ aspectRatio: `${p.w} / ${p.h}` }}
                          />
                        </button>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="p-end" id="contact">
          <p className="type-mono" style={{ color: 'var(--muted)', margin: 0 }}>
            06 / 06 · {content.contact.label}
          </p>
          <h2 className="p-h2 type-display">{content.contact.heading}</h2>
          <p style={{ color: 'var(--muted)', maxWidth: '36rem' }}>
            Prototipe uji rasa: Preloader, Hero, Karya, dan Galeri. Bagian lain dibangun setelah gerbang ini.
          </p>
        </section>
      </main>
    </>
  );
}
