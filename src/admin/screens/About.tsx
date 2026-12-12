import { LIMITS, type Stat } from '../../../shared';
import { useEditor } from '../EditorContext';
import { newItemId } from '../paths';
import { NumberField, Section, TextField } from '../ui/fields';
import { FocusPicker } from '../ui/FocusPicker';
import { ListEditor } from '../ui/ListEditor';
import { PhotoPicker } from '../ui/PhotoPicker';

export const HIGHLIGHT_HELP = 'Wrap a word in asterisks, for example *professional*, to show it in the accent color.';

/** Label menu dan judul bagian; dipakai semua layar bagian halaman. */
export function SectionHeadFields({ section }: { section: 'about' | 'experience' | 'education' | 'work' | 'gallery' | 'services' | 'contact' }) {
  return (
    <>
      <TextField path={[section, 'label']} label="Menu label" help="This section's name in the navigation menu." />
      <TextField path={[section, 'heading']} label="Section heading" help={HIGHLIGHT_HELP} />
    </>
  );
}

export function About() {
  const { draft } = useEditor();
  return (
    <>
      <Section title="Heading">
        <SectionHeadFields section="about" />
      </Section>

      <Section title="Portrait">
        <PhotoPicker
          path={['about', 'portraitPhotoId']}
          label="Portrait"
          help="Also used on the lanyard card at the top of the site (wide screens)."
        />
        {draft.about.portraitPhotoId && <FocusPicker photoId={draft.about.portraitPhotoId} />}
      </Section>

      <Section title="Paragraphs" intro="One to three paragraphs about yourself.">
        <ListEditor<string>
          path={['about', 'paragraphs']}
          min={1}
          max={LIMITS.paragraphs}
          itemLabel={(_, i) => `paragraph ${i + 1}`}
          addLabel="Add paragraph"
          create={() => ''}
          render={(p, _, i) => <TextField path={p} label={`Paragraph ${i + 1}`} multiline rows={5} />}
        />
      </Section>

      <Section title="Numbers" intro="Up to four short numbers, for example years of experience. Leave the list empty if you don't need it.">
        <ListEditor<Stat>
          path={['about', 'stats']}
          max={LIMITS.stats}
          reorder
          itemLabel={(_, i) => `stat ${i + 1}`}
          addLabel="Add stat"
          create={(items) => ({ id: newItemId('stat', items.map((s) => s.id)), value: 0, suffix: '', label: '' })}
          render={(p) => (
            <div className="grid gap-4 sm:grid-cols-[1fr_6rem]">
              <NumberField path={[...p, 'value']} label="Number" />
              <TextField path={[...p, 'suffix']} label="Suffix" help="For example + or %." />
              <div className="sm:col-span-2">
                <TextField path={[...p, 'label']} label="Caption" />
              </div>
            </div>
          )}
        />
      </Section>
    </>
  );
}
