// Preamble React Refresh sebagai modul, harus diimpor paling awal: CSP Worker memblokir versi inline-nya di dev
// (lihat `externalReactPreamble` di vite.config.ts). Saat build, modul ini kosong.
import '@vitejs/plugin-react/preamble';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { App } from './App';
import { readInlineContent } from './lib/siteData';
import { applyLang, applyTheme } from './lib/theme';

// Konten inline dibaca sinkron, dan tema diterapkan sebelum render pertama, agar tidak ada layar memuat atau
// kedipan warna aksen.
const initialContent = readInlineContent();
if (initialContent) {
  applyTheme(initialContent.theme, document.body);
  applyLang(initialContent.meta.lang);
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App initialContent={initialContent} />
  </StrictMode>,
);
