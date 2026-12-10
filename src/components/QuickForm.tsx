import { useId, useState, type FormEvent } from 'react';
import { quickFormMessage, whatsappUrl, type QuickFormFields } from '../lib/content';
import { useSite } from './SiteContext';

const EMPTY: QuickFormFields = { name: '', eventType: '', date: '', location: '' };
const FIELDS: Array<{ key: keyof QuickFormFields; type: 'text' | 'date'; autoComplete?: string }> = [
  { key: 'name', type: 'text', autoComplete: 'name' },
  { key: 'eventType', type: 'text' },
  { key: 'date', type: 'date' },
  { key: 'location', type: 'text', autoComplete: 'address-level2' },
];

/**
 * Form singkat yang menyusun pesan WhatsApp (PRD §14 Q9 default): tanpa backend, submit membuka WhatsApp di tab baru.
 * Hanya dirender bila `contact.quickForm` aktif dan nomor WhatsApp valid.
 */
export function QuickForm() {
  const { content, text } = useSite();
  const [fields, setFields] = useState<QuickFormFields>(EMPTY);
  const id = useId();

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const url = whatsappUrl(content.contact.whatsappNumber, quickFormMessage(fields, content, content.meta.lang));
    if (url) window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <form onSubmit={submit} aria-labelledby={`${id}-heading`} className="border-t border-line pt-8">
      <h3 id={`${id}-heading`} className="type-mono text-muted">
        {text.quickForm.heading}
      </h3>
      <div className="mt-6 grid gap-5 sm:grid-cols-2">
        {FIELDS.map(({ key, type, autoComplete }) => (
          <div key={key} className="flex flex-col gap-2">
            <label htmlFor={`${id}-${key}`} className="type-mono text-muted">
              {text.quickForm[key]}
            </label>
            <input
              id={`${id}-${key}`}
              name={key}
              type={type}
              autoComplete={autoComplete}
              value={fields[key]}
              onChange={(event) => setFields((f) => ({ ...f, [key]: event.target.value }))}
              className="min-h-12 rounded-none border border-line bg-bg-2 px-3 text-text [color-scheme:dark] hover:border-muted focus-visible:border-text"
            />
          </div>
        ))}
      </div>
      <button type="submit" className="btn-line mt-6">
        {text.quickForm.submit}
      </button>
    </form>
  );
}
