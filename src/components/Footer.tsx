import { fillTokens, navItems, tokenValues } from '../lib/content';
import { useSite } from './SiteContext';

/**
 * Satu baris di desktop, bertumpuk di HP (DESIGN §5): teks footer dengan tautan admin di sampingnya, menu ringkas,
 * kembali ke atas. Tautan admin bergaya teks footer biasa (labelnya dari konten, misalnya "Copyright") agar tidak
 * mencolok.
 */
export function Footer() {
  const { content, text } = useSite();
  const items = navItems(content, text.nav);
  const footerText = fillTokens(content.meta.footerText, tokenValues(content));

  return (
    <footer className="border-t border-line px-4 py-10 sm:px-8 lg:py-8">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between lg:gap-10">
        {(footerText || content.meta.showFooterAdminLink) && (
          <div className="flex flex-wrap items-center gap-x-2 text-sm text-muted">
            {footerText && <p className="max-w-[60ch]">{footerText}</p>}
            {content.meta.showFooterAdminLink && (
              <a href="/admin" className="inline-flex min-h-11 items-center text-muted hover:text-text">
                {content.meta.adminLinkLabel.trim() || text.admin}
              </a>
            )}
          </div>
        )}
        <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-8">
          {items.length > 0 && (
            <nav aria-label={text.footerNav}>
              <ul className="flex flex-wrap gap-x-5">
                {items.map((item) => (
                  <li key={item.id}>
                    <a href={item.href} className="inline-flex min-h-11 items-center type-mono text-muted hover:text-text">
                      {item.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          )}
          <div className="flex gap-x-5">
            <a href="#home" className="inline-flex min-h-11 items-center type-mono link-underline">
              {text.backToTop}
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
