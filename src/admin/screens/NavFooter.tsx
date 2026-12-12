import { Section, TextField, ToggleField } from '../ui/fields';

export function NavFooter() {
  return (
    <>
      <Section title="Navbar" intro="The logo text is set on the Identity & SEO screen.">
        <TextField
          path={['meta', 'contactButton']}
          label="Contact button text"
          help="The button at the top right. Empty means the default text (Hubungi or Contact, by site language)."
        />
      </Section>

      <Section title="Footer">
        <TextField
          path={['meta', 'footerText']}
          label="Footer text"
          help="{year} becomes the current year and {name} becomes the full name automatically."
        />
        <ToggleField
          path={['meta', 'showFooterAdminLink']}
          label="Show the admin link in the footer"
          help="When hidden, this page still opens at the /admin address."
        />
        <TextField path={['meta', 'adminLinkLabel']} label="Admin link text" help="Empty means Admin." />
      </Section>
    </>
  );
}
