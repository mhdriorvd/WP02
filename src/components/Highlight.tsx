import { parseHighlight } from '../lib/highlight';

/**
 * Judul dengan frasa beraksen (`*frasa*`). `accent={false}` memberi potongan yang sama tanpa warna, untuk salinan garis
 * judul Kontak agar barisnya pecah persis sama.
 */
export function Highlight({ text, accent = true }: { text: string; accent?: boolean }) {
  return (
    <>
      {parseHighlight(text).map((part, i) =>
        part.accent ? (
          <span key={i} className={accent ? 'text-accent' : undefined}>
            {part.text}
          </span>
        ) : (
          part.text
        ),
      )}
    </>
  );
}
