import type { CtaTarget } from '../../../shared';
import { useEditor } from '../EditorContext';
import { HIGHLIGHT_HELP } from './About';
import { Section, SelectField, TextField, ToggleField } from '../ui/fields';
import { FocusPicker } from '../ui/FocusPicker';
import { PhotoPicker } from '../ui/PhotoPicker';

export const CTA_OPTIONS: readonly { value: CtaTarget; label: string }[] = [
  { value: 'work', label: 'Go to the Work section' },
  { value: 'contact', label: 'Go to the Contact section' },
  { value: 'whatsapp', label: 'Open WhatsApp' },
  { value: 'instagram', label: 'Open Instagram' },
  { value: 'cv', label: 'Open the CV' },
];

const CTA_HELP = 'A button that leads to the CV, WhatsApp, or Instagram hides itself while its link or number is empty.';

export function Hero() {
  const { draft } = useEditor();
  return (
    <>
      <Section title="Photo">
        <PhotoPicker path={['hero', 'photoId']} label="Hero photo" help="The large photo at the very top of the site." />
        {draft.hero.photoId && <FocusPicker photoId={draft.hero.photoId} />}
      </Section>

      <Section title="Text">
        <TextField path={['hero', 'eyebrow']} label="Small text above the name" help="For example your job title or field." />
        <TextField path={['hero', 'nameLine1']} label="Name, line 1" help={HIGHLIGHT_HELP} />
        <TextField path={['hero', 'nameLine2']} label="Name, line 2" help="Leave empty if the name fits on one line." />
        <TextField path={['hero', 'tagline']} label="Tagline" multiline rows={3} help="One or two sentences about what you do." />
        <TextField path={['hero', 'cornerLabel']} label="Corner text" help="Small text in the bottom right corner, for example your city." />
        <TextField
          path={['hero', 'cardRole']}
          label="Job title on the lanyard card"
          help="Empty means the latest job title from Experience is used. The card only shows on wide screens."
        />
      </Section>

      <Section title="Buttons">
        <TextField path={['hero', 'primaryCta', 'label']} label="Main button text" />
        <SelectField path={['hero', 'primaryCta', 'target']} label="Main button destination" options={CTA_OPTIONS} help={CTA_HELP} />
        <ToggleField path={['hero', 'secondaryCta', 'visible']} label="Show a second button" />
        {draft.hero.secondaryCta.visible && (
          <>
            <TextField path={['hero', 'secondaryCta', 'label']} label="Second button text" />
            <SelectField path={['hero', 'secondaryCta', 'target']} label="Second button destination" options={CTA_OPTIONS} />
          </>
        )}
        <ToggleField
          path={['hero', 'socials']}
          label="Show social links below the buttons"
          help="The list comes from the Contact screen (Instagram, LinkedIn, Website, and any other filled-in links)."
        />
      </Section>

      <Section title="CV">
        <ToggleField path={['meta', 'cv', 'visible']} label="Show the CV button" />
        <TextField
          path={['meta', 'cv', 'url']}
          label="CV link"
          type="url"
          inputMode="url"
          placeholder="https://"
          help="A link to your CV file, for example a Google Drive file anyone can open."
        />
      </Section>
    </>
  );
}
