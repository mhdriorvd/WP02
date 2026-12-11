import { whatsappUrl } from '../../lib/content';
import { useEditor } from '../EditorContext';
import { Section, TextField, ToggleField } from '../ui/fields';
import { SectionHeadFields } from './About';

export const CONTACT_HIDDEN_WARNING = 'Pengunjung tidak akan punya cara menghubungimu.';

export function Contact() {
  const { draft, go } = useEditor();
  const { contact } = draft;
  const waLink = whatsappUrl(contact.whatsappNumber, contact.whatsappMessage);
  return (
    <>
      {!contact.visible && (
        <div className="grid gap-2 border border-line bg-surface p-4">
          <p className="font-medium">{CONTACT_HIDDEN_WARNING}</p>
          <p className="text-sm text-muted">Bagian Kontak sedang disembunyikan. Tampilkan lagi lewat layar Tampilan.</p>
          <button type="button" onClick={() => go('appearance')} className="btn-line justify-self-start px-4">
            Buka Tampilan
          </button>
        </div>
      )}

      <Section title="Judul">
        <SectionHeadFields section="contact" />
        <TextField path={['contact', 'intro']} label="Kalimat pembuka" multiline rows={3} />
        <TextField path={['contact', 'availability']} label="Ketersediaan" help="Misalnya: Terbuka untuk tawaran kerja." />
        <TextField path={['contact', 'location']} label="Lokasi" placeholder="Kota, Provinsi" />
      </Section>

      <Section title="Email dan WhatsApp">
        <TextField path={['contact', 'email']} label="Email" type="email" inputMode="email" placeholder="email@contoh.com" />
        <TextField
          path={['contact', 'whatsappNumber']}
          label="Nomor WhatsApp"
          type="tel"
          inputMode="numeric"
          placeholder="6281234567890"
          help="Diawali kode negara tanpa 0 dan tanpa tanda +, misalnya 6281234567890."
        />
        {waLink && (
          <a href={waLink} target="_blank" rel="noopener" className="btn-line justify-self-start px-4">
            Tes buka WhatsApp
          </a>
        )}
        <TextField
          path={['contact', 'whatsappMessage']}
          label="Pesan awal WhatsApp"
          multiline
          rows={3}
          help="Teks yang sudah terisi saat pengunjung membuka chat. {name} diganti nama lengkap."
        />
        <ToggleField
          path={['contact', 'quickForm']}
          label="Tampilkan formulir singkat"
          help="Pengunjung mengisi nama dan pesan, lalu dikirim lewat WhatsApp. Butuh nomor WhatsApp yang benar."
        />
      </Section>

      <Section title="Sosial media" intro="Yang kosong tidak ditampilkan. Daftar ini juga dipakai di bawah tombol Hero.">
        <TextField path={['contact', 'instagramHandle']} label="Username Instagram" placeholder="tanpa @" />
        <TextField
          path={['contact', 'instagramUrl']}
          label="Tautan Instagram"
          type="url"
          inputMode="url"
          placeholder="https://"
          help="Opsional. Kosong berarti tautan dibuat dari username."
        />
        <TextField path={['contact', 'linkedinUrl']} label="LinkedIn" type="url" inputMode="url" placeholder="https://" />
        <TextField path={['contact', 'websiteUrl']} label="Website" type="url" inputMode="url" placeholder="https://" />
        <TextField
          path={['contact', 'websitePendingText']}
          label="Teks pengganti Website"
          help="Tampil di baris Website hanya selama Website kosong, misalnya: Segera hadir. Kosong berarti baris itu tidak tampil."
        />
        <TextField path={['contact', 'tiktokUrl']} label="TikTok" type="url" inputMode="url" placeholder="https://" />
        <TextField path={['contact', 'youtubeUrl']} label="YouTube" type="url" inputMode="url" placeholder="https://" />
      </Section>
    </>
  );
}
