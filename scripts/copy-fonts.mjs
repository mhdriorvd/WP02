// Salin woff2 subset latin dari paket @fontsource ke public/fonts/ dan tulis src/styles/fonts.css.
// Jalankan: npm run fonts:build (hanya saat versi font berubah; hasilnya di-commit).
//
// Anggaran PRD §13.1 / DESIGN §3: total woff2 ≤ 120 KB. Archivo variable (sumbu wdth + wght) ≈ 90 KB,
// JetBrains Mono 400 ≈ 21 KB. Bobot 500 tidak disalin (total jadi 133 KB); label mono memakai 400.
//
// Wajah fallback "Archivo Fallback" (Arial) diberi size-adjust dan override metrik yang dihitung dari
// lebar kalimat contoh, agar pergantian font (font-display: swap) tidak menggeser layout teks isi.
// `xAvgCharWidth` di font variable tidak dipakai: nilainya mencakup instance lebar dan membuat
// size-adjust ≈ 130%, padahal lebar teks isi (wdth 100, wght 400) hampir sama dengan Arial.
import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as fontkit from 'fontkit';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const OUT_DIR = path.join(ROOT, 'public', 'fonts');
const CSS_FILE = path.join(ROOT, 'src', 'styles', 'fonts.css');

const FONTS = [
  {
    from: 'node_modules/@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2',
    to: 'archivo-latin-wdth.woff2',
  },
  {
    from: 'node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2',
    to: 'jetbrains-mono-latin-400.woff2',
  },
];

/** Kalimat contoh dan lebarnya di Arial (em), diukur sekali dari C:/Windows/Fonts/arial.ttf dengan fontkit. */
const SAMPLE =
  'Saya fotografer wedding dan potret di Bandung. Setiap seri dimulai dari obrolan panjang tentang cerita kalian.';
const ARIAL_SAMPLE_EM = 48.5874;

const UNICODE_RANGE =
  'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD';

const pct = (n) => `${(n * 100).toFixed(2)}%`;

async function main() {
  await mkdir(OUT_DIR, { recursive: true });
  for (const font of FONTS) await copyFile(path.join(ROOT, font.from), path.join(OUT_DIR, font.to));

  const archivo = fontkit.openSync(path.join(OUT_DIR, FONTS[0].to));
  const upm = archivo.unitsPerEm;
  const body = archivo.getVariation({ wdth: 100, wght: 400 });
  const run = body.layout(SAMPLE);
  const sampleEm = run.positions.reduce((sum, pos) => sum + pos.xAdvance, 0) / upm;
  const sizeAdjust = sampleEm / ARIAL_SAMPLE_EM;
  const ascent = archivo.ascent / upm / sizeAdjust;
  const descent = Math.abs(archivo.descent) / upm / sizeAdjust;

  const css = `/* Dibuat oleh scripts/copy-fonts.mjs. Jangan diedit manual. */
@font-face {
  font-family: 'Archivo';
  font-style: normal;
  font-display: swap;
  font-weight: 100 900;
  font-stretch: 62% 125%;
  src: url('/fonts/${FONTS[0].to}') format('woff2');
  unicode-range: ${UNICODE_RANGE};
}

@font-face {
  font-family: 'JetBrains Mono';
  font-style: normal;
  font-display: swap;
  font-weight: 400;
  src: url('/fonts/${FONTS[1].to}') format('woff2');
  unicode-range: ${UNICODE_RANGE};
}

@font-face {
  font-family: 'Archivo Fallback';
  src: local('Arial');
  size-adjust: ${pct(sizeAdjust)};
  ascent-override: ${pct(ascent)};
  descent-override: ${pct(descent)};
  line-gap-override: 0%;
}
`;
  await mkdir(path.dirname(CSS_FILE), { recursive: true });
  await writeFile(CSS_FILE, css, 'utf8');
  console.log(`Font disalin ke public/fonts; fallback size-adjust ${pct(sizeAdjust)}.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
