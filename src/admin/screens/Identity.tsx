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
      <figcaption className="text-sm text-muted">Preview when the link is shared</figcaption>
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
      <Section title="Identity">
        <TextField path={['meta', 'fullName']} label="Full name" placeholder="Full name" />
        <TextField path={['meta', 'brand']} label="Logo text in the navbar" help="Empty means the full name is used." />
        <TextField path={['meta', 'location']} label="Location" placeholder="City, Province" />
        <SelectField
          path={['meta', 'lang']}
          label="Site language"
          options={LANG_OPTIONS}
          help="The language of the site's buttons and built-in text. Text you type yourself is not translated."
        />
      </Section>

      <Section title="Search engines and share card">
        <TextField path={['meta', 'siteTitle']} label="Site title" help="Shown in the browser tab and in search results." />
        <TextField path={['meta', 'siteDescription']} label="Site description" multiline rows={3} help="One or two sentences for search results and the share card." />
        <TextField
          path={['meta', 'siteUrl']}
          label="Site URL"
          type="url"
          inputMode="url"
          placeholder="https://"
          help="The full site address, for example https://yourname.com."
        />
        <PhotoPicker path={['meta', 'ogPhotoId']} label="Share image" allowEmpty help="Empty means the hero photo is used." />
        <SharePreview />
      </Section>

      <Section title="Favicon" intro="The small icon in the browser tab, made automatically from your initials and the accent color.">
        <div className="flex items-end gap-4">
          <img src={favicon} alt="" className="size-8" />
          <img src={favicon} alt="" className="size-16" />
        </div>
      </Section>
    </>
  );
}
