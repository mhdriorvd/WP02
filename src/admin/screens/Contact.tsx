import { whatsappUrl } from '../../lib/content';
import { useEditor } from '../EditorContext';
import { Section, TextField, ToggleField } from '../ui/fields';
import { SectionHeadFields } from './About';

export const CONTACT_HIDDEN_WARNING = 'Visitors will have no way to contact you.';

export function Contact() {
  const { draft, go } = useEditor();
  const { contact } = draft;
  const waLink = whatsappUrl(contact.whatsappNumber, contact.whatsappMessage);
  return (
    <>
      {!contact.visible && (
        <div className="grid gap-2 border border-line bg-surface p-4">
          <p className="font-medium">{CONTACT_HIDDEN_WARNING}</p>
          <p className="text-sm text-muted">The Contact section is hidden. Show it again on the Appearance screen.</p>
          <button type="button" onClick={() => go('appearance')} className="btn-line justify-self-start px-4">
            Open Appearance
          </button>
        </div>
      )}

      <Section title="Heading">
        <SectionHeadFields section="contact" />
        <TextField path={['contact', 'intro']} label="Intro text" multiline rows={3} />
        <TextField path={['contact', 'availability']} label="Availability" help="For example: Open to job offers." />
        <TextField path={['contact', 'location']} label="Location" placeholder="City, Province" />
      </Section>

      <Section title="Email and WhatsApp">
        <TextField path={['contact', 'email']} label="Email" type="email" inputMode="email" placeholder="email@example.com" />
        <TextField
          path={['contact', 'whatsappNumber']}
          label="WhatsApp number"
          type="tel"
          inputMode="numeric"
          placeholder="6281234567890"
          help="Start with the country code, without a leading 0 or a + sign, for example 6281234567890."
        />
        {waLink && (
          <a href={waLink} target="_blank" rel="noopener" className="btn-line justify-self-start px-4">
            Test opening WhatsApp
          </a>
        )}
        <TextField
          path={['contact', 'whatsappMessage']}
          label="WhatsApp opening message"
          multiline
          rows={3}
          help="Text already filled in when a visitor opens the chat. {name} becomes the full name."
        />
        <ToggleField
          path={['contact', 'quickForm']}
          label="Show the quick form"
          help="Visitors type their name and message, then send it through WhatsApp. Needs a valid WhatsApp number."
        />
      </Section>

      <Section title="Social media" intro="Empty links are not shown. This list is also used below the Hero buttons.">
        <TextField path={['contact', 'instagramHandle']} label="Instagram username" placeholder="without @" />
        <TextField
          path={['contact', 'instagramUrl']}
          label="Instagram link"
          type="url"
          inputMode="url"
          placeholder="https://"
          help="Optional. Empty means the link is built from the username."
        />
        <TextField path={['contact', 'linkedinUrl']} label="LinkedIn" type="url" inputMode="url" placeholder="https://" />
        <TextField path={['contact', 'websiteUrl']} label="Website" type="url" inputMode="url" placeholder="https://" />
        <TextField
          path={['contact', 'websitePendingText']}
          label="Website placeholder text"
          help="Shown on the Website row only while Website is empty, for example: Coming soon. Empty means the row is hidden."
        />
        <TextField path={['contact', 'tiktokUrl']} label="TikTok" type="url" inputMode="url" placeholder="https://" />
        <TextField path={['contact', 'youtubeUrl']} label="YouTube" type="url" inputMode="url" placeholder="https://" />
      </Section>
    </>
  );
}
