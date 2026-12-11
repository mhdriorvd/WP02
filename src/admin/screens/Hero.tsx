import type { CtaTarget } from '../../../shared';
import { useEditor } from '../EditorContext';
import { HIGHLIGHT_HELP } from './About';
import { Section, SelectField, TextField, ToggleField } from '../ui/fields';
import { FocusPicker } from '../ui/FocusPicker';
import { PhotoPicker } from '../ui/PhotoPicker';

export const CTA_OPTIONS: readonly { value: CtaTarget; label: string }[] = [
  { value: 'work', label: 'Ke bagian Karya' },
  { value: 'contact', label: 'Ke bagian Kontak' },
  { value: 'whatsapp', label: 'Buka WhatsApp' },
  { value: 'instagram', label: 'Buka Instagram' },
  { value: 'cv', label: 'Buka CV' },
];

const CTA_HELP = 'Tombol yang menuju CV, WhatsApp, atau Instagram hilang sendiri bila tautan atau nomornya belum diisi.';

export function Hero() {
  const { draft } = useEditor();
  return (
    <>
      <Section title="Foto">
        <PhotoPicker path={['hero', 'photoId']} label="Foto hero" help="Foto besar di bagian paling atas situs." />
        {draft.hero.photoId && <FocusPicker photoId={draft.hero.photoId} />}
      </Section>

      <Section title="Teks">
        <TextField path={['hero', 'eyebrow']} label="Teks kecil di atas nama" help="Misalnya jabatan atau bidang kerja." />
        <TextField path={['hero', 'nameLine1']} label="Nama baris 1" help={HIGHLIGHT_HELP} />
        <TextField path={['hero', 'nameLine2']} label="Nama baris 2" help="Kosongkan bila nama cukup satu baris." />
        <TextField path={['hero', 'tagline']} label="Tagline" multiline rows={3} help="Satu atau dua kalimat tentang apa yang kamu kerjakan." />
        <TextField path={['hero', 'cornerLabel']} label="Teks pojok" help="Teks kecil di pojok kanan bawah, misalnya kota." />
        <TextField
          path={['hero', 'cardRole']}
          label="Jabatan di kartu lanyard"
          help="Kosong berarti memakai jabatan terbaru dari Experience. Kartu hanya tampil di layar lebar."
        />
      </Section>

      <Section title="Tombol">
        <TextField path={['hero', 'primaryCta', 'label']} label="Tulisan tombol utama" />
        <SelectField path={['hero', 'primaryCta', 'target']} label="Tujuan tombol utama" options={CTA_OPTIONS} help={CTA_HELP} />
        <ToggleField path={['hero', 'secondaryCta', 'visible']} label="Tampilkan tombol kedua" />
        {draft.hero.secondaryCta.visible && (
          <>
            <TextField path={['hero', 'secondaryCta', 'label']} label="Tulisan tombol kedua" />
            <SelectField path={['hero', 'secondaryCta', 'target']} label="Tujuan tombol kedua" options={CTA_OPTIONS} />
          </>
        )}
        <ToggleField
          path={['hero', 'socials']}
          label="Tampilkan tautan sosmed di bawah tombol"
          help="Daftarnya diambil dari layar Kontak (Instagram, LinkedIn, Website, dan lainnya yang terisi)."
        />
      </Section>

      <Section title="CV">
        <ToggleField path={['meta', 'cv', 'visible']} label="Tampilkan tombol CV" />
        <TextField
          path={['meta', 'cv', 'url']}
          label="Tautan CV"
          type="url"
          inputMode="url"
          placeholder="https://"
          help="Tautan file CV, misalnya Google Drive yang bisa dibuka siapa saja."
        />
      </Section>
    </>
  );
}
