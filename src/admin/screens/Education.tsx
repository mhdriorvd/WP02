import { LIMITS, type EducationEntry } from '../../../shared';
import { educationStatus } from '../../lib/timeline';
import { newItemId } from '../paths';
import { Section, TextField } from '../ui/fields';
import { ListEditor } from '../ui/ListEditor';
import { MonthField, thisMonth } from '../ui/MonthField';
import { PhotoPicker } from '../ui/PhotoPicker';
import { SectionHeadFields } from './About';
import { recencyOrder } from './Experience';

export function Education() {
  return (
    <>
      <Section title="Heading">
        <SectionHeadFields section="education" />
      </Section>

      <Section title="History" intro="Entries are sorted by date, the same as on the site: newest first.">
        <ListEditor<EducationEntry>
          path={['education', 'entries']}
          max={LIMITS.education}
          displayOrder={recencyOrder}
          itemLabel={(e, i) => `education ${e.institution.trim() || i + 1}`}
          addLabel="Add education"
          empty="No education history yet."
          create={(items) => ({
            id: newItemId('edu', items.map((e) => e.id)),
            institution: '',
            location: '',
            degree: '',
            start: thisMonth(),
            end: '',
            milestone: '',
            highlights: [],
            logoPhotoId: '',
          })}
          render={(p, entry) => (
            <div className="grid gap-5">
              <TextField path={[...p, 'institution']} label="School or university" />
              <TextField path={[...p, 'degree']} label="Degree or major" />
              <TextField path={[...p, 'location']} label="Location" placeholder="City" />
              <MonthField startPath={[...p, 'start']} endPath={[...p, 'end']} label="Period" />
              <p className="text-sm text-muted">
                {`Status: ${educationStatus(entry.end, new Date()) === 'graduated' ? 'Graduated' : 'In progress'}`}
              </p>
              <TextField path={[...p, 'milestone']} label="Achievement" help="One line at the bottom of the card, for example GPA 3.80 or cum laude." />
              <div className="grid gap-2">
                <p className="font-medium">Highlights</p>
                <ListEditor<string>
                  path={[...p, 'highlights']}
                  max={LIMITS.highlights}
                  reorder
                  itemLabel={(_, i) => `highlight ${i + 1}`}
                  addLabel="Add highlight"
                  empty="No highlights yet, for example key courses or activities."
                  create={() => ''}
                  render={(hp, _, i) => <TextField path={hp} label={`Highlight ${i + 1}`} />}
                />
              </div>
              <PhotoPicker path={[...p, 'logoPhotoId']} label="Logo" allowEmpty help="Optional." />
            </div>
          )}
        />
      </Section>
    </>
  );
}
