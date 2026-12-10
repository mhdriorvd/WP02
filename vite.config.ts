import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { cloudflare } from '@cloudflare/vite-plugin';

/**
 * Dev saja. Worker memasang CSP `script-src 'self'` pada `/` dan `/admin` (juga di dev), sehingga skrip inline
 * preamble React Refresh yang disisipkan plugin-react ke index.html diblokir dan halaman kosong ("can't detect
 * preamble"). Preamble dimuat sebagai modul dari `src/main.tsx` (`@vitejs/plugin-react/preamble`, modul kosong saat
 * build), jadi salinan inline-nya dibuang di sini. Dengan begitu CSP dev sama dengan CSP produksi.
 */
export function externalReactPreamble(): Plugin {
  let inlineTag = '';
  return {
    name: 'wp02:external-react-preamble',
    apply: 'serve',
    configResolved(config) {
      inlineTag = `<script type="module">${react.preambleCode.replace('__BASE__', config.base)}</script>`;
    },
    transformIndexHtml: {
      order: 'post',
      handler: (html) => html.replace(inlineTag, ''),
    },
  };
}

export default defineConfig({
  plugins: [react(), externalReactPreamble(), tailwindcss(), cloudflare({ viteEnvironment: { name: 'worker' } })],
  environments: {
    worker: { build: { sourcemap: true } },
  },
  server: { host: '127.0.0.1' },
});
