import { Footer } from './components/Footer';
import { Navbar } from './components/Navbar';
import { useSite } from './components/SiteContext';
import { Hero } from './sections/Hero';

/** Halaman publik: urutan tetap PRD §9 (Hero → Tentang → Karya → Galeri → Layanan → Kontak → footer). */
export function PublicPage() {
  const { text } = useSite();
  return (
    <>
      <a className="skip-link" href="#main">
        {text.skipLink}
      </a>
      <Navbar />
      <main id="main">
        <Hero />
      </main>
      <Footer />
    </>
  );
}
