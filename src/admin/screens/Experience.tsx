import { LIMITS, type ExperienceEntry, type ExperienceKind } from '../../../shared';
import { sortByRecency } from '../../lib/timeline';
import { newItemId } from '../paths';
import { Section, SelectField, TextField, ToggleField } from '../ui/fields';
import { ListEditor } from '../ui/ListEditor';
import { MonthField, thisMonth } from '../ui/MonthField';
import { PhotoPicker } from '../ui/PhotoPicker';
import { SectionHeadFields } from './About';

const KIND_OPTIONS: readonly { value: ExperienceKind; label: string }[] = [
  { value: 'work', label: 'Kerja' },
  { value: 'organization', label: 'Organisasi' },
];

/** Indeks asli entri dalam urutan tampil di halaman publik (terbaru dulu). */
export function recencyOrder<E extends { start: string; end: string }>(entries: readonly E[]): number[] {
  return sortByRecency(entries).map((e) => entries.indexOf(e));
}

export function Experience() {
  return (
    <>
      <Section title="Judul">
        <SectionHeadFields section="experience" />
      </Section>

      <Section title="Riwayat" intro="Urutan mengikuti tanggal, sama seperti di situs: yang terbaru di atas.">
        <ListEditor<ExperienceEntry>
          path={['experience', 'entries']}
          max={LIMITS.experience}
          displayOrder={recencyOrder}
          itemLabel={(e, i) => `pengalaman ${e.organization.trim() || i + 1}`}
          addLabel="Tambah pengalaman"
          empty="Belum ada pengalaman. Tambahkan pekerjaan atau organisasi pertamamu."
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
              <SelectField path={[...p, 'kind']} label="Jenis" options={KIND_OPTIONS} help="Pengunjung bisa menyaring daftar menurut jenis." />
              <TextField path={[...p, 'organization']} label="Perusahaan atau organisasi" />
              <TextField path={[...p, 'role']} label="Jabatan" />
              <TextField path={[...p, 'location']} label="Lokasi" placeholder="Kota" />
              <MonthField startPath={[...p, 'start']} endPath={[...p, 'end']} label="Periode" />
              <div className="grid gap-2">
                <p className="font-medium">Tugas</p>
                <ListEditor<string>
                  path={[...p, 'duties']}
                  max={LIMITS.duties}
                  reorder
                  itemLabel={(_, i) => `tugas ${i + 1}`}
                  addLabel="Tambah tugas"
                  empty="Belum ada tugas. Satu baris per tugas atau pencapaian."
                  create={() => ''}
                  render={(dp, _, i) => <TextField path={dp} label={`Tugas ${i + 1}`} multiline rows={2} />}
                />
              </div>
              <ToggleField path={[...p, 'workLink']} label="Tampilkan tautan ke bagian Karya" />
              <PhotoPicker path={[...p, 'logoPhotoId']} label="Logo" allowEmpty help="Boleh kosong." />
            </div>
          )}
        />
      </Section>
    </>
  );
}
