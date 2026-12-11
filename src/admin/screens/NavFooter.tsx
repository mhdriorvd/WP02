import { Section, TextField, ToggleField } from '../ui/fields';

export function NavFooter() {
  return (
    <>
      <Section title="Navbar" intro="Tulisan logo diatur di layar Identitas & SEO.">
        <TextField
          path={['meta', 'contactButton']}
          label="Tulisan tombol kontak"
          help="Tombol di kanan atas. Kosong berarti memakai teks bawaan (Hubungi atau Contact)."
        />
      </Section>

      <Section title="Footer">
        <TextField
          path={['meta', 'footerText']}
          label="Teks footer"
          help="{year} diganti tahun berjalan dan {name} diganti nama lengkap secara otomatis."
        />
        <ToggleField
          path={['meta', 'showFooterAdminLink']}
          label="Tampilkan tautan admin di footer"
          help="Bila disembunyikan, halaman ini tetap bisa dibuka lewat alamat /admin."
        />
        <TextField path={['meta', 'adminLinkLabel']} label="Tulisan tautan admin" help="Kosong berarti Admin." />
      </Section>
    </>
  );
}
