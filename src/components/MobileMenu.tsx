import { useRef, type MouseEvent } from 'react';
import { useModalDialog } from '../hooks/useModalDialog';
import { gsap } from '../motion/gsap';
import { useMotion } from '../motion/useMotion';
import { navItems } from '../lib/content';
import { IconClose } from './Icons';
import { useSite } from './SiteContext';

export const MOBILE_MENU_ID = 'mobile-menu';

/**
 * Menu layar penuh untuk < 1024 px, dan juga di desktop bila label menu tidak muat satu baris (`desktop`). Selalu ada
 * di DOM (agar `aria-controls` tombol Menu menunjuk elemen nyata), tetapi `hidden` saat tertutup. Fokus terkunci, Esc
 * menutup, fokus kembali ke tombol Menu (lewat useModalDialog).
 */
export function MobileMenu({
  open,
  onClose,
  onNavigate,
  desktop = false,
}: {
  open: boolean;
  onClose: () => void;
  onNavigate: (href: string) => void;
  desktop?: boolean;
}) {
  const { content, text } = useSite();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  useModalDialog({ open, dialogRef, initialFocusRef: closeRef, onClose });

  // Tautan naik bergiliran dari balik mask setiap kali menu dibuka.
  useMotion(
    dialogRef,
    (mode) => {
      const links = dialogRef.current?.querySelectorAll('[data-menu-label]');
      if (!open || mode === 'reduced' || !links?.length) return;
      gsap.from(links, { yPercent: 100, duration: 0.6, ease: 'power4.out', stagger: 0.06 });
    },
    [open],
  );

  const choose = (event: MouseEvent<HTMLAnchorElement>, href: string) => {
    event.preventDefault();
    onNavigate(href);
  };

  return (
    <div
      ref={dialogRef}
      id={MOBILE_MENU_ID}
      role="dialog"
      aria-modal="true"
      aria-label={text.menu}
      hidden={!open}
      tabIndex={-1}
      className={`fixed inset-0 z-[60] flex flex-col overflow-y-auto bg-bg px-4 pb-8 sm:px-8 ${desktop ? '' : 'lg:hidden'}`}
    >
      <div className="flex min-h-16 items-center justify-between gap-4">
        <span className="type-mono text-muted">{content.meta.brand.trim() || content.meta.fullName}</span>
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          className="-mr-2.5 inline-flex min-h-11 items-center gap-2 px-2.5 type-mono"
        >
          {text.close}
          <IconClose />
        </button>
      </div>
      <nav aria-label={text.mainNav} className="mt-8 flex-1">
        <ul className="border-t border-line">
          {navItems(content, text.nav).map((item) => (
            <li key={item.id} className="border-b border-line">
              <a
                href={item.href}
                onClick={(event) => choose(event, item.href)}
                className="block overflow-hidden py-4 type-display text-[clamp(2.75rem,13vw,5rem)]"
              >
                <span data-menu-label className="block">
                  {item.label}
                </span>
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
