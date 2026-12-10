// Tes regresi Task 10 Step 5: di `npm run dev`, CSP Worker (`script-src 'self'`) memblokir skrip inline, jadi
// index.html dev tidak boleh berisi skrip yang dieksekusi secara inline, dan preamble React Refresh dimuat dari entry.
import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { createServer, type Plugin, type PluginOption } from 'vite';
import react from '@vitejs/plugin-react';
import viteConfig, { externalReactPreamble } from '../../vite.config';

const indexHtml = readFileSync('index.html', 'utf8');
/** `<script>` tanpa `src` yang dieksekusi browser (bukan blok data JSON). */
const INLINE_EXECUTABLE_SCRIPT = /<script(?![^>]*\bsrc=)(?![^>]*\btype="application\/(?:ld\+)?json")[^>]*>/;

async function devHtml(plugins: Plugin[]): Promise<string> {
  const server = await createServer({
    configFile: false,
    logLevel: 'silent',
    plugins,
    server: { middlewareMode: true, ws: false },
  });
  try {
    return await server.transformIndexHtml('/', indexHtml);
  } finally {
    await server.close();
  }
}

it('plugin-react alone injects an inline preamble (the CSP problem this guards against)', async () => {
  const html = await devHtml([...react()]);
  expect(html).toMatch(INLINE_EXECUTABLE_SCRIPT);
  expect(html).toContain('injectIntoGlobalHook');
});

it('dev index.html has no inline executable script once the preamble is external', async () => {
  const html = await devHtml([...react(), externalReactPreamble()]);
  expect(html).not.toMatch(INLINE_EXECUTABLE_SCRIPT);
  expect(html).not.toContain('injectIntoGlobalHook');
  expect(html).toContain('<script type="module" src="/src/main.tsx"></script>');
});

function pluginNames(option: PluginOption): string[] {
  if (Array.isArray(option)) return option.flatMap(pluginNames);
  if (option && typeof option === 'object' && 'name' in option) return [option.name];
  return [];
}

it('vite.config.ts registers externalReactPreamble in its plugin list', () => {
  expect(pluginNames(viteConfig.plugins ?? [])).toContain('wp02:external-react-preamble');
});

it('src/main.tsx imports the React Refresh preamble before anything else', () => {
  const imports = readFileSync('src/main.tsx', 'utf8').match(/^import .*$/gm) ?? [];
  expect(imports[0]).toBe("import '@vitejs/plugin-react/preamble';");
});
