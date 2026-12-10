// Stub Plan 1: membuktikan alur konten inline → React. Halaman publik yang sebenarnya dibangun di Plan 2, CMS di Plan 4.
import { useEffect, useState } from 'react';
import { photoSrcSet, photoVariantUrl, type PortfolioContent } from '../shared';
import { ErrorBoundary } from './components/ErrorBoundary';
import { getSiteConfig, loadContent, type SiteConfig } from './lib/siteData';

type LoadState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; content: PortfolioContent; config: SiteConfig };

/** Satu pemuatan per halaman, juga saat StrictMode menjalankan effect dua kali di dev. */
let contentRequest: Promise<PortfolioContent> | null = null;
function loadContentOnce(): Promise<PortfolioContent> {
  contentRequest ??= loadContent();
  return contentRequest;
}

/** `/admin` dan `/admin/*`, sama dengan `isAdminPath` di Worker. */
function isAdminPath(pathname: string): boolean {
  return pathname === '/admin' || pathname.startsWith('/admin/');
}

function PublicStub({ content, config }: { content: PortfolioContent; config: SiteConfig }) {
  const { hero } = content;
  const photo = content.photos.find((p) => p.id === hero.photoId);
  return (
    <main id="main">
      <h1>
        {hero.nameLine1} {hero.nameLine2}
      </h1>
      {photo && (
        <img
          src={photoVariantUrl(photo, 'md', config.imageBaseUrl)}
          srcSet={photoSrcSet(photo, config.imageBaseUrl, ['md', 'lg'])}
          sizes="100vw"
          width={photo.w}
          height={photo.h}
          alt={photo.alt}
          fetchPriority="high"
          className="block h-auto w-full"
        />
      )}
    </main>
  );
}

function Page() {
  const [state, setState] = useState<LoadState>({ status: 'loading' });

  useEffect(() => {
    let active = true;
    loadContentOnce().then(
      (content) => {
        if (active) setState({ status: 'ready', content, config: getSiteConfig() });
      },
      () => {
        if (active) setState({ status: 'error' });
      },
    );
    return () => {
      active = false;
    };
  }, []);

  if (state.status === 'loading') {
    return <p role="status">Memuat…</p>;
  }
  if (state.status === 'error') {
    return (
      <main id="main">
        <p role="alert">Konten tidak bisa dimuat. Muat ulang halaman untuk mencoba lagi.</p>
      </main>
    );
  }
  if (isAdminPath(window.location.pathname)) {
    return (
      <main>
        <h1>CMS</h1>
        <p>Panel admin dibangun di Plan 4.</p>
      </main>
    );
  }
  return <PublicStub content={state.content} config={state.config} />;
}

export function App() {
  return (
    <ErrorBoundary>
      <Page />
    </ErrorBoundary>
  );
}
