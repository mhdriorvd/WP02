// Preamble React Refresh sebagai modul, harus diimpor paling awal: CSP Worker memblokir versi inline-nya di dev
// (lihat `externalReactPreamble` di vite.config.ts). Saat build, modul ini kosong.
import '@vitejs/plugin-react/preamble';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { loadContent } from './lib/siteData';
import { applyTheme } from './lib/theme';
import { Prototype } from './prototype/Prototype';

// Branch proto/uji-rasa: halaman diganti prototipe sekali buang (Plan 2 Task 3).
const root = createRoot(document.getElementById('root')!);
loadContent().then(
  (content) => {
    applyTheme(content.theme, document.body);
    root.render(
      <StrictMode>
        <Prototype content={content} />
      </StrictMode>,
    );
  },
  () => root.render(<p role="alert">Konten tidak bisa dimuat.</p>),
);
