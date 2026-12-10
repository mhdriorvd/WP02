import { Footer } from './components/Footer';
import { Navbar } from './components/Navbar';
import { Preloader } from './components/Preloader';
import { useSite } from './components/SiteContext';
import { About } from './sections/About';
import { Contact } from './sections/Contact';
import { Gallery } from './sections/Gallery';
import { Hero } from './sections/Hero';
import { Services } from './sections/Services';
import { Work } from './sections/Work';

/** Halaman publik: urutan tetap PRD §9 (Hero → Tentang → Karya → Galeri → Layanan → Kontak → footer). */
export function PublicPage() {
  const { text, visible } = useSite();
  const shown = new Set(visible);
  return (
    <>
      <a className="skip-link" href="#main">
        {text.skipLink}
      </a>
      <Navbar />
      <main id="main">
        <Hero />
        {shown.has('about') && <About />}
        {shown.has('work') && <Work />}
        {shown.has('gallery') && <Gallery />}
        {shown.has('services') && <Services />}
        {shown.has('contact') && <Contact />}
      </main>
      <Footer />
      <Preloader />
    </>
  );
}
