import { LIMITS, type Stat } from '../../../shared';
import { useEditor } from '../EditorContext';
import { newItemId } from '../paths';
import { NumberField, Section, TextField } from '../ui/fields';
import { FocusPicker } from '../ui/FocusPicker';
import { ListEditor } from '../ui/ListEditor';
import { PhotoPicker } from '../ui/PhotoPicker';

export const HIGHLIGHT_HELP = 'Apit kata dengan bintang, misalnya *professional*, supaya kata itu berwarna aksen.';

/** Label menu dan judul bagian; dipakai semua layar bagian halaman. */
export function SectionHeadFields({ section }: { section: 'about' | 'experience' | 'education' | 'work' | 'gallery' | 'services' | 'contact' }) {
  return (
    <>
      <TextField path={[section, 'label']} label="Label menu" help="Nama bagian ini di menu navigasi." />
      <TextField path={[section, 'heading']} label="Judul bagian" help={HIGHLIGHT_HELP} />
    </>
  );
}

export function About() {
  const { draft } = useEditor();
  return (
    <>
      <Section title="Judul">
        <SectionHeadFields section="about" />
      </Section>

      <Section title="Potret">
        <PhotoPicker
          path={['about', 'portraitPhotoId']}
          label="Potret"
          help="Dipakai juga di kartu lanyard di bagian atas situs (layar lebar)."
        />
        {draft.about.portraitPhotoId && <FocusPicker photoId={draft.about.portraitPhotoId} />}
      </Section>

      <Section title="Paragraf" intro="Satu sampai tiga paragraf tentang dirimu.">
        <ListEditor<string>
          path={['about', 'paragraphs']}
          min={1}
          max={LIMITS.paragraphs}
          itemLabel={(_, i) => `paragraf ${i + 1}`}
          addLabel="Tambah paragraf"
          create={() => ''}
          render={(p, _, i) => <TextField path={p} label={`Paragraf ${i + 1}`} multiline rows={5} />}
        />
      </Section>

      <Section title="Angka" intro="Sampai empat angka singkat, misalnya lama pengalaman. Kosongkan daftar bila tidak perlu.">
        <ListEditor<Stat>
          path={['about', 'stats']}
          max={LIMITS.stats}
          reorder
          itemLabel={(_, i) => `stat ${i + 1}`}
          addLabel="Tambah stat"
          create={(items) => ({ id: newItemId('stat', items.map((s) => s.id)), value: 0, suffix: '', label: '' })}
          render={(p) => (
            <div className="grid gap-4 sm:grid-cols-[1fr_6rem]">
              <NumberField path={[...p, 'value']} label="Angka" />
              <TextField path={[...p, 'suffix']} label="Akhiran" help="Misalnya + atau %." />
              <div className="sm:col-span-2">
                <TextField path={[...p, 'label']} label="Keterangan" />
              </div>
            </div>
          )}
        />
      </Section>
    </>
  );
}
