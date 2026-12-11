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
      <Section title="Judul">
        <SectionHeadFields section="education" />
      </Section>

      <Section title="Riwayat" intro="Urutan mengikuti tanggal, sama seperti di situs: yang terbaru di atas.">
        <ListEditor<EducationEntry>
          path={['education', 'entries']}
          max={LIMITS.education}
          displayOrder={recencyOrder}
          itemLabel={(e, i) => `pendidikan ${e.institution.trim() || i + 1}`}
          addLabel="Tambah pendidikan"
          empty="Belum ada riwayat pendidikan."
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
              <TextField path={[...p, 'institution']} label="Sekolah atau kampus" />
              <TextField path={[...p, 'degree']} label="Gelar atau jurusan" />
              <TextField path={[...p, 'location']} label="Lokasi" placeholder="Kota" />
              <MonthField startPath={[...p, 'start']} endPath={[...p, 'end']} label="Periode" />
              <p className="text-sm text-muted">
                {`Status: ${educationStatus(entry.end, new Date()) === 'graduated' ? 'Lulus' : 'Sedang berjalan'}`}
              </p>
              <TextField path={[...p, 'milestone']} label="Pencapaian" help="Satu baris di kaki kartu, misalnya IPK 3,80 atau cum laude." />
              <div className="grid gap-2">
                <p className="font-medium">Sorotan</p>
                <ListEditor<string>
                  path={[...p, 'highlights']}
                  max={LIMITS.highlights}
                  reorder
                  itemLabel={(_, i) => `sorotan ${i + 1}`}
                  addLabel="Tambah sorotan"
                  empty="Belum ada sorotan, misalnya mata kuliah atau kegiatan penting."
                  create={() => ''}
                  render={(hp, _, i) => <TextField path={hp} label={`Sorotan ${i + 1}`} />}
                />
              </div>
              <PhotoPicker path={[...p, 'logoPhotoId']} label="Logo" allowEmpty help="Boleh kosong." />
            </div>
          )}
        />
      </Section>
    </>
  );
}
