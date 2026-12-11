import { ACCENT_PRESETS, type AccentId } from '../../../shared';
import type { SectionId } from '../../lib/content';
import { useEditor } from '../EditorContext';
import type { ScreenId } from '../fields';
import { hiddenReasons } from '../todo';
import { Section, ToggleField } from '../ui/fields';
import { CONTACT_HIDDEN_WARNING } from './Contact';

/** Urutan sama dengan halaman publik. */
const SECTIONS: readonly { id: SectionId; label: string; screen: ScreenId }[] = [
  { id: 'about', label: 'Tentang', screen: 'about' },
  { id: 'education', label: 'Education', screen: 'education' },
  { id: 'experience', label: 'Experience', screen: 'experience' },
  { id: 'work', label: 'Karya', screen: 'work' },
  { id: 'gallery', label: 'Galeri', screen: 'gallery' },
  { id: 'services', label: 'Layanan', screen: 'services' },
  { id: 'contact', label: 'Kontak', screen: 'contact' },
];

function AccentPicker() {
  const { draft, set } = useEditor();
  return (
    <fieldset className="grid gap-3">
      <legend className="pb-1.5 font-medium">Warna aksen</legend>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {(Object.entries(ACCENT_PRESETS) as [AccentId, (typeof ACCENT_PRESETS)[AccentId]][]).map(([id, preset]) => (
          <label
            key={id}
            className="flex cursor-pointer items-center gap-4 border border-line p-3 has-[:checked]:border-text has-[:checked]:bg-surface"
          >
            <input
              type="radio"
              name="accent"
              value={id}
              checked={draft.theme.accent === id}
              onChange={() => set(['theme', 'accent'], id)}
              className="size-5 shrink-0 accent-[var(--text)]"
            />
            <span className="grid min-w-0 flex-1 gap-2">
              <span className="font-medium">{preset.name}</span>
              <span className="flex items-center gap-3" aria-hidden="true">
                <span className="px-3 py-1.5 text-sm font-semibold text-on-accent" style={{ backgroundColor: preset.hex }}>
                  Hubungi
                </span>
                <span className="type-display text-2xl" style={{ color: preset.hex }}>
                  07
                </span>
              </span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Appearance() {
  const { draft, go } = useEditor();
  const reasons = hiddenReasons(draft);
  return (
    <>
      <Section title="Warna dan efek">
        <AccentPicker />
        <ToggleField path={['theme', 'grain']} label="Tekstur butiran" help="Lapisan butiran halus seperti film di seluruh halaman." />
        <ToggleField
          path={['intro', 'enabled']}
          label="Intro pembuka"
          help="Layar hitung sebelum halaman tampil. Muncul penuh sekali per pengunjung, lalu versi singkat."
        />
      </Section>

      <Section title="Bagian halaman" intro="Hero selalu tampil. Bagian lain bisa disembunyikan tanpa menghapus isinya.">
        <ul className="grid gap-4">
          {SECTIONS.map((s) => (
            <li key={s.id} className="grid gap-2 border-b border-line pb-4 last:border-b-0">
              <ToggleField path={[s.id, 'visible']} label={s.label} />
              {reasons[s.id] && (
                <div className="flex flex-wrap items-center gap-3 pl-8">
                  <p className="text-sm text-muted">{reasons[s.id]}</p>
                  <button type="button" onClick={() => go(s.screen)} className="min-h-11 text-sm underline">
                    {`Buka ${s.label}`}
                  </button>
                </div>
              )}
              {s.id === 'contact' && !draft.contact.visible && <p className="pl-8 text-sm font-medium">{CONTACT_HIDDEN_WARNING}</p>}
            </li>
          ))}
        </ul>
      </Section>
    </>
  );
}
