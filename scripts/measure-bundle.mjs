// Perkiraan JS publik awal (PRD §13.1: ≤ 150 KB gzip) tanpa `npm run build`, yang menyalin berkas rahasia lokal ke
// dist. esbuild membundel `src/main.tsx` sekali, diminifikasi, ke folder sementara; CSS dan aset tidak dihitung.
// Pemakaian: node scripts/measure-bundle.mjs [--without-motion]
//   --without-motion  gsap dan lenis tidak dihitung (pembanding sebelum gerak masuk ke bundle)
import { build } from 'esbuild';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const LIMIT_KB = 150;
const withoutMotion = process.argv.includes('--without-motion');
const outdir = mkdtempSync(join(tmpdir(), 'wp02-bundle-'));

try {
  const result = await build({
    entryPoints: ['src/main.tsx'],
    bundle: true,
    minify: true,
    format: 'esm',
    target: 'es2022',
    jsx: 'automatic',
    outdir,
    metafile: true,
    logLevel: 'error',
    loader: { '.css': 'empty', '.woff2': 'empty', '.webp': 'empty', '.svg': 'empty' },
    external: ['@vitejs/plugin-react/preamble', ...(withoutMotion ? ['gsap', 'gsap/*', 'lenis'] : [])],
    define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env.DEV': 'false' },
  });
  const file = Object.keys(result.metafile.outputs).find((name) => name.endsWith('.js'));
  const code = readFileSync(file);
  const gzipKb = gzipSync(code, { level: 9 }).length / 1024;
  const label = withoutMotion ? 'tanpa gsap/lenis' : 'lengkap';
  console.log(`JS publik awal (${label}): ${(code.length / 1024).toFixed(1)} KB, gzip ${gzipKb.toFixed(1)} KB (batas ${LIMIT_KB} KB)`);
  if (gzipKb > LIMIT_KB) process.exitCode = 1;
} finally {
  rmSync(outdir, { recursive: true, force: true });
}
