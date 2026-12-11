import { useSite } from './SiteContext';

/** Tanda tetap di tab pratinjau CMS: yang tampil adalah draft, belum isi situs yang tersimpan. */
export function PreviewBanner() {
  const { text } = useSite();
  return (
    <p
      role="status"
      className="type-mono pointer-events-none fixed bottom-4 left-4 z-[90] bg-text px-3 py-2 text-bg shadow-[0_0_0_1px_var(--bg)]"
    >
      {text.previewBanner}
    </p>
  );
}
