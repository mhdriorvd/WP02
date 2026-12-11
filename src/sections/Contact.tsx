import { useRef } from 'react';
import { IconWhatsApp } from '../components/Icons';
import { QuickForm } from '../components/QuickForm';
import { Highlight } from '../components/Highlight';
import { SectionLabel } from '../components/SectionLabel';
import { useSite } from '../components/SiteContext';
import { contactActions, socialLinks } from '../lib/content';
import { gsap, SplitText } from '../motion/gsap';
import { magneticOffset } from '../motion/magnetic';
import { useMotion } from '../motion/useMotion';
import { sanitizeHttpUrl } from '../utils/url';

const external = { target: '_blank', rel: 'noopener noreferrer' } as const;

/** Efek E: baris judul asli memudar masuk bergiliran di atas salinan garisnya, mengikuti scroll. Hanya opacity. */
function fillHeading(heading: HTMLElement, outline: HTMLElement) {
  gsap.set(outline, { display: 'block' });
  // Salinan garis dipecah dengan cara yang sama: SplitText tidak memutus kata di tanda hubung ("Full-Stack"),
  // sedangkan teks biasa bisa, sehingga tanpa ini baris salinan dan baris judul bisa berbeda.
  SplitText.create(outline, { type: 'lines', aria: 'none', autoSplit: true });
  SplitText.create(heading, {
    type: 'lines',
    aria: 'auto',
    autoSplit: true,
    onSplit: (self) =>
      gsap.fromTo(
        self.lines,
        { opacity: 0 },
        {
          opacity: 1,
          ease: 'none',
          stagger: 0.5,
          // clamp(): di layar tinggi "top 35%" melewati scroll maksimum, dan judul akan tertinggal setengah terisi.
          scrollTrigger: { trigger: heading, start: 'clamp(top 85%)', end: 'clamp(top 35%)', scrub: true },
        },
      ),
  });
}

/**
 * Magnetic (desktop penuh): tautan tertarik ke pointer dalam radiusnya, labelnya bergeser 10% lebih jauh, dan memantul
 * kembali saat pointer keluar. Hanya pointer mouse; fokus keyboard tidak menggerakkan apa pun.
 */
function magnetize(section: HTMLElement) {
  const items = [...section.querySelectorAll<HTMLElement>('[data-magnetic]')].map((el) => ({
    el,
    label: el.querySelector<HTMLElement>('[data-magnetic-label]'),
    inside: false,
  }));
  const move = (x: number, y: number, duration: number, ease: string) => (item: (typeof items)[number]) => {
    gsap.to(item.el, { x, y, duration, ease, overwrite: 'auto' });
    if (item.label) gsap.to(item.label, { x: x * 0.1, y: y * 0.1, duration, ease, overwrite: 'auto' });
  };
  const release = (item: (typeof items)[number]) => {
    if (!item.inside) return;
    item.inside = false;
    move(0, 0, 0.6, 'elastic.out(1, 0.4)')(item);
  };
  // Tween dibuat di luar context (satu per gerak mouse akan menumpuk di sana); cleanup di bawah mematikannya.
  const onMove = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') return;
    for (const item of items) {
      // Pusat diukur tanpa geseran yang sedang berjalan, agar elemen tidak mengejar dirinya sendiri.
      const r = item.el.getBoundingClientRect();
      const cx = r.left + r.width / 2 - Number(gsap.getProperty(item.el, 'x'));
      const cy = r.top + r.height / 2 - Number(gsap.getProperty(item.el, 'y'));
      const { x, y } = magneticOffset(event.clientX - cx, event.clientY - cy, r.width, r.height);
      if (x === 0 && y === 0) release(item);
      else {
        item.inside = true;
        move(x, y, 0.4, 'power3.out')(item);
      }
    }
  };
  const onLeave = () => items.forEach(release);
  section.addEventListener('pointermove', onMove);
  section.addEventListener('pointerleave', onLeave);
  return () => {
    section.removeEventListener('pointermove', onMove);
    section.removeEventListener('pointerleave', onLeave);
    const targets = items.flatMap((item) => (item.label ? [item.el, item.label] : [item.el]));
    gsap.killTweensOf(targets);
    gsap.set(targets, { clearProps: 'transform' });
  };
}

/**
 * Puncak halaman (DESIGN §5): judul raksasa, tombol WhatsApp besar, Instagram dan email sebagai teks besar bergaris
 * bawah. Saluran yang kosong tidak dirender, jadi tidak ada tautan kosong (Review Focus 4). Dengan gerak: efek E pada
 * judul, dan WhatsApp serta Instagram magnetic di desktop penuh.
 */
export function Contact() {
  const { content, text } = useSite();
  const { contact, meta } = content;
  const actions = contactActions(content);
  const email = actions.email ? actions.email.slice('mailto:'.length) : '';
  const handle = contact.instagramHandle.trim().replace(/^@/, '');
  // Instagram sudah tampil besar di atas; sosmed lain (LinkedIn, Website, TikTok, YouTube) sebagai tautan kecil.
  const others = socialLinks(content, text.website).filter((link) => link.id !== 'instagram');
  const cvUrl = meta.cv.visible ? sanitizeHttpUrl(meta.cv.url) : '';
  const facts = [contact.availability, contact.location].filter((f) => f.trim() !== '');

  const sectionRef = useRef<HTMLElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const outlineRef = useRef<HTMLParagraphElement>(null);
  useMotion(
    sectionRef,
    (mode) => {
      if (mode === 'reduced') return;
      if (headingRef.current && outlineRef.current) fillHeading(headingRef.current, outlineRef.current);
      if (mode === 'full' && sectionRef.current) return magnetize(sectionRef.current);
    },
    [contact.heading, actions.whatsapp, actions.instagram],
  );

  return (
    <section ref={sectionRef} id="contact" className="px-4 pt-28 pb-20 sm:px-8 lg:pt-40 lg:pb-28">
      <SectionLabel id="contact" label={contact.label} />
      {contact.heading && (
        // Salinan garis hanya tampil dengan gerak (dipasang oleh fillHeading); tanpa gerak judul asli langsung penuh.
        <div className="relative mt-6">
          <p ref={outlineRef} aria-hidden="true" className="type-display type-outline absolute inset-0 hidden text-[clamp(3rem,10vw,11rem)]">
            <Highlight text={contact.heading} accent={false} />
          </p>
          <h2 ref={headingRef} className="type-display relative text-[clamp(3rem,10vw,11rem)]">
            <Highlight text={contact.heading} />
          </h2>
        </div>
      )}

      <div className="mt-12 grid gap-14 lg:mt-16 lg:grid-cols-12 lg:gap-8">
        <div className="flex flex-col gap-8 lg:col-span-5">
          {contact.intro && <p className="max-w-[46ch] text-lg">{contact.intro}</p>}
          {actions.whatsapp && (
            <a href={actions.whatsapp} {...external} data-magnetic className="btn-accent self-start px-7 py-4 text-lg">
              <span data-magnetic-label className="inline-flex items-center gap-2.5">
                <IconWhatsApp />
                {text.whatsappButton}
              </span>
            </a>
          )}
          {facts.length > 0 && (
            <ul className="type-mono flex flex-col gap-1 text-muted">
              {facts.map((fact, i) => (
                <li key={i}>{fact}</li>
              ))}
            </ul>
          )}
        </div>

        {(actions.instagram || email || others.length > 0 || cvUrl || (contact.quickForm && actions.whatsapp)) && (
          <div className="flex min-w-0 flex-col gap-10 lg:col-span-6 lg:col-start-7">
            {(actions.instagram || email) && (
              <ul className="flex flex-col gap-6">
                {actions.instagram && (
                  <li>
                    <p className="type-mono text-muted">Instagram</p>
                    <a
                      href={actions.instagram}
                      {...external}
                      data-magnetic
                      className="mt-1 inline-block text-[clamp(1.75rem,4vw,3.25rem)] font-medium leading-tight"
                    >
                      {/* Garis bawah di label: dekorasi teks tidak menurun ke inline-block yang digeser. */}
                      <span data-magnetic-label className="inline-block link-underline">
                        {handle ? `@${handle}` : 'Instagram'}
                      </span>
                    </a>
                  </li>
                )}
                {email && (
                  <li>
                    <p className="type-mono text-muted">Email</p>
                    <a
                      href={actions.email}
                      className="mt-1 inline-block text-[clamp(1.75rem,4vw,3.25rem)] font-medium leading-tight link-underline"
                    >
                      {email}
                    </a>
                  </li>
                )}
              </ul>
            )}
            {(others.length > 0 || cvUrl) && (
              <ul className="flex flex-wrap gap-x-6">
                {others.map((link) => (
                  <li key={link.id}>
                    <a href={link.href} {...external} className="inline-flex min-h-11 items-center link-underline">
                      {link.label}
                    </a>
                  </li>
                ))}
                {cvUrl && (
                  <li>
                    <a href={cvUrl} {...external} className="inline-flex min-h-11 items-center link-underline">
                      {text.downloadCv}
                    </a>
                  </li>
                )}
              </ul>
            )}
            {contact.quickForm && actions.whatsapp && <QuickForm />}
          </div>
        )}
      </div>
    </section>
  );
}
