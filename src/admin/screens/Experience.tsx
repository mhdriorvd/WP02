import { LIMITS, type ExperienceEntry, type ExperienceKind } from '../../../shared';
import { sortByRecency } from '../../lib/timeline';
import { newItemId } from '../paths';
import { Section, SelectField, TextField, ToggleField } from '../ui/fields';
import { ListEditor } from '../ui/ListEditor';
import { MonthField, thisMonth } from '../ui/MonthField';
import { PhotoPicker } from '../ui/PhotoPicker';
import { SectionHeadFields } from './About';

const KIND_OPTIONS: readonly { value: ExperienceKind; label: string }[] = [
  { value: 'work', label: 'Work' },
  { value: 'organization', label: 'Organization' },
];

/** Indeks asli entri dalam urutan tampil di halaman publik (terbaru dulu). */
export function recencyOrder<E extends { start: string; end: string }>(entries: readonly E[]): number[] {
  return sortByRecency(entries).map((e) => entries.indexOf(e));
}

export function Experience() {
  return (
    <>
      <Section title="Heading">
        <SectionHeadFields section="experience" />
      </Section>

      <Section title="History" intro="Entries are sorted by date, the same as on the site: newest first.">
        <ListEditor<ExperienceEntry>
          path={['experience', 'entries']}
          max={LIMITS.experience}
          displayOrder={recencyOrder}
          itemLabel={(e, i) => `experience ${e.organization.trim() || i + 1}`}
          addLabel="Add experience"
          empty="No experience yet. Add your first job or organization."
          create={(items) => ({
            id: newItemId('exp', items.map((e) => e.id)),
            kind: 'work',
            organization: '',
            location: '',
            role: '',
            start: thisMonth(),
            end: '',
            duties: [],
            workLink: false,
            logoPhotoId: '',
          })}
          render={(p) => (
            <div className="grid gap-5">
              <SelectField path={[...p, 'kind']} label="Type" options={KIND_OPTIONS} help="Visitors can filter the list by type." />
              <TextField path={[...p, 'organization']} label="Company or organization" />
              <TextField path={[...p, 'role']} label="Job title" />
              <TextField path={[...p, 'location']} label="Location" placeholder="City" />
              <MonthField startPath={[...p, 'start']} endPath={[...p, 'end']} label="Period" />
              <div className="grid gap-2">
                <p className="font-medium">Duties</p>
                <ListEditor<string>
                  path={[...p, 'duties']}
                  max={LIMITS.duties}
                  reorder
                  itemLabel={(_, i) => `duty ${i + 1}`}
                  addLabel="Add duty"
                  empty="No duties yet. One line per duty or achievement."
                  create={() => ''}
                  render={(dp, _, i) => <TextField path={dp} label={`Duty ${i + 1}`} multiline rows={2} />}
                />
              </div>
              <ToggleField path={[...p, 'workLink']} label="Show a link to the Work section" />
              <PhotoPicker path={[...p, 'logoPhotoId']} label="Logo" allowEmpty help="Optional." />
            </div>
          )}
        />
      </Section>
    </>
  );
}
