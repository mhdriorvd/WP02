// Preamble React Refresh sebagai modul, harus diimpor paling awal: CSP Worker memblokir versi inline-nya di dev
// (lihat `externalReactPreamble` di vite.config.ts). Saat build, modul ini kosong.
import '@vitejs/plugin-react/preamble';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { App } from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
