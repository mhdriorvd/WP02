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
      <span>Highlight this package</span>
    </label>
  );
}

function PackageFields({ path, index }: { path: Path; index: number }) {
  return (
    <div className="grid gap-5">
      <TextField path={[...path, 'name']} label="Package name" />
      <TextField path={[...path, 'price']} label="Price" help="Free text, for example Rp1.5 million or Contact me." />
      <TextField path={[...path, 'description']} label="Description" multiline rows={3} />
      <div className="grid gap-2">
        <p className="font-medium">What's included</p>
        <ListEditor<string>
          path={[...path, 'features']}
          max={LIMITS.features}
          reorder
          itemLabel={(_, i) => `item ${i + 1}`}
          addLabel="Add included item"
          create={() => ''}
          render={(fp, _, i) => <TextField path={fp} label={`Item ${i + 1}`} />}
        />
      </div>
      <HighlightToggle index={index} />
      <TextField path={[...path, 'highlightLabel']} label="Highlight label" help="Shown on the highlighted package, for example Most chosen." />
      <TextField path={[...path, 'ctaLabel']} label="Button text" help="The button opens WhatsApp with this package's name." />
    </div>
  );
}

export function Services() {
  return (
    <>
      <Section title="Heading">
        <SectionHeadFields section="services" />
        <TextField path={['services', 'intro']} label="Intro text" multiline rows={3} />
        <TextField path={['services', 'note']} label="Note below the packages" multiline rows={2} />
      </Section>

      <Section title="Packages" intro="Leave the list empty if you don't offer services; the section is then hidden.">
        <ListEditor<ServicePackage>
          path={['services', 'packages']}
          max={LIMITS.packages}
          reorder
          itemLabel={(p, i) => `package ${p.name.trim() || i + 1}`}
          addLabel="Add package"
          empty="No packages yet."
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
