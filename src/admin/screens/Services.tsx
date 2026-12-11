import { LIMITS, type ServicePackage } from '../../../shared';
import { useEditor } from '../EditorContext';
import { newItemId, type Path } from '../paths';
import { Section, TextField } from '../ui/fields';
import { ListEditor } from '../ui/ListEditor';
import { SectionHeadFields } from './About';

/** Hanya satu paket yang boleh disorot: menyalakan satu mematikan yang lain. */
function HighlightToggle({ index }: { index: number }) {
  const { draft, update } = useEditor();
  const checked = draft.services.packages[index]?.highlighted === true;
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3">
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        onChange={(e) =>
          update((c) => ({
            ...c,
            services: {
              ...c.services,
              packages: c.services.packages.map((p, i) => ({ ...p, highlighted: i === index ? e.target.checked : false })),
            },
          }))
        }
        className="size-5 shrink-0 accent-[var(--text)]"
      />
      <span>Sorot paket ini</span>
    </label>
  );
}

function PackageFields({ path, index }: { path: Path; index: number }) {
  return (
    <div className="grid gap-5">
      <TextField path={[...path, 'name']} label="Nama paket" />
      <TextField path={[...path, 'price']} label="Harga" help="Tulis bebas, misalnya Rp1,5 juta atau Hubungi saya." />
      <TextField path={[...path, 'description']} label="Deskripsi" multiline rows={3} />
      <div className="grid gap-2">
        <p className="font-medium">Isi paket</p>
        <ListEditor<string>
          path={[...path, 'features']}
          max={LIMITS.features}
          reorder
          itemLabel={(_, i) => `isi ${i + 1}`}
          addLabel="Tambah isi paket"
          create={() => ''}
          render={(fp, _, i) => <TextField path={fp} label={`Isi ${i + 1}`} />}
        />
      </div>
      <HighlightToggle index={index} />
      <TextField path={[...path, 'highlightLabel']} label="Label sorotan" help="Tampil di paket yang disorot, misalnya Paling sering dipilih." />
      <TextField path={[...path, 'ctaLabel']} label="Tulisan tombol" help="Tombol membuka WhatsApp dengan nama paket ini." />
    </div>
  );
}

export function Services() {
  return (
    <>
      <Section title="Judul">
        <SectionHeadFields section="services" />
        <TextField path={['services', 'intro']} label="Kalimat pembuka" multiline rows={3} />
        <TextField path={['services', 'note']} label="Catatan di bawah paket" multiline rows={2} />
      </Section>

      <Section title="Paket" intro="Kosongkan daftar bila tidak menawarkan jasa; bagian ini lalu tidak tampil.">
        <ListEditor<ServicePackage>
          path={['services', 'packages']}
          max={LIMITS.packages}
          reorder
          itemLabel={(p, i) => `paket ${p.name.trim() || i + 1}`}
          addLabel="Tambah paket"
          empty="Belum ada paket."
          create={(items) => ({
            id: newItemId('pkg', items.map((p) => p.id)),
            name: '',
            price: '',
            description: '',
            features: [],
            highlighted: false,
            highlightLabel: '',
            ctaLabel: '',
          })}
          render={(p, _, i) => <PackageFields path={p} index={i} />}
        />
      </Section>
    </>
  );
}
