import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { useActiveSection } from '../hooks/useActiveSection';
import { navItems, resolveCta } from '../lib/content';
import { gsap } from '../motion/gsap';
import { onIntroExit, resolveIntro } from '../motion/introState';
import { scrollToElement } from '../motion/smoothScroll';
import { useMotion } from '../motion/useMotion';
import { IconMenu } from './Icons';
import { MOBILE_MENU_ID, MobileMenu } from './MobileMenu';
import { useSite } from './SiteContext';

const DESKTOP_QUERY = '(min-width: 1024px)';

/** Tinggi navbar (`min-h-16`). */
const NAV_HEIGHT = 64;

/**
 * Transparan selama hero di bawah navbar, lalu `--bg` 92% tanpa blur (DESIGN §4). Patokannya bagian setelah hero:
 * di desktop penuh hero di-pin dan ditutup bagian berikutnya (efek A), jadi hero sendiri tetap "terlihat" lama
 * setelah tertutup. Tanpa bagian lain, patokannya bawah hero; tanpa keduanya selalu solid.
 */
function useHeroPassed(): boolean {
  const [passed, setPassed] = useState(false);
  useEffect(() => {
    // Bagian setelah hero bisa dibungkus pin-spacer ScrollTrigger (Karya bila Tentang disembunyikan).
    const next = document.querySelector<HTMLElement>('#main > section:not(#home), #main > .pin-spacer > section:not(#home)');
    const hero = document.getElementById('home');
    // Dibaca langsung di event scroll, yang dikirim di awal frame sebelum callback rAF: layout masih bersih, jadi
    // murah. Di dalam rAF, setelah GSAP dan Lenis menulis transform, pembacaan yang sama memaksa layout ulang setiap
    // frame (terukur sekitar 250 ms per 6 s di trek Karya dengan CPU 4× lebih lambat).
    const check = () => {
      if (next) setPassed(next.getBoundingClientRect().top <= NAV_HEIGHT);
      else if (hero) setPassed(hero.getBoundingClientRect().bottom <= NAV_HEIGHT);
      else setPassed(true);
    };
    check();
    window.addEventListener('scroll', check, { passive: true });
    window.addEventListener('resize', check);
    return () => {
      window.removeEventListener('scroll', check);
      window.removeEventListener('resize', check);
    };
  }, []);
  return passed;
}

/** Batas gerak scroll sebelum navbar menyingkir atau muncul lagi, agar getaran kecil tidak membuatnya berkedip. */
const HIDE_THRESHOLD = 8;

/** `true` setelah turun lebih dari 8 px, `false` lagi setelah naik lebih dari 8 px atau kembali ke atas. */
function useScrolledDown(): boolean {
  const [down, setDown] = useState(false);
  useEffect(() => {
    let anchor = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (y <= 0) {
        setDown(false);
        anchor = 0;
        return;
      }
      if (Math.abs(y - anchor) <= HIDE_THRESHOLD) return;
      setDown(y > anchor);
      anchor = y;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  return down;
}

/**
 * `true` bila tautan menu desktop (tanpa pecah baris) lebih lebar dari ruang menu. Label datang dari CMS (≤ 24
 * karakter), jadi menu bisa tidak muat; saat itu menu desktop berganti tombol Menu dan navbar tetap 64 px. Tanpa
 * ResizeObserver (jsdom) selalu `false`. Di bawah 1024 px menu desktop `display: none`, lebarnya 0, jadi `false`.
 */
function useCrowded(navRef: RefObject<HTMLElement | null>, listRef: RefObject<HTMLElement | null>, labels: string): boolean {
  const [crowded, setCrowded] = useState(false);
  useEffect(() => {
    const nav = navRef.current;
    const list = listRef.current;
    if (!nav || !list || typeof ResizeObserver === 'undefined') return;
    // Saat penuh, tombol Menu ikut tampil dan ruang menu menyempit; menu baru kembali bila muat di ruang yang lebih
    // sempit itu, jadi tidak ada bolak-balik di sekitar batas.
    const measure = () => setCrowded(list.scrollWidth > nav.clientWidth);
    const observer = new ResizeObserver(measure);
    observer.observe(nav);
    observer.observe(list);
    measure();
    return () => observer.disconnect();
  }, [navRef, listRef, labels]);
  return crowded;
}

export function Navbar() {
  const { content, text } = useSite();
  const items = navItems(content, text.nav);
  const contact = resolveCta('whatsapp', content);
  const active = useActiveSection(items.map((item) => item.id));
  const solid = useHeroPassed();
  const scrolledDown = useScrolledDown();
  const [focusWithin, setFocusWithin] = useState(false);
  const [open, setOpen] = useState(false);
  // Menyingkir hanya setelah hero terlewati; selalu terlihat bila menu terbuka atau fokus keyboard ada di dalamnya.
  const hidden = solid && scrolledDown && !open && !focusWithin;
  const pendingHref = useRef<string | null>(null);
  const headerRef = useRef<HTMLElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const crowded = useCrowded(navRef, listRef, items.map((item) => item.label).join('\n'));

  // Navbar muncul bersama teks hero setelah preloader terbuka (PRD §9.2 langkah 4).
  useMotion(
    headerRef,
    (mode, context) => {
      const header = headerRef.current;
      if (mode === 'reduced' || !header || resolveIntro(content.intro.enabled).phase !== 'pending') return;
      gsap.set(header, { autoAlpha: 0, yPercent: -40 });
      return onIntroExit((kind) => {
        let tween: gsap.core.Tween | undefined;
        context.add(() => {
          tween = gsap.to(header, {
            autoAlpha: 1,
            yPercent: 0,
            duration: 0.8,
            ease: 'power4.out',
            delay: kind === 'short' ? 0.45 : 0.75,
            // Transform yang tersisa membuat header menjadi containing block bagi menu mobile yang `fixed`.
            clearProps: 'transform,opacity,visibility',
          });
        });
        return tween;
      });
    },
    [content.intro.enabled],
  );

  const close = useCallback(() => setOpen(false), []);
  const navigate = useCallback((href: string) => {
    pendingHref.current = href;
    setOpen(false);
  }, []);

  // Pindah ke anchor setelah menu tertutup, saat kunci scroll sudah dilepas dan fokus sudah kembali.
  useEffect(() => {
    const href = pendingHref.current;
    if (open || !href) return;
    pendingHref.current = null;
    // Gulir sendiri (halus lewat Lenis bila aktif), lalu catat hash tanpa membuat peramban melompat.
    const target = document.getElementById(href.slice(1));
    if (target) scrollToElement(target);
    if (window.location.hash === href) window.history.replaceState(null, '', href);
    else window.history.pushState(null, '', href);
  }, [open]);

  // Menu layar penuh tidak boleh tetap terbuka (dan mengunci scroll) bila layar melebar ke desktop dan menu desktop
  // muat lagi.
  useEffect(() => {
    if (!open || crowded || typeof window.matchMedia !== 'function') return;
    const query = window.matchMedia(DESKTOP_QUERY);
    if (query.matches) {
      setOpen(false);
      return;
    }
    const onChange = () => query.matches && setOpen(false);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, [open, crowded]);

  return (
    <header
      ref={headerRef}
      data-solid={solid ? 'true' : 'false'}
      data-hidden={hidden ? 'true' : 'false'}
      onFocus={() => setFocusWithin(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocusWithin(false);
      }}
      className="fixed inset-x-0 top-0 z-50 transition-[background-color,translate] duration-[350ms] ease-[cubic-bezier(0.22,1,0.36,1)] data-[hidden=true]:-translate-y-full data-[solid=true]:bg-[var(--nav-solid)] motion-reduce:transition-none"
    >
      <div className="flex min-h-16 items-center gap-4 px-4 sm:px-8">
        <a href="#home" className="min-w-0 flex-1 truncate type-display text-xl lg:flex-none">
          {content.meta.brand.trim() || content.meta.fullName}
        </a>
        {items.length > 0 && (
          // Saat penuh, menu tetap ikut tata letak (invisible, bukan display: none) supaya lebarnya terus bisa diukur.
          <nav
            ref={navRef}
            aria-label={text.mainNav}
            className={`hidden min-w-0 flex-1 justify-end lg:flex ${crowded ? 'invisible' : ''}`}
          >
            <ul ref={listRef} className="flex gap-1">
              {items.map((item) => (
                <li key={item.id}>
                  <a
                    href={item.href}
                    aria-current={active === item.id ? 'true' : undefined}
                    className="inline-flex min-h-11 items-center px-3 whitespace-nowrap type-mono text-muted transition-colors hover:text-text aria-[current=true]:text-text"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        )}
        {contact && (
          <a
            href={contact.href}
            {...(contact.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
            className="btn-accent shrink-0 px-3 py-2 sm:px-5"
          >
            {content.meta.contactButton.trim() || text.contactButton}
          </a>
        )}
        {items.length > 0 && (
          <button
            type="button"
            aria-expanded={open}
            aria-controls={MOBILE_MENU_ID}
            onClick={() => setOpen(true)}
            className={`-mr-2.5 inline-flex min-h-11 shrink-0 items-center gap-2 px-2.5 type-mono ${crowded ? '' : 'lg:hidden'}`}
          >
            {text.menu}
            <IconMenu />
          </button>
        )}
      </div>
      {items.length > 0 && <MobileMenu open={open} onClose={close} onNavigate={navigate} desktop={crowded} />}
    </header>
  );
}
