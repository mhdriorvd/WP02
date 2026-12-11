import { Footer } from './components/Footer';
import { Navbar } from './components/Navbar';
import { Preloader } from './components/Preloader';
import { useSite } from './components/SiteContext';
import { About } from './sections/About';
import { Contact } from './sections/Contact';
import { Education } from './sections/Education';
import { Experience } from './sections/Experience';
import { Gallery } from './sections/Gallery';
import { Hero } from './sections/Hero';
import { Services } from './sections/Services';
import { Work } from './sections/Work';

/** Halaman publik, urutan keputusan owner (Plan 4): Hero → About → Education → Experience → Work → Gallery → Services → Contact. */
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
        {shown.has('education') && <Education />}
        {shown.has('experience') && <Experience />}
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
