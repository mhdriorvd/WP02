import { IconWhatsApp } from '../components/Icons';
import { QuickForm } from '../components/QuickForm';
import { SectionLabel } from '../components/SectionLabel';
import { useSite } from '../components/SiteContext';
import { contactActions } from '../lib/content';
import { sanitizeHttpUrl } from '../utils/url';

const external = { target: '_blank', rel: 'noopener noreferrer' } as const;

/**
 * Puncak halaman (DESIGN §5): judul raksasa, tombol WhatsApp besar, Instagram dan email sebagai teks besar bergaris
 * bawah. Saluran yang kosong tidak dirender, jadi tidak ada tautan kosong (Review Focus 4). Efek E dan magnetic
 * adalah Plan 3.
 */
export function Contact() {
  const { content, text } = useSite();
  const { contact, meta } = content;
  const actions = contactActions(content);
  const email = actions.email ? actions.email.slice('mailto:'.length) : '';
  const handle = contact.instagramHandle.trim().replace(/^@/, '');
  const others = [
    { label: 'TikTok', href: sanitizeHttpUrl(contact.tiktokUrl) },
    { label: 'YouTube', href: sanitizeHttpUrl(contact.youtubeUrl) },
  ].filter((link) => link.href);
  const cvUrl = meta.cv.visible ? sanitizeHttpUrl(meta.cv.url) : '';
  const facts = [contact.availability, contact.location].filter((f) => f.trim() !== '');

  return (
    <section id="contact" className="px-4 pt-28 pb-20 sm:px-8 lg:pt-40 lg:pb-28">
      <SectionLabel id="contact" label={contact.label} />
      {contact.heading && <h2 className="type-display mt-6 text-[clamp(3rem,10vw,11rem)]">{contact.heading}</h2>}

      <div className="mt-12 grid gap-14 lg:mt-16 lg:grid-cols-12 lg:gap-8">
        <div className="flex flex-col gap-8 lg:col-span-5">
          {contact.intro && <p className="max-w-[46ch] text-lg">{contact.intro}</p>}
          {actions.whatsapp && (
            <a href={actions.whatsapp} {...external} className="btn-accent self-start px-7 py-4 text-lg">
              <IconWhatsApp />
              {text.whatsappButton}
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
                      className="mt-1 inline-block text-[clamp(1.75rem,4vw,3.25rem)] font-medium leading-tight link-underline"
                    >
                      {handle ? `@${handle}` : 'Instagram'}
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
                  <li key={link.label}>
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
