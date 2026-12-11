import { lazy, Suspense, useEffect, useState } from 'react';
import type { PortfolioContent } from '../shared';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PreviewBanner } from './components/PreviewBanner';
import { SiteProvider } from './components/SiteContext';
import { getSiteConfig, loadContent } from './lib/siteData';
import { applyLang, applyTheme } from './lib/theme';
import { uiText } from './lib/uiText';
import { refreshAfterAssets } from './motion/gsap';
import { initPinnedAnchors, initSmoothScroll } from './motion/smoothScroll';
import { PublicPage } from './PublicPage';

type LoadState = { status: 'loading' } | { status: 'error' } | { status: 'ready'; content: PortfolioContent };

/** `/admin` dan `/admin/*`, sama dengan `isAdminPath` di Worker. */
function isAdminPath(pathname: string): boolean {
  return pathname === '/admin' || pathname.startsWith('/admin/');
}

/** Satu pemuatan per halaman, juga saat StrictMode menjalankan effect dua kali di dev. */
let contentRequest: Promise<PortfolioContent> | null = null;
function loadContentOnce(): Promise<PortfolioContent> {
  contentRequest ??= loadContent();
  return contentRequest;
}

function Page({ initialContent, preview }: { initialContent: PortfolioContent | null; preview: boolean }) {
  const [state, setState] = useState<LoadState>(
    initialContent ? { status: 'ready', content: initialContent } : { status: 'loading' },
  );
  const [config] = useState(getSiteConfig);

  useEffect(() => {
    if (initialContent) return;
    let active = true;
    loadContentOnce().then(
      (content) => active && setState({ status: 'ready', content }),
      () => active && setState({ status: 'error' }),
    );
    return () => {
      active = false;
    };
  }, [initialContent]);

  useEffect(() => {
    if (state.status !== 'ready') return;
    applyTheme(state.content.theme, document.body);
    applyLang(state.content.meta.lang);
  }, [state]);

  // Scroll halus dan refresh posisi trigger hanya untuk halaman publik yang sudah berisi konten, bukan /admin.
  const ready = state.status === 'ready';
  useEffect(() => {
    if (!ready) return;
    const destroy = initSmoothScroll();
    const destroyAnchors = initPinnedAnchors();
    refreshAfterAssets();
    return () => {
      destroyAnchors();
      destroy();
    };
  }, [ready]);

  if (state.status !== 'ready') {
    const text = uiText('id');
    return (
      <main id="main" className="grid min-h-svh place-items-center p-6">
        {state.status === 'loading' ? (
          <p role="status" className="type-mono text-muted">
            {text.loading}
          </p>
        ) : (
          <p role="alert" className="max-w-md text-center">
            {text.loadError}
          </p>
        )}
      </main>
    );
  }

  return (
    <SiteProvider content={state.content} config={config}>
      <PublicPage />
      {preview && <PreviewBanner />}
    </SiteProvider>
  );
}

/** Kode admin dimuat terpisah, hanya di /admin. */
const AdminApp = lazy(() => import('./admin/AdminApp'));

function AdminLoading() {
  return (
    <main id="main" className="grid min-h-svh place-items-center p-6">
      <p role="status" className="type-mono text-muted">
        {uiText('id').loading}
      </p>
    </main>
  );
}

/**
 * `initialContent` berasal dari sisipan inline yang dibaca sinkron di `main.tsx`, jadi render pertama langsung
 * berisi halaman. Tanpa sisipan, konten diambil lewat fetch cadangan (dengan batas waktu) dan layar memuat tampil.
 */
export function App({
  initialContent = null,
  preview = false,
}: {
  initialContent?: PortfolioContent | null;
  /** `initialContent` adalah draft pratinjau CMS (`/?preview=1`), bukan konten tersimpan. */
  preview?: boolean;
}) {
  return (
    <ErrorBoundary>
      {isAdminPath(window.location.pathname) ? (
        <Suspense fallback={<AdminLoading />}>
          <AdminApp />
        </Suspense>
      ) : (
        <Page initialContent={initialContent} preview={preview} />
      )}
    </ErrorBoundary>
  );
}

/** Untuk tes: lupakan pemuatan yang tersimpan. */
export function resetContentRequestForTests(): void {
  contentRequest = null;
}
