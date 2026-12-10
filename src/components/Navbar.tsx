import { useCallback, useEffect, useRef, useState } from 'react';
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

/** Transparan selama hero terlihat, lalu `--bg` 92% tanpa blur (DESIGN §4). Tanpa IntersectionObserver: selalu solid. */
function useHeroPassed(): boolean {
  const [passed, setPassed] = useState(() => typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    const hero = document.getElementById('home');
    if (!hero || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => setPassed(!entry.isIntersecting), {
      rootMargin: '-64px 0px 0px 0px',
    });
    observer.observe(hero);
    return () => observer.disconnect();
  }, []);
  return passed;
}

export function Navbar() {
  const { content, text } = useSite();
  const items = navItems(content);
  const contact = resolveCta('whatsapp', content);
  const active = useActiveSection(items.map((item) => item.id));
  const solid = useHeroPassed();
  const [open, setOpen] = useState(false);
  const pendingHref = useRef<string | null>(null);
  const headerRef = useRef<HTMLElement>(null);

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

  // Menu mobile tidak boleh tetap terbuka (dan mengunci scroll) bila layar melebar ke desktop.
  useEffect(() => {
    if (!open || typeof window.matchMedia !== 'function') return;
    const query = window.matchMedia(DESKTOP_QUERY);
    const onChange = () => query.matches && setOpen(false);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, [open]);

  return (
    <header
      ref={headerRef}
      data-solid={solid ? 'true' : 'false'}
      className="fixed inset-x-0 top-0 z-50 transition-colors duration-200 data-[solid=true]:bg-[var(--nav-solid)]"
    >
      <div className="flex min-h-16 items-center gap-4 px-4 sm:px-8">
        <a href="#home" className="min-w-0 flex-1 truncate type-display text-xl lg:flex-none">
          {content.meta.fullName}
        </a>
        {items.length > 0 && (
          <nav aria-label={text.mainNav} className="hidden flex-1 justify-end lg:flex">
            <ul className="flex gap-1">
              {items.map((item) => (
                <li key={item.id}>
                  <a
                    href={item.href}
                    aria-current={active === item.id ? 'true' : undefined}
                    className="inline-flex min-h-11 items-center px-3 type-mono text-muted transition-colors hover:text-text aria-[current=true]:text-text"
                  >
                    {text.nav[item.id]}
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
            {text.contactButton}
          </a>
        )}
        {items.length > 0 && (
          <button
            type="button"
            aria-expanded={open}
            aria-controls={MOBILE_MENU_ID}
            onClick={() => setOpen(true)}
            className="-mr-2.5 inline-flex min-h-11 shrink-0 items-center gap-2 px-2.5 type-mono lg:hidden"
          >
            {text.menu}
            <IconMenu />
          </button>
        )}
      </div>
      {items.length > 0 && <MobileMenu open={open} onClose={close} onNavigate={navigate} />}
    </header>
  );
}
