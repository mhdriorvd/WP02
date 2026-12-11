// Penanda aksen di judul: teks di antara sepasang bintang tampil berwarna aksen, misalnya `High-integrity *professional*`.
// Bisa diketik pemilik di CMS tanpa HTML. Bintang tanpa pasangan (atau pasangan kosong) tetap tampil apa adanya.

export interface HighlightPart {
  text: string;
  accent: boolean;
}

const MARKED = /\*([^*]+)\*/g;

export function parseHighlight(text: string): HighlightPart[] {
  const parts: HighlightPart[] = [];
  let last = 0;
  for (const match of text.matchAll(MARKED)) {
    if (match.index > last) parts.push({ text: text.slice(last, match.index), accent: false });
    parts.push({ text: match[1], accent: true });
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last), accent: false });
  return parts;
}

/** Teks tanpa penanda, untuk tempat yang bukan judul tampil (judul dialog, atribut). */
export function plainText(text: string): string {
  return text.replace(MARKED, '$1');
}
