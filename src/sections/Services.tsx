import { useRef } from 'react';
import { RevealHeading } from '../components/RevealHeading';
import { SectionLabel } from '../components/SectionLabel';
import { useSite } from '../components/SiteContext';
import { firstName, resolveCta } from '../lib/content';
import { gsap } from '../motion/gsap';
import { useMotion } from '../motion/useMotion';

/**
 * Daftar harga editorial (DESIGN §5): satu baris lebar per paket, dipisah garis tipis, tanpa kartu. Jumlah paket
 * mengikuti konten (1–4). Label sorotan hanya teks mono, tanpa border atau warna aksen.
 */
export function Services() {
  const { content, text } = useSite();
  const { services, meta } = content;
  const name = firstName(meta.fullName);
  const listRef = useRef<HTMLUListElement>(null);

  // Baris paket muncul bergiliran, dan garis pemisahnya tumbuh dari kiri (PRD §9.8).
  useMotion(
    listRef,
    (mode) => {
      const list = listRef.current;
      if (mode === 'reduced' || !list) return;
      const trigger = { trigger: list, start: 'top 85%', once: true };
      // Hanya opacity, bukan autoAlpha: visibility: hidden akan menyembunyikan tautan paket dari Tab dan pembaca
      // layar sampai daftar ini di-scroll ke layar.
      gsap.from(list.querySelectorAll('[data-package]'), {
        opacity: 0,
        y: 24,
        duration: 0.8,
        ease: 'power4.out',
        stagger: 0.1,
        scrollTrigger: trigger,
      });
      gsap.from(list.querySelectorAll('[data-rule]'), {
        scaleX: 0,
        duration: 1,
        ease: 'power4.inOut',
        stagger: 0.1,
        scrollTrigger: trigger,
      });
    },
    [services.packages.length],
  );

  return (
    <section id="services" className="px-4 pt-28 pb-24 sm:px-8 lg:pt-36 lg:pb-32">
      <div className="grid gap-6 lg:grid-cols-12 lg:gap-8">
        <div className="lg:col-span-5">
          <SectionLabel id="services" label={services.label} />
          {services.heading && (
            <RevealHeading className="type-display mt-6 text-[clamp(3rem,6vw,7rem)]">{services.heading}</RevealHeading>
          )}
          {services.intro && <p className="mt-6 max-w-[46ch] text-muted">{services.intro}</p>}
        </div>

        <div className="lg:col-span-7 lg:pt-10">
          <ul ref={listRef} className="max-w-[72ch] border-t border-line">
            {services.packages.map((pkg) => {
              const cta = resolveCta('whatsapp', content, text.packageMessage(name, pkg.name));
              const features = pkg.features.filter((f) => f.trim() !== '');
              return (
                <li key={pkg.id} data-package className="relative py-8 lg:py-10">
                  {/* Garis pemisah sebagai elemen agar bisa tumbuh dengan transform; tanpa gerak tampil penuh. */}
                  <span data-rule aria-hidden="true" className="absolute inset-x-0 bottom-0 h-px origin-left bg-line" />
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-baseline sm:justify-between sm:gap-8">
                    <h3 className="type-display text-[clamp(1.75rem,3.2vw,2.75rem)]">
                      {pkg.name}
                      {pkg.highlighted && pkg.highlightLabel && (
                        <span data-highlight className="type-mono ml-3 align-middle text-muted normal-case">
                          {pkg.highlightLabel}
                        </span>
                      )}
                    </h3>
                    {pkg.price && <p className="shrink-0 text-lg font-medium sm:text-right">{pkg.price}</p>}
                  </div>
                  {pkg.description && <p className="mt-4 text-muted">{pkg.description}</p>}
                  {features.length > 0 && (
                    <ul className="mt-5 grid gap-x-8 gap-y-1.5 text-muted sm:grid-cols-2">
                      {features.map((feature, i) => (
                        <li key={i} className="flex gap-3">
                          <span aria-hidden="true" className="text-muted/50">
                            /
                          </span>
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {cta && (
                    <a
                      href={cta.href}
                      {...(cta.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                      className="mt-6 inline-flex min-h-11 items-center link-underline"
                    >
                      {pkg.ctaLabel ||
                        (cta.href.startsWith('mailto:') ? text.emailButton : cta.external ? text.whatsappButton : text.contactButton)}
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
          {services.note && <p className="type-mono mt-8 max-w-[72ch] text-muted normal-case">{services.note}</p>}
        </div>
      </div>
    </section>
  );
}
