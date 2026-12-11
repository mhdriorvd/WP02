import { faviconDataUrl, photoVariantUrl, type Lang } from '../../../shared';
import { findPhoto } from '../../lib/content';
import { useEditor } from '../EditorContext';
import { Section, SelectField, TextField } from '../ui/fields';
import { PhotoPicker } from '../ui/PhotoPicker';

const LANG_OPTIONS: readonly { value: Lang; label: string }[] = [
  { value: 'id', label: 'Bahasa Indonesia' },
  { value: 'en', label: 'English' },
];

function hostOf(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return '';
  }
}

/** Kira-kira tampilan tautan situs saat dibagikan di WhatsApp atau Facebook. */
function SharePreview() {
  const { draft, config } = useEditor();
  const { meta } = draft;
  const photo = findPhoto(draft, meta.ogPhotoId || draft.hero.photoId);
  const title = meta.siteTitle || meta.fullName;
  return (
    <figure className="grid gap-2">
      <figcaption className="text-sm text-muted">Pratinjau saat tautan dibagikan</figcaption>
      <div data-testid="share-preview" className="max-w-sm border border-line bg-surface">
        {photo && (
          <img
            src={photoVariantUrl(photo, 'md', config.imageBaseUrl)}
            alt=""
            className="aspect-[1.91/1] w-full object-cover"
            style={{ backgroundColor: photo.color, objectPosition: `${photo.focusX}% ${photo.focusY}%` }}
          />
        )}
        <div className="grid gap-1 p-3">
          {hostOf(meta.siteUrl) && <p className="type-mono text-muted">{hostOf(meta.siteUrl)}</p>}
          <p className="font-semibold">{title}</p>
          {meta.siteDescription && <p className="line-clamp-2 text-sm text-muted">{meta.siteDescription}</p>}
        </div>
      </div>
    </figure>
  );
}

export function Identity() {
  const { draft } = useEditor();
  const favicon = faviconDataUrl(draft.meta.fullName, draft.theme.accent);
  return (
    <>
      <Section title="Identitas">
        <TextField path={['meta', 'fullName']} label="Nama lengkap" placeholder="Nama lengkap" />
        <TextField path={['meta', 'brand']} label="Tulisan logo di navbar" help="Kosong berarti memakai nama lengkap." />
        <TextField path={['meta', 'location']} label="Lokasi" placeholder="Kota, Provinsi" />
        <SelectField
          path={['meta', 'lang']}
          label="Bahasa situs"
          options={LANG_OPTIONS}
          help="Bahasa tombol dan teks bawaan situs. Isi yang kamu ketik sendiri tidak ikut diterjemahkan."
        />
      </Section>

      <Section title="Mesin pencari dan kartu share">
        <TextField path={['meta', 'siteTitle']} label="Judul situs" help="Tampil di tab browser dan hasil pencarian." />
        <TextField path={['meta', 'siteDescription']} label="Deskripsi situs" multiline rows={3} help="Satu atau dua kalimat untuk hasil pencarian dan kartu share." />
        <TextField
          path={['meta', 'siteUrl']}
          label="URL situs"
          type="url"
          inputMode="url"
          placeholder="https://"
          help="Alamat lengkap situs, misalnya https://namakamu.com."
        />
        <PhotoPicker path={['meta', 'ogPhotoId']} label="Gambar share" allowEmpty help="Kosong berarti memakai foto hero." />
        <SharePreview />
      </Section>

      <Section title="Favicon" intro="Ikon kecil di tab browser, dibuat otomatis dari inisial nama dan warna aksen.">
        <div className="flex items-end gap-4">
          <img src={favicon} alt="" className="size-8" />
          <img src={favicon} alt="" className="size-16" />
        </div>
      </Section>
    </>
  );
}
