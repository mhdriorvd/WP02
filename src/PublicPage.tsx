import { Footer } from './components/Footer';
import { Navbar } from './components/Navbar';
import { useSite } from './components/SiteContext';

/** Halaman publik: urutan tetap PRD §9 (Hero → Tentang → Karya → Galeri → Layanan → Kontak → footer). */
export function PublicPage() {
  const { content, text } = useSite();
  return (
    <>
      <a className="skip-link" href="#main">
        {text.skipLink}
      </a>
      <Navbar />
      <main id="main">
        <section id="home">
          <h1 className="type-display">
            {content.hero.nameLine1} {content.hero.nameLine2}
          </h1>
        </section>
      </main>
      <Footer />
    </>
  );
}
