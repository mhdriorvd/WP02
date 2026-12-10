# WP02 Plan 2: Halaman Publik + Responsif, Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Plan ini dieksekusi **Native** (keputusan owner 2026-12-10): semua task dikerjakan langsung di satu sesi, lalu satu review untuk seluruh Plan 2 di Task 14. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Halaman publik `/` lengkap (Navbar, Hero, Tentang, Karya, Galeri, Layanan, Kontak, Footer) yang statis, responsif dari 360 px sampai desktop, membaca konten inline, dan lolos uji layout/aksesibilitas. Sebelum pembangunan penuh, owner menyetujui prototipe "uji rasa".

**Architecture:** React tanpa router. Konten diambil **sinkron** dari sisipan `#cms-content` sebelum render pertama; fetch hanya cadangan dengan batas waktu. Semua aturan konten (bagian tampil, CTA, token teks, baris galeri) ada di fungsi murni `src/lib/content.ts` yang diuji di Node. Komponen hanya merender. Gerak (GSAP, Lenis, pin, marquee, split text, preloader) **tidak** ada di Plan 2, kecuali di prototipe sekali buang (Task 3); semuanya masuk Plan 3 di atas markup Plan 2.

**Tech Stack:** React 19, Vite 8, TypeScript strict, Tailwind CSS v4, font self-host (Archivo variable + JetBrains Mono), Vitest (Node + jsdom), `@testing-library/react`, Playwright + `@axe-core/playwright`, sharp (skrip demo).

**Spec:** `docs/superpowers/specs/2026-12-09-wp02-fotografer-portfolio-design.md` (PRD §8, §9, §13) dan **`DESIGN.md`** (berlaku bila berbeda dengan PRD). Teks demo: `docs/superpowers/specs/2026-12-09-wp02-demo-copy.md`.

## Global Constraints

- Semua aturan `DESIGN.md` berlaku. Ringkasnya: token warna §2, aksen **hanya** di tombol utama (WhatsApp/"Hubungi") dan penanda progres; ring fokus `2px solid var(--text)` offset 2–3 px; sudut 0–2 px; tanpa shadow, blur, glow, gradasi (kecuali scrim hero), badge/pill, titik status, emoji, atau ikon dekoratif; panah hanya untuk arah nyata.
- Tipografi DESIGN §3: Archivo variable (display `wdth` ≈ 62–75, `wght` 800–900, kapital; body `wdth` 100, 400/500, 16–18 px, line-height 1,55–1,65), JetBrains Mono 400/500 hanya untuk label kecil 11–13 px. Total woff2 ≤ 120 KB; bila lewat, ganti ke Barlow Condensed + Barlow (+ JetBrains Mono).
- Breakpoint: mobile < 768, tablet 768–1023, desktop ≥ 1024 px. "Desktop penuh" = ≥ 1024 px dan `(hover: hover) and (pointer: fine)` (PRD §9).
- Lebar minimum 360 px tanpa overflow horizontal, kecuali carousel Karya dan strip Galeri (DESIGN §7). Target sentuh ≥ 44 px. Skip link adalah elemen fokus pertama.
- Gambar: selalu `width`/`height` dari `w`/`h`, `srcset` dari `photoSrcSet()`, `sizes` yang benar, latar `photo.color`, `object-position: focusX% focusY%`. Hero `fetchpriority="high"` tanpa lazy; semua foto lain `loading="lazy" decoding="async"` (PRD §5.1 aturan 3, §9.3).
- Navigasi dan CTA tidak pernah buntu: menu hanya berisi bagian yang tampil; CTA yang tujuannya tersembunyi ikut hilang, kecuali urutan cadangan kontak (DESIGN §5).
- Teks UI: Bahasa Indonesia, dan Inggris bila `meta.lang === 'en'` (PRD §14 Q8 default sementara). Tanpa em dash. CTA menyebut tindakan dan tujuan; tidak memakai "Selengkapnya", "Mulai sekarang", "Jelajahi" (DESIGN §8).
- CSP Worker tetap: `script-src 'self'` (tanpa skrip inline), `style-src 'self' 'unsafe-inline'` (atribut `style` boleh), `font-src 'self'`.
- Plan 2 **tidak** mengimpor `gsap` atau `lenis` di bundle publik (kecuali branch prototipe). JS publik awal ≤ 150 KB gzip (PRD §13.1).
- Tes dijalankan dari Bash. Flake Vitest "failed to find the current suite" diulang sampai 3 kali (lihat README).
- **Jangan pernah** membuka, membuat, atau menimpa `.dev.vars` maupun `dist/worker/.dev.vars`; karena itu `npm run build` tidak dijalankan oleh agen (build menyalin `.dev.vars`). Ukuran bundle diperiksa owner atau di Plan 5.
- Commit diakhiri `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Push ke `origin main` sudah diizinkan; deploy ke Cloudflare tidak.

## Review Focus

1. **Kata panjang tanpa spasi** (handle IG 30 karakter, email panjang, judul tanpa spasi) di 360 px: teks patah ke baris baru, halaman tidak bisa digeser ke samping. Tes: Task 13 (`maxContent` berisi token tanpa spasi).
2. **Foto gagal dimuat** (404, offline): kotak tetap berukuran sama, berwarna `photo.color`, alt tetap ada, tanpa ikon gambar rusak. Tes: Task 2 (jsdom) dan Task 13 (e2e, request gambar dibatalkan).
3. **Seri yang semua fotonya dipindah/dihapus**: tidak ada kartu kosong; bila tidak ada seri berfoto, bagian Karya dan menunya hilang; viewer tidak pernah terbuka dengan 0 foto. Tes: Task 4.
4. **Nomor WhatsApp dan email sama-sama kosong**: tidak ada tautan `https://wa.me/` atau `mailto:` kosong; CTA jatuh ke `#contact` atau hilang. Tes: Task 4.
5. **Konten inline tidak ada dan jaringan menggantung**: layar error muncul setelah 8 detik, bukan "Memuat…" selamanya. Tes: Task 4.

---

## File Structure

```
scripts/demo-photos.mjs      helper murni make-demo (nama sumber, ukuran varian, warna dominan)
scripts/copy-fonts.mjs       salin woff2 latin dari @fontsource ke public/fonts + tulis src/styles/fonts.css
scripts/make-grain.mjs       buat public/textures/grain.webp (noise deterministik)
public/fonts/*.woff2, public/textures/grain.webp
src/main.tsx                 baca konten inline sinkron, terapkan tema, render
src/App.tsx                  status (konten/memuat/error), rute /admin (placeholder Plan 4)
src/styles/tokens.css        token DESIGN §2, @theme Tailwind, fokus, grain, utilitas teks
src/styles/fonts.css         @font-face (hasil copy-fonts) + fallback metric
src/lib/siteData.ts          + readInlineContent(), timeout di loadContent()
src/lib/content.ts           aturan konten murni (bagian, nav, CTA, token, galeri, stat)
src/lib/uiText.ts            teks UI id/en
src/lib/theme.ts             applyTheme()
src/components/SiteContext.tsx   konten + config + teks UI untuk semua komponen
src/components/Icons.tsx     ikon SVG fungsional (stroke 1,5, square/miter)
src/components/ResponsiveImage.tsx
src/components/PhotoViewer.tsx   viewer seri + lightbox galeri
src/components/{Navbar,MobileMenu,Footer,SectionLabel}.tsx
src/sections/{Hero,About,Work,Gallery,Services,Contact}.tsx
src/hooks/useActiveSection.ts    scroll-spy
test/scripts/*.test.ts, test/src/*.test.ts(x), test/fixtures/content.ts, test/e2e/*.spec.ts
playwright.config.ts
```

`src/hooks/useSmoothScroll.ts` dan `useModalDialog.ts` (dari WP01, sudah ada) tetap. `useSmoothScroll` belum dipakai sampai Plan 3.

---

### Task 1: Foto demo dari `demo-source/`

**Files:**
- Create: `scripts/demo-photos.mjs`, `test/scripts/demo-photos.test.ts`
- Modify: `scripts/make-demo.mjs`, `.gitignore` (+ `demo-source/`), `vitest.config.ts` (include `test/scripts/**/*.test.ts`), `test/shared/seed.test.ts`

**Interfaces:**
- Produces (`scripts/demo-photos.mjs`, ESM tanpa sharp agar bisa diuji murni):
  - `sourceBaseName(photoId: string): string`: `ph-demo-hero01` → `hero`, `ph-demo-about01` → `about`, `ph-demo-w03` → `wedding-03`, huruf `p`/`s`/`c` → `portrait`/`street`/`commercial`. Id lain melempar error.
  - `findSourceFile(baseName: string, fileNames: string[]): string | null`: cocokkan `<baseName>.(jpg|jpeg|png|webp)` tanpa peduli huruf besar.
  - `variantSizes(width: number, height: number): Record<'sm'|'md'|'lg', [number, number]>`: sisi panjang 480/1200/2400, rasio dipertahankan (pembulatan `Math.round`), **tidak pernah upscale** (bila sumber lebih kecil, varian memakai ukuran sumber).
  - `toHex({ r, g, b }): string`: `#RRGGBB` huruf besar.
- Id foto, seri, dan flag marquee **tidak berubah** (tes `demo photo ids…` di seed.test tetap lolos).

- [ ] **Step 1: Tulis tes `test/scripts/demo-photos.test.ts`**: `sourceBaseName` untuk hero/about/w01/p06/s02/c05 dan error untuk `ph-demo-x01`; `findSourceFile('wedding-01', ['WEDDING-01.JPG','x.jpg'])` → `'WEDDING-01.JPG'`, `findSourceFile('hero', [])` → `null`; `variantSizes(6000, 4000)` → `{ lg: [2400,1600], md: [1200,800], sm: [480,320] }`; `variantSizes(3000, 3750).lg` → `[1920,2400]`; `variantSizes(1000, 800)` → lg `[1000,800]`, md `[1000,800]`, sm `[480,384]`; `toHex({r:14,g:14,b:14})` → `'#0E0E0E'`.
- [ ] **Step 2: Jalankan** `npm run test:unit -- demo-photos` → FAIL (modul belum ada).
- [ ] **Step 3: Implementasi** `scripts/demo-photos.mjs`, lalu ubah `make-demo.mjs`: per spec foto, bila `findSourceFile` menemukan file di `demo-source/`, render dari foto itu (`sharp(file).rotate().resize({ width, height, fit: 'inside' })`, metadata dibuang, `color` = `toHex((await sharp(file).stats()).dominant)`); bila tidak, placeholder seperti sekarang. Varian lg dari foto asli dikompres ulang dengan kualitas 80 → 72 → 64 sampai ≤ 900 KB. Di akhir, cetak daftar slot yang masih placeholder dan foto yang sisi panjangnya < 2400 px.
- [ ] **Step 4: Tambah tes di `seed.test.ts`**: `demo folder total ≤ 30 MB` (jumlah ukuran file `public/images/demo/*` ≤ `30 * 1024 * 1024`).
- [ ] **Step 5: Verifikasi tanpa `demo-source/`**: `npm run demo:build` lalu `git status --short public/` → kosong (output placeholder identik). `npm run test:unit` → PASS.
- [ ] **Step 6: Commit** `feat(demo): build demo photos from demo-source when present`.

Catatan owner: foto asli ditaruh di `demo-source/` dengan nama PRD §14.2 (`hero.jpg`, `about.jpg`, `wedding-01.jpg` … `commercial-06.jpg`), lalu `npm run demo:build` dan commit hasil di `public/`. Slot yang kosong tetap placeholder.

---

### Task 2: Fondasi tampilan dan infrastruktur tes

**Files:**
- Create: `scripts/copy-fonts.mjs`, `scripts/make-grain.mjs`, `src/styles/tokens.css`, `src/styles/fonts.css` (hasil skrip), `src/lib/uiText.ts`, `src/lib/theme.ts`, `src/components/Icons.tsx`, `src/components/ResponsiveImage.tsx`, `test/src/uiText.test.ts`, `test/src/theme.test.ts`, `test/src/ResponsiveImage.test.tsx`, `test/scripts/fonts.test.ts`, `playwright.config.ts`, `test/e2e/smoke.spec.ts`
- Modify: `package.json` (devDependencies + skrip `fonts:build`, `grain:build`, `test:e2e`), `src/index.css`, `vitest.config.ts` (include `*.test.tsx`), `tsconfig.test.json` (jsx + `test/e2e`, `playwright.config.ts`), `index.html` (preload font display)

**Interfaces:**
- Produces:
  - `UI_TEXT: Record<Lang, UiText>` dan `uiText(lang: Lang): UiText` di `src/lib/uiText.ts`. Kunci minimal: `skipLink`, `menu`, `close`, `contactButton`, `nav: Record<SectionId, string>`, `swipe`, `backToTop`, `prevPhoto`, `nextPhoto`, `photoCount(n: number): string`, `openSeries(title: string): string`, `toGallery`, `loading`, `loadError`, `adminPlaceholder`, `packageMessage(name: string, pkg: string): string`, `quickForm: { name, eventType, date, location, submit, intro }`, `downloadCv`, `admin`. (`SectionId` dari Task 4; definisikan tipe di `src/lib/content.ts` lebih dulu bila perlu.)
  - `applyTheme(theme: PortfolioContent['theme'], root: HTMLElement): void` di `src/lib/theme.ts`: set `--accent` ke `ACCENT_PRESETS[theme.accent].hex` dan `data-grain="on|off"`.
  - `<ResponsiveImage photo sizes variants? priority? className? fit?: 'cover'|'contain' />`: `<img>` dengan `width/height`, `srcSet`, `sizes`, `alt`, `style={{ backgroundColor: photo.color, objectPosition }}`, `loading`/`decoding`/`fetchPriority` sesuai `priority`. Saat `onError`, img mendapat `data-failed` dan `srcset/src` dikosongkan (kotak tetap, warna tetap, alt tetap). Base URL dari `SiteContext` (Task 4) lewat prop `imageBaseUrl` dulu, diganti context di Task 4.
  - Ikon: `IconMenu`, `IconClose`, `IconArrowLeft`, `IconArrowRight`, `IconWhatsApp`, `IconInstagram`, `IconMail` (SVG inline 24×24, `stroke-width 1.5`, `stroke-linecap square`, `stroke-linejoin miter`, `aria-hidden`). Bentuk WA/IG boleh diturunkan dari `C:\RIO\WEB\WP01\src\components\Icons.tsx` (baca saja).
- Token CSS di `tokens.css`: `--bg #0E0E0E`, `--bg-2 #151515`, `--surface #1C1C1C`, `--line #2A2A2A`, `--text #ECE8E1`, `--muted #9B968E`, `--accent` (default tungsten `#E8A33D`), `--on-accent #0E0E0E`, dipetakan ke `@theme` Tailwind (`bg-bg`, `text-muted`, dst.), font `--font-display`, `--font-body`, `--font-mono`, skala spasi 4 px DESIGN §5. Global: `:focus-visible { outline: 2px solid var(--text); outline-offset: 3px }`, teks `overflow-wrap: anywhere` untuk elemen teks konten, grain `body[data-grain="on"]::after` (fixed, `pointer-events:none`, opacity 0.06, `z-index: 40`, tile `/textures/grain.webp`).

- [ ] **Step 1: Pasang dev dependencies**: `npm i -D @fontsource-variable/archivo @fontsource/jetbrains-mono fontkit jsdom @testing-library/react @playwright/test @axe-core/playwright`, lalu `npx playwright install chromium`.
- [ ] **Step 2: Font**: `scripts/copy-fonts.mjs` menyalin file woff2 subset latin Archivo yang memuat sumbu `wdth` (cek nama persisnya di `node_modules/@fontsource-variable/archivo/files/`) dan JetBrains Mono latin 400 dan 500 ke `public/fonts/`, lalu menulis `src/styles/fonts.css`: `@font-face` dengan `font-display: swap`, `font-stretch` dan `font-weight` berupa rentang untuk Archivo, ditambah wajah fallback `"Archivo Fallback"` (`local("Arial")`) dengan `size-adjust`, `ascent-override`, `descent-override`, `line-gap-override: 0%`. Nilainya dihitung dengan fontkit dari metrik Archivo (`xAvgCharWidth`, `ascent`, `descent`, `unitsPerEm`) terhadap Arial (`unitsPerEm 2048`, `xAvgCharWidth 904`): `size-adjust = (avgA/upmA) / (904/2048)`, `ascent-override = (ascentA/upmA) / sizeAdjust`. `index.html` mendapat `<link rel="preload" href="/fonts/<file archivo>.woff2" as="font" type="font/woff2" crossorigin>`.
- [ ] **Step 3: Tes `test/scripts/fonts.test.ts`**: total ukuran `public/fonts/*.woff2` ≤ `120 * 1024`; `src/styles/fonts.css` memuat `size-adjust`. Bila gagal karena ukuran, pakai cadangan Barlow Condensed + Barlow dan catat di bagian "Hasil" plan ini.
- [ ] **Step 4: Grain**: `scripts/make-grain.mjs` membuat tile 192×192 noise abu-abu dengan PRNG berbiji (mulberry32, seed tetap) → `public/textures/grain.webp`. Tes di `fonts.test.ts` (ganti nama jadi `assets.test.ts`): file ada dan ≤ 15 KB.
- [ ] **Step 5: Tes unit (tulis dulu, lalu jalankan → FAIL)**:
  - `uiText.test.ts`: kunci `UI_TEXT.id` dan `UI_TEXT.en` sama persis (rekursif), semua string tidak kosong, tidak ada `—` di nilai mana pun, `uiText('id').photoCount(24)` → `'24 foto'`, `uiText('en').photoCount(1)` → `'1 photo'`.
  - `theme.test.ts` (`// @vitest-environment jsdom`): `applyTheme({ accent: 'steel', grain: false }, el)` → `el.style.getPropertyValue('--accent') === '#7FA7C9'` dan `el.dataset.grain === 'off'`.
  - `ResponsiveImage.test.tsx` (jsdom): render foto seed non-prioritas → `loading="lazy"`, `width`/`height` = `w`/`h`, `srcset` sama dengan `photoSrcSet(photo, '')`, `style.backgroundColor` dari `photo.color`, `object-position` `50% 50%`; dengan `priority` → tanpa `loading`, `fetchpriority="high"`; setelah `fireEvent.error(img)` → `data-failed` ada, atribut `alt` tetap, `srcset` kosong.
- [ ] **Step 6: Implementasi** sampai tes lolos. `src/index.css` mengimpor `tailwindcss`, `./styles/fonts.css`, `./styles/tokens.css`.
- [ ] **Step 7: Playwright**: `playwright.config.ts` dengan `testDir: 'test/e2e'`, proyek Chromium, `webServer: { command: 'npm run dev -- --port 5199 --strictPort', url: 'http://127.0.0.1:5199/', reuseExistingServer: false }`, `use.baseURL` yang sama. `smoke.spec.ts`: `GET /` → status 200 dan `#root` tidak kosong; tidak ada error di console. Skrip `test:e2e` = `playwright test`. `npm test` tidak berubah (e2e dijalankan terpisah).
- [ ] **Step 8: Jalankan** `npm run typecheck`, `npm test`, `npm run test:e2e` → PASS.
- [ ] **Step 9: Commit** `feat(ui): design tokens, self-hosted fonts, grain, icons, image component, test infra`.

**Diputuskan saat implementasi (2026-12-10):**
- Font: Archivo variable latin (wdth + wght) 88 KB + JetBrains Mono 400 21 KB = 109 KB. JetBrains Mono 500 tidak dipakai, karena dengan bobot itu total 130 KB melewati batas 120 KB; label mono memakai 400. Archivo tetap dipakai, tidak perlu cadangan Barlow.
- Fallback metric dihitung dari lebar kalimat contoh pada Archivo `wdth 100, wght 400` dibanding Arial (`size-adjust` 98,35%). `xAvgCharWidth` font variable menghasilkan 130% yang keliru.
- Grain: tile 128 px berisi piksel putih/hitam dengan alpha (13,4 KB), bukan abu-abu buram, supaya latar `#0E0E0E` tidak ikut terangkat ±7 level oleh opacity 6%.

---

### Task 3: Prototipe "uji rasa" dan GERBANG owner

Tujuan: owner merasakan Preloader, Hero efek A, Karya (pin horizontal + parallax cards), dan Galeri (marquee + efek B) dengan foto demo di laptop dan HP, **sebelum** sisa halaman dibangun (PRD §8.5 "Gerbang prototipe", DESIGN §10). Kode prototipe **sekali buang**: tidak di-merge ke `main`.

**Files (hanya di branch `proto/uji-rasa`):**
- Create: `src/prototype/Prototype.tsx`, `src/prototype/prototype.css`
- Modify: `src/main.tsx` (render `<Prototype content={…} />` dari konten inline)

**Isi minimum** (angka dari PRD §9 dan §8.5; boleh kasar, harus mulus):
- Preloader: counter `000 → 100` (font display, tabular) mengikuti `document.fonts.ready` + `img.decode()` foto hero, min 1,0 s maks 2,5 s (HP 2,0 s); layar terbelah atas/bawah `yPercent ±100`, `expo.inOut` ≈ 1 s; foto hero `scale 1.15 → 1`; nama hero SplitText per karakter (HP per baris), mask, stagger 0,03.
- Hero efek A (desktop penuh): pin, foto `scale 1 → 0.88` + sudut membulat sedikit + menggelap, huruf nama merenggang, bagian berikutnya naik menutupi. HP: tanpa pin, foto mengecil dan menggelap saja. Parallax foto `yPercent 0 → 12` (HP 8).
- Karya: desktop penuh ≥ 3 seri: pin + trek horizontal (`scrub: 1`, `invalidateOnRefresh`) dan parallax cards `xPercent -8 → 8` via `containerAnimation`, progres "02 / 04" berwarna aksen. HP: carousel scroll-snap `80vw`, parallax ringan `xPercent ±5` dari `scrollLeft` (listener pasif + rAF) dan `yPercent ±4` saat bagian melintas.
- Galeri: 3 baris (HP 2) berlawanan arah, satu transform per baris lewat `gsap.ticker`, berhenti di luar viewport (IntersectionObserver); efek B: `skewX` sampai ±6° (HP ±3°) dan laju mengikuti kecepatan scroll, lalu kembali normal.
- Lenis aktif di desktop (pakai `useSmoothScroll`), `ScrollTrigger.config({ ignoreMobileResize: true })`. `prefers-reduced-motion`: semua statis.

- [ ] **Step 1: Tanya owner** apakah foto asli sudah ada di `demo-source/`. Bila ya, jalankan `npm run demo:build` di `main` dan commit dulu. Bila belum, prototipe tetap jalan dengan placeholder, tetapi sampaikan bahwa penilaian rasa paling jujur dengan foto asli.
- [ ] **Step 2: Buat branch** `git switch -c proto/uji-rasa` dari `main` (setelah Task 2).
- [ ] **Step 3: Bangun prototipe** sesuai isi minimum. Verifikasi sendiri: `npm run dev`, buka `/` di desktop (1440) dan emulasi HP (390×844, sentuh), tidak ada error console, tidak ada overflow horizontal di luar trek/marquee.
- [ ] **Step 4: Commit dan push branch**: `git push -u origin proto/uji-rasa`.
- [ ] **Step 5: GERBANG. Berhenti dan minta owner mencoba.** Laptop: `npm run dev` → `http://127.0.0.1:5173/`. HP (Wi-Fi yang sama): `npm run dev -- --host 0.0.0.0`, buka alamat "Network" yang dicetak Vite (Windows mungkin meminta izin firewall). Tanyakan: "Apakah ini sudah terasa?" dan apa yang perlu diubah (kecepatan, amplitudo, durasi intro, kemulusan di HP).
- [ ] **Step 6: Catat hasil** di bagian "Hasil uji rasa" di bawah (tanggal, perangkat owner, keputusan, angka yang berubah). Bila angka berubah, perbarui PRD §9.12 dan/atau DESIGN.md §6 di `main` dan commit `docs: record prototype feedback`. Ulangi Step 3–5 bila owner meminta perubahan besar.
- [ ] **Step 7: Kembali ke `main`** (`git switch main`). Branch prototipe tidak di-merge; ia menjadi rujukan Plan 3. Task 4 dan seterusnya baru dimulai setelah owner menyatakan "sudah terasa".

---

### Task 4: Aturan konten, loader sinkron, dan App shell

**Files:**
- Create: `src/lib/content.ts`, `src/components/SiteContext.tsx`, `test/src/content.test.ts`, `test/src/App.test.tsx`, `test/fixtures/content.ts`
- Modify: `src/lib/siteData.ts`, `src/main.tsx`, `src/App.tsx`, `test/src/siteData.test.ts`, `src/components/ResponsiveImage.tsx` (pakai context)

**Interfaces:**
- Consumes: `PortfolioContent`, `Photo`, `Series`, `ServicePackage`, `Stat`, `instagramProfileUrl`, `validateContent` (`shared/`); `sanitizeEmail`, `sanitizeWhatsappDigits`, `sanitizeHttpUrl` (`src/utils/url.ts`); `uiText` (Task 2).
- Produces (`src/lib/content.ts`):
  - `type SectionId = 'about' | 'work' | 'gallery' | 'services' | 'contact'`
  - `findPhoto(content, id: string): Photo | undefined`
  - `seriesWithPhotos(content): Array<{ series: Series; photos: Photo[]; cover: Photo }>`: hanya seri dengan ≥ 1 foto, urutan `work.series`; foto per seri urut library; `cover` = `coverPhotoId` bila foto itu ada di seri, selain itu foto pertama.
  - `marqueePhotos(content): Photo[]`: `inMarquee`, urutan library, maksimal `LIMITS.marquee`.
  - `visibleSections(content): SectionId[]` urutan halaman: about bila `about.visible`; work bila `work.visible` dan `seriesWithPhotos` tidak kosong; gallery bila `gallery.visible` dan `marqueePhotos` tidak kosong; services bila `services.visible` dan ada paket; contact bila `contact.visible`.
  - `sectionNumber(content, id: SectionId | 'home'): string`: `"01 / 06"`, hero = 01, total = 1 + jumlah bagian tampil, dua digit.
  - `navItems(content): Array<{ id: SectionId; href: string }>`: urutan menu PRD §9.1 (work, gallery, about, services, contact), hanya yang tampil.
  - `firstName(fullName: string): string`; `fillTokens(text: string, values: { year: number; name: string }): string` (`{year}`, `{name}`; token lain dibiarkan).
  - `whatsappUrl(number: string, message: string): string`: `https://wa.me/<digit>?text=<encodeURIComponent>`; `''` bila nomor tidak lolos `sanitizeWhatsappDigits`; tanpa `?text=` bila pesan kosong.
  - `contactActions(content, message?: string): { whatsapp: string; email: string; instagram: string }`: URL siap pakai atau `''` (email jadi `mailto:`; instagram dari `instagramProfileUrl`). Pesan default = `fillTokens(contact.whatsappMessage, …)`.
  - `resolveCta(target: CtaTarget, content, message?: string): { href: string; external: boolean } | null`: `work` → `#work` bila tampil, selain itu `null`; `contact` → `#contact` bila tampil → WhatsApp → mailto → `null`; `whatsapp` → WhatsApp → mailto → `#contact` bila tampil → `null`.
  - `rowCount(rows: 2 | 3, photoCount: number, mobile: boolean): number`: 0 foto → 0; < 6 → 1; mobile → `min(rows, 2)`; selain itu `rows`.
  - `splitRows(photos: Photo[], count: number): Photo[][]` (round-robin).
  - `formatStat(stat: Stat, lang: Lang): string`: angka dengan `Intl.NumberFormat(lang === 'id' ? 'id-ID' : 'en-US')`; sufiks yang diawali huruf disambung dengan `\u00A0`, selain itu langsung (catatan Plan 1).
  - `formatCounter(index: number, total: number): string`: `"07 / 24"` (index 0-based → tampil 1-based, minimal dua digit).
- Produces (`src/lib/siteData.ts`): `readInlineContent(doc?: Document): PortfolioContent | null` (sinkron, lewat `migrateContent`); `loadContent(doc?, fetchFn?, timeoutMs = 8000)` memberi `signal: AbortSignal.timeout(timeoutMs)` ke tiap fetch.
- Produces: `SiteProvider` / `useSite(): { content; config: SiteConfig; text: UiText; visible: SectionId[] }`; `App({ initialContent?: PortfolioContent | null })`.
- Produces (`test/fixtures/content.ts`): `seedContent(): PortfolioContent` (dari `public/content.json`), `maxContent()`, `minContent()`. `maxContent`: setiap field teks diisi sampai batas validator dan memuat satu token tanpa spasi (contoh `"WWWWWWWWWWWWWWWW"` untuk `nameLine1`, handle IG 30 karakter), 8 seri (foto demo dibagi ke 8 seri), 4 stat, 4 paket × 8 fitur 60 karakter, WA + email + IG + TikTok + YouTube terisi, `quickForm: true`, `cv.visible: true`. `minContent`: about/work/gallery/services `visible: false`, kontak hanya email.

- [ ] **Step 1: Tulis tes `content.test.ts`** (Node), minimal:
  - `seriesWithPhotos`: seri tanpa foto dilewati; `coverPhotoId` dari seri lain diabaikan → foto pertama.
  - `visibleSections(seed)` → semua lima; seed dengan semua foto `seriesId: null` → tanpa `work`; `marqueePhotos` kosong → tanpa `gallery`; `minContent()` → `['contact']`.
  - `sectionNumber(seed, 'gallery')` → `'04 / 06'`; `navItems(minContent())` → hanya contact.
  - `fillTokens('© {year} {name} {x}', { year: 2027, name: 'Raka' })` → `'© 2027 Raka {x}'`.
  - `whatsappUrl('6281234567890', 'Halo Raka')` → `'https://wa.me/6281234567890?text=Halo%20Raka'`; `whatsappUrl('', 'x')` → `''`.
  - `resolveCta('whatsapp', noWaNoEmail)` → `{ href: '#contact', external: false }`; sama dengan kontak tersembunyi → `null`; `resolveCta('work', workHidden)` → `null`; `resolveCta('contact', contactHiddenWithEmail)` → `mailto:…`. Tidak ada hasil berawalan `https://wa.me/?` atau `mailto:` kosong.
  - `rowCount(3, 24, false)` → 3; `rowCount(3, 24, true)` → 2; `rowCount(3, 5, false)` → 1; `rowCount(2, 0, false)` → 0. `splitRows` 7 foto, 3 baris → panjang `[3, 2, 2]`, foto ke-4 di baris 1.
  - `formatStat({ value: 1200, suffix: '+' }, 'id')` → `'1.200+'`; `{ value: 8, suffix: 'th' }` → `'8\u00A0th'`; `en` → `'1,200+'`.
  - `formatCounter(6, 24)` → `'07 / 24'`.
  - `maxContent()` dan `minContent()` lolos `validateContent` (`ok: true`).
- [ ] **Step 2: Tambah tes `siteData.test.ts`**: `readInlineContent` → konten untuk JSON valid, `null` untuk elemen tidak ada atau rusak; `loadContent(docTanpaInline, fetchYangMenggantung, 20)` menolak dengan `'Konten tidak bisa dimuat.'` (fetch palsu menolak saat `init.signal` abort).
- [ ] **Step 3: Tulis tes `App.test.tsx`** (jsdom): dengan `initialContent` seed → heading nama hero tampil tanpa teks "Memuat…"; tanpa `initialContent` + fetch palsu sukses → "Memuat…" lalu nama hero; fetch gagal → `role="alert"` berisi `loadError`; `window.history.pushState({}, '', '/admin')` → teks `adminPlaceholder`, bukan halaman publik.
- [ ] **Step 4: Jalankan** → FAIL. **Step 5: Implementasi.** `main.tsx`: `const initial = readInlineContent()`; bila ada, `applyTheme(initial.theme, document.body)` sebelum `render`. `App` menerapkan tema juga untuk konten hasil fetch. Halaman publik di Task ini cukup kerangka `<a class="skip-link" href="#main">`, `<main id="main">` berisi placeholder bagian (diganti Task 5–12).
- [ ] **Step 6: Jalankan** `npm run typecheck && npm test` → PASS. **Step 7: Commit** `feat(app): content rules, synchronous inline content, app shell`.

---

### Task 5: Navbar, menu mobile, footer

**Files:**
- Create: `src/components/Navbar.tsx`, `src/components/MobileMenu.tsx`, `src/components/Footer.tsx`, `src/components/SectionLabel.tsx`, `src/hooks/useActiveSection.ts`, `test/src/Navbar.test.tsx`
- Modify: `src/App.tsx`

**Interfaces:**
- Consumes: `useSite`, `navItems`, `resolveCta`, `fillTokens`, `firstName`, `sectionNumber`, `useModalDialog`, ikon.
- Produces: `<SectionLabel id={SectionId | 'home'} label={string} />` (mono kecil: `"03 / 06  ·  KARYA"` dipisah sesuai DESIGN, tanpa aksen; dipakai semua bagian); `useActiveSection(ids: string[]): string | null` (IntersectionObserver, `rootMargin: '-45% 0px -50% 0px'`; `null` bila IO tidak ada).

Perilaku (PRD §9.1, DESIGN §4):
- Navbar `position: fixed`, kiri `meta.fullName` (tautan `#home`), kanan menu dari `navItems` (desktop ≥ 1024) dan tombol "Hubungi" (`--accent`, teks `--on-accent`, `href` dari `resolveCta('whatsapp')`; disembunyikan bila `null`). Transparan selama hero terlihat, lalu latar `--bg` 92% (`rgb(14 14 14 / 0.92)`) tanpa blur, dipicu IntersectionObserver pada hero (`data-solid`). Tautan aktif `aria-current="true"` dari `useActiveSection`, ditandai `--text` (bukan aksen). Sembunyi saat scroll turun adalah efek Plan 3.
- < 1024 px: tombol "Menu" (`aria-expanded`, `aria-controls`) membuka overlay layar penuh `role="dialog" aria-modal="true"` dengan tautan besar font display, tombol tutup, `useModalDialog` (fokus terkunci, Esc, fokus kembali ke tombol Menu). Klik tautan menutup overlay lalu pindah ke anchor.
- Footer (DESIGN §5): satu baris (bertumpuk di HP): `fillTokens(meta.footerText, { year: tahun sekarang, name: firstName(meta.fullName) })`, menu ringkas, "Kembali ke atas" (`#home`), tautan Admin bila `showFooterAdminLink`.

- [ ] **Step 1: Tes `Navbar.test.tsx`** (jsdom): seed → link menu berurutan Karya, Galeri, Tentang, Layanan, Kontak dengan `href` `#work`…`#contact`; `minContent` → hanya Kontak; tombol "Hubungi" punya `href` `https://wa.me/…` pada seed dan hilang bila WA, email kosong dan kontak tersembunyi; klik "Menu" → dialog terbuka dan `aria-expanded="true"`; `keyDown Escape` → dialog hilang, fokus di tombol Menu; footer pada seed memuat tahun sekarang dan tidak memuat `{year}`.
- [ ] **Step 2: FAIL → implementasi → PASS** (`npm test`). Cek di `npm run dev` pada 360 dan 1440 px.
- [ ] **Step 3: Commit** `feat(ui): navbar, mobile menu, footer`.

---

### Task 6: Hero

**Files:** Create `src/sections/Hero.tsx`, `src/lib/fitText.ts`, `test/src/fitText.test.ts`; Modify `src/App.tsx`.

**Interfaces:**
- Produces: `fitFontSize(widthAtRef: number, refSize: number, available: number, min: number, max: number): number` = `clamp(min, refSize * available / widthAtRef, max)` (dibulatkan ke 0,5 px); `useFitText(ref, lines: string[])`: mengukur baris terpanjang pada ukuran referensi 100 px di elemen ukur tersembunyi (`aria-hidden`), sekali setelah `document.fonts.ready` dan saat lebar kontainer berubah (ResizeObserver), lalu set `font-size` di elemen nama.
- Section `<section id="home">`, tinggi `100svh`, `<ResponsiveImage priority sizes="100vw" variants={['md','lg']} fit="cover">` dengan fokus dari konten; scrim gradasi di 45% bawah (transparan → `rgb(0 0 0 / 0.7)`); teks kiri bawah: eyebrow (mono biasa), nama `<h1>` 1–2 baris (display, kapital), tagline, CTA utama (gaya tombol aksen bila `target === 'whatsapp'`, selain itu tombol garis `--text`), CTA sekunder bila `visible` dan `resolveCta` tidak `null`, `cornerLabel` mono di pojok kanan bawah, label "SCROLL" mono statis, tombol "Unduh CV" bila `meta.cv.visible` dan URL lolos `sanitizeHttpUrl`.
- Batas nama: min 40 px, max 320 px; di desktop nama memenuhi ≥ 85% lebar kontainer (PRD §8.5 aturan 2).

- [ ] **Step 1: Tes `fitText.test.ts`**: `fitFontSize(800, 100, 400, 40, 320)` → 50; nilai di bawah min → 40; di atas max → 320.
- [ ] **Step 2: FAIL → implementasi → PASS.** Cek manual: nama `"MUHAMMAD RIZKY"` / `"RAMADHAN"` dan `"WWWWWWWWWWWWWWWW"` muat di 360 px; di 1440 px baris terpanjang ≥ 85% lebar.
- [ ] **Step 3: Commit** `feat(ui): hero section`.

---

### Task 7: Tentang

**Files:** Create `src/sections/About.tsx`; Modify `src/App.tsx`.

- Desktop: grid 12 kolom, potret 5/12 kiri (bingkai rasio 4:5 `overflow:hidden`, gambar `fit="cover"` dengan fokus, `sizes="(min-width: 1024px) 42vw, 100vw"`), teks 7/12: `SectionLabel`, judul `<h2>` display (≥ 8vw desktop lewat `clamp(3rem, 8vw, 9rem)`), paragraf body. Stat satu baris di bawah teks: angka `formatStat` display berwarna `--text` (bukan aksen), label mono; elemen angka punya `aria-label` = teks akhir (counter Plan 3 hanya mengganti teks tampil). HP: potret dulu, lalu teks, stat grid 2×2. Stat kosong → baris tidak dirender.
- Bingkai potret disiapkan untuk Plan 3 (curtain dan parallax dalam bingkai): gambar dibungkus satu `div` sehingga tinggi gambar bisa dibuat 115% nanti tanpa mengubah markup luar.

- [ ] **Step 1:** Implementasi. **Step 2:** Tambah kasus di `App.test.tsx`: seed → `#about` berisi 4 angka stat sesuai `formatStat`; stat kosong → tidak ada elemen daftar stat. **Step 3:** `npm test` PASS, cek 360/768/1440. **Step 4: Commit** `feat(ui): about section`.

---

### Task 8: Viewer foto (seri dan lightbox)

**Files:** Create `src/components/PhotoViewer.tsx`, `test/src/PhotoViewer.test.tsx`.

**Interfaces:**
- Produces: `interface ViewerItem { photo: Photo; caption: string; group: string }`; `<PhotoViewer open items={ViewerItem[]} startIndex title onClose />`. Tidak dirender bila `items.length === 0`.
- Overlay layar penuh `role="dialog" aria-modal="true" aria-label={title}`, latar `--bg`, `z-index` di atas grain dan navbar. Satu foto `fit="contain"`, varian md/lg, `sizes="100vw"`, keterangan (`caption`, lalu `group`), penghitung `formatCounter` mono, tombol Sebelumnya/Berikutnya (ikon panah, label `prevPhoto`/`nextPhoto`, ≥ 44 px) dan Tutup. Navigasi melingkar. `useModalDialog` untuk fokus, Esc, panah kiri/kanan, kunci scroll; fokus kembali ke pemicu. Swipe: pointer `pointerdown`/`pointerup` dengan `|dx| > 50` dan `|dx| > |dy|`. Foto tetangga di-preload dengan `new Image()` (`srcset` + `sizes`). Animasi masuk dan efek F adalah Plan 3.

- [ ] **Step 1: Tes `PhotoViewer.test.tsx`** (jsdom): 3 item, `startIndex 1` → penghitung `"02 / 03"`; `ArrowRight` → `"03 / 03"`, lagi → `"01 / 03"`; tombol Sebelumnya → `"03 / 03"`; `Escape` memanggil `onClose`; `items=[]` → tidak ada `role="dialog"`; swipe (pointerdown x=200, pointerup x=100) → maju satu.
- [ ] **Step 2: FAIL → implementasi → PASS. Step 3: Commit** `feat(ui): photo viewer for series and gallery`.

---

### Task 9: Karya

**Files:** Create `src/sections/Work.tsx`; Modify `src/App.tsx`, `test/src/App.test.tsx`.

- `seriesWithPhotos` → kartu `<button type="button">` (bukan `<a>`, karena membuka dialog) berisi cover (`sizes="(min-width: 1024px) 30vw, 80vw"`, sm/md), nomor frame mono `01…`, judul, `meta` mono, `photoCount`. Aksesibel: nama tombol = `openSeries(title)`. Garis tepi tipis `--line`, sudut 0. Rasio kartu dari cover (`aspect-ratio: w / h`), dibatasi 4:5–3:2.
- Tata letak hanya CSS (pin horizontal desktop adalah Plan 3):
  - `@media (max-width: 1023px), (hover: none)`: carousel horizontal `overflow-x: auto`, `scroll-snap-type: x mandatory`, kartu `80vw`, label mono "Geser" dengan panah kanan (arah nyata).
  - Desktop penuh dan `prefers-reduced-motion: reduce` di semua ukuran: grid 2 kolom (HP 1 kolom).
- Klik/Enter/Space kartu → `PhotoViewer` berisi foto seri (`caption` foto, `group` = judul seri), fokus kembali ke kartu.
- CTA kecil di ujung daftar "Lanjut ke galeri" (`toGallery`) ke `#gallery`, hanya bila galeri tampil.

- [ ] **Step 1: Tes (App.test.tsx)**: seed → 4 tombol kartu dengan nama `openSeries('Wedding')` dst.; klik kartu pertama → dialog dengan penghitung `"01 / 06"`; galeri tersembunyi → tidak ada tautan `#gallery` di `#work`.
- [ ] **Step 2: FAIL → implementasi → PASS**, cek carousel di 360 px (snap, tidak memotong teks) dan grid di 1440 px. **Step 3: Commit** `feat(ui): work section with series viewer`.

---

### Task 10: Galeri

**Files:** Create `src/sections/Gallery.tsx`, `src/hooks/useMediaQuery.ts`; Modify `src/App.tsx`, `src/lib/content.ts` (+ `gallerySizes`), `test/src/content.test.ts`.

**Interfaces:**
- Produces: `gallerySizes(photo: Photo): string` = `"(max-width: 767px) <round(170 * w/h)>px, <round(320 * w/h)>px"` (tinggi baris maksimum × rasio); `useMediaQuery(query: string): boolean`.
- Full-bleed, `rowCount(gallery.rows, n, mobile)` baris dari `splitRows(marqueePhotos)`, tinggi baris tetap (desktop `clamp(180px, 28vh, 320px)`, HP `clamp(120px, 20vh, 170px)`), lebar foto = tinggi × rasio (`aspect-ratio`), jarak 12–16 px. Setiap baris adalah strip `overflow-x: auto` dengan `scroll-snap-type: x proximity` (ini bentuk reduced-motion yang permanen; marquee otomatis dan tombol Pause adalah Plan 3). Setiap foto `<button>` → `PhotoViewer` berisi **semua** foto marquee (urutan library, `group` = judul seri), mulai dari foto yang diklik.

- [ ] **Step 1: Tes**: `gallerySizes` untuk foto 2400×1600 → `"(max-width: 767px) 255px, 480px"`; App: seed → 3 baris (desktop jsdom, `matchMedia` palsu), 24 tombol foto; klik foto ke-5 → penghitung `"05 / 24"`.
- [ ] **Step 2: FAIL → implementasi → PASS. Step 3: Commit** `feat(ui): gallery strips with lightbox`.

---

### Task 11: Layanan

**Files:** Create `src/sections/Services.tsx`; Modify `src/App.tsx`, `test/src/App.test.tsx`.

- Daftar harga editorial (DESIGN §5): `SectionLabel`, judul, intro; setiap paket satu baris lebar dipisah garis `--line`: nama (display) dan harga sejajar di atas (HP: harga turun di bawah nama), deskripsi, daftar fitur (`<ul>`), CTA teks bergaris bawah (bukan tombol aksen) ke `resolveCta('whatsapp', content, text.packageMessage(firstName, paket))`. Paket `highlighted` diberi label mono `highlightLabel` di samping nama, tanpa border atau warna aksen. Kolom teks sempit rata kiri (`max-width` ≈ 72ch). Catatan `services.note` mono di bawah.

- [ ] **Step 1: Tes**: seed → 3 paket, tidak ada label sorotan; paket dengan `highlighted: true, highlightLabel: 'Paling dipilih'` → label tampil; CTA paket pertama → `href` berisi `encodeURIComponent` nama paket.
- [ ] **Step 2: Implementasi → PASS. Step 3: Commit** `feat(ui): services price list`.

---

### Task 12: Kontak

**Files:** Create `src/sections/Contact.tsx`, `src/components/QuickForm.tsx`; Modify `src/App.tsx`, `src/lib/content.ts` (+ `quickFormMessage`), `test/src/content.test.ts`, `test/src/App.test.tsx`.

**Interfaces:**
- Produces: `quickFormMessage(fields: { name: string; eventType: string; date: string; location: string }, content, lang: Lang): string`: kalimat sapaan `fillTokens(contact.whatsappMessage, …)` lalu baris `Nama: …`, `Acara: …`, `Tanggal: …`, `Lokasi: …` (label sesuai `lang`), field kosong dilewati.
- Judul `<h2>` sangat besar (`clamp(3rem, 10vw, 11rem)`), intro, tombol utama besar "Chat WhatsApp" (aksen; hanya bila WA ada), Instagram dan Email sebagai teks besar bergaris bawah (bukan tombol aksen), TikTok/YouTube teks kecil bila terisi dan lolos `sanitizeHttpUrl`, `availability` dan `location` mono kecil, "Unduh CV" bila aktif. Tanpa saluran apa pun → hanya judul, intro, dan lokasi (tanpa tautan kosong).
- Quick form (PRD §14 Q9 default): hanya bila `contact.quickForm` dan WA ada. Label terlihat untuk setiap field, `type="date"` untuk tanggal, submit membuka `whatsappUrl(nomor, quickFormMessage(...))` di tab baru. Tanpa backend.

- [ ] **Step 1: Tes**: `quickFormMessage({ name: 'Dimas', eventType: 'Prewedding', date: '', location: 'Bandung' }, seed, 'id')` memuat `Nama: Dimas` dan `Lokasi: Bandung`, tidak memuat `Tanggal:`; App `minContent` → ada tautan `mailto:`, tidak ada tautan `wa.me`; `quickForm: false` → tidak ada `<form>`.
- [ ] **Step 2: Implementasi → PASS. Step 3: Commit** `feat(ui): contact section and quick form`.

---

### Task 13: Ketahanan, responsif, dan aksesibilitas (e2e)

**Files:** Create `test/e2e/helpers.ts`, `test/e2e/public.spec.ts`; Modify bagian mana pun yang gagal.

**Interfaces:**
- `withContent(page: Page, content: PortfolioContent): Promise<void>`: `page.route('**/', …)` mengambil HTML asli lewat `route.fetch()`, mengganti isi `<script type="application/json" id="cms-content">` dengan `JSON.stringify(content).replace(/</g, '\\u003c')`, lalu `route.fulfill`.

- [ ] **Step 1: Tulis `public.spec.ts`**:
  - Untuk `seedContent`, `maxContent`, `minContent` × lebar 360, 768, 1440: `document.documentElement.scrollWidth <= window.innerWidth`.
  - 360 px dengan `maxContent`: `h1` tidak meluber (`scrollWidth <= clientWidth` untuk tiap baris nama).
  - `minContent`: hanya `#home`, `#contact`, dan footer; menu tidak memuat Karya/Galeri/Tentang/Layanan.
  - Fokus pertama setelah Tab adalah skip link.
  - Keyboard: fokus kartu seri pertama, Enter → dialog `"01 / 06"`, ArrowRight → `"02 / 06"`, Escape → dialog hilang dan fokus kembali ke kartu.
  - 390 px: tombol Menu → dialog; Tab berulang tetap di dalam dialog; Escape → fokus di tombol Menu.
  - Galeri: klik foto → lightbox dengan penghitung `/ 24`.
  - Gambar rusak: `page.route('**/images/demo/ph-demo-about01-*', r => r.abort())` → elemen potret tetap punya tinggi > 0 dan `alt` tidak kosong.
  - axe (`@axe-core/playwright`) di 360 dan 1440 px, seed: 0 pelanggaran `serious`/`critical`.
  - `/admin` → teks placeholder admin, bukan `#home`.
- [ ] **Step 2: Jalankan** `npm run test:e2e` dan perbaiki penyebabnya di komponen (bukan melonggarkan tes). **Step 3:** `npm test` tetap PASS. **Step 4: Commit** `test(e2e): layout, keyboard and accessibility checks for the public page`.

---

### Task 14: Penutup Plan 2

- [ ] **Step 1: Uji manual dev** (dari catatan Plan 1): `/index.html` → 307 ke `/`; `curl -sI http://127.0.0.1:5173/` tanpa body; `/admin/xyz` memuat app dengan `X-Robots-Tag: noindex`; `/api/nope` → 404 JSON; `/images/uploads/x` → 404; HMR jalan setelah mengubah satu komponen. Login pulang-pergi hanya bila owner sudah memperbaiki `.dev.vars` (owner yang mengetik passcode).
- [ ] **Step 2: README**: struktur `src/` baru, `npm run test:e2e` (+ `npx playwright install chromium`), `demo-source/` dan `npm run demo:build`, `fonts:build`, `grain:build`.
- [ ] **Step 3: Catatan untuk Plan 3** di bagian bawah plan ini: titik pasang efek per komponen (ref atau `data-*` yang sudah ada), hasil uji rasa, dan hal yang sengaja ditunda (sembunyi navbar saat scroll, indikator SCROLL bergerak, marquee + Pause, pin Karya, split text, curtain, counter, odometer, magnetic, preloader, efek A–F, hash `#work/<slug>` opsional).
- [ ] **Step 4: Review satu kali** untuk seluruh Plan 2 (satu reviewer baru, membaca plan ini, DESIGN.md, dan diff `main` sejak awal Plan 2). Perbaiki temuan Critical/Important; temuan Minor dicatat atau diperbaiki sekaligus.
- [ ] **Step 5: Verifikasi akhir**: `npm run typecheck`, `npm test`, `npm run test:e2e` → PASS. **Step 6: Commit dan push** `origin main`.

---

## Hasil uji rasa

- **2026-12-10: owner menyatakan "sudah terasa".** Dicoba dari dev server (laptop `localhost`, HP lewat Wi-Fi) dengan foto placeholder, karena `demo-source/` belum berisi foto asli. Tidak ada angka di PRD §9.12 atau DESIGN.md §6 yang diubah.
- Prototipe ada di branch `proto/uji-rasa` (commit `ef6a750`), tidak di-merge. Nilai yang dipakai dan menjadi titik awal Plan 3:
  - Preloader: counter mengejar target dengan `shown += (target - shown) * 0.12` per frame, dibatasi waktu minimum 1,0 s dan maksimum 2,5 s (HP 2,0 s); kunjungan ulang (`sessionStorage`) langsung split-open 0,55 s.
  - Hero A (desktop penuh): pin `end: '+=100%'`, `pinSpacing: false`, bagian berikutnya `position: relative; z-index: 2` dengan latar solid. Foto `scale 0.88` + `borderRadius 14`, lapisan hitam `opacity 0.55`, media `yPercent 12, scale 1.05`, huruf `x = (jarak ke tengah nama) * 0.35`, blok teks `yPercent -25` dan hilang. HP: `scale 0.92`, gelap 0,5, `yPercent 8`.
  - Karya (desktop penuh): kartu setinggi `44svh`, judul bagian dikecilkan ke `clamp(2.75rem, 6vw, 6.5rem)` saat di-pin agar kartu dan judul kartu muat di 900 px; `scrub: 1`; gambar 120% lebar, `xPercent -8 → 8` lewat `containerAnimation`.
  - Galeri: kecepatan dasar 34 px/s (medium 52), HP × 0,7; kecepatan scroll diambil dari `ScrollTrigger.getVelocity()` dan diredam `× 0.92` per frame; `skewX = clamp(-v / 250, ±6°)` (HP ±3°) dihaluskan `× 0.12`; dorongan laju `1 + min(|v| / 350, 5)`; hover melambat ke 0 dalam ±0,4 s.
- Penilaian ulang dengan foto asli tetap dianjurkan saat foto owner masuk `demo-source/`.

## Catatan untuk Plan 3

Ditulis di akhir Plan 2 (2026-12-10). Nilai awal efek ada di "Hasil uji rasa" di atas (prototipe `proto/uji-rasa`).

**Titik pasang per komponen** (markup Plan 2 sudah menyiapkannya; Plan 3 menambah gerak tanpa mengubah struktur luar):

| Komponen | Titik pasang | Efek Plan 3 |
|---|---|---|
| `Navbar` | `<header data-solid>`; `useHeroPassed` (IO pada `#home`) | sembunyi saat scroll turun, muncul saat naik |
| `Hero` | `section#home`, `<img>` absolut, `h1` dengan satu `span.block` per baris, blok teks pembungkus, label "Scroll" (`aria-hidden`) | preloader, efek A (pin, foto mengecil + menggelap, tirai Tentang), split nama, indikator Scroll berhenti setelah scroll pertama. `useFitText` menulis `font-size` inline: split setelah ukuran terpasang dan ulangi saat resize |
| `About` | bingkai 4:5 `overflow:hidden` + pembungkus `[data-parallax]` (gambar bisa dibuat 115%); angka `[data-stat-value]` (`aria-hidden`, teks akhir di `sr-only`) | curtain reveal, parallax di dalam bingkai, counter |
| `SectionLabel` | `span` nomor bab | efek D (odometer) |
| `Work` | `ul.work-track`, `li` kartu (`relative`), tombol judul dengan `after:absolute inset-0` (area klik seluruh kartu), cover di `div` rasio | pin trek horizontal di desktop penuh, parallax kartu (juga HP), efek C (tilt + label "LIHAT"), efek F (Flip dari cover ke gambar viewer). Wajib: Tab ke kartu di luar layar menggulir trek (DESIGN §7) |
| `Gallery` | `ul[data-gallery-row]` per baris, `li` dengan `aspect-ratio` | marquee berlawanan arah + tombol Jeda terlihat, efek B (skew dan laju dari kecepatan scroll). Strip geser sekarang tetap menjadi bentuk reduced motion |
| `Services` | `li[data-package]` | split judul, baris masuk bergiliran |
| `Contact` | `h2` judul, tombol WhatsApp, tautan Instagram | efek E (outline → penuh), magnetic hanya di dua elemen itu |
| `PhotoViewer` | `[data-testid="viewer-stage"]`, gambar ber-`key` per foto | animasi masuk, efek F (target Flip) |
| `MobileMenu` | dialog selalu di DOM, `hidden` saat tertutup | animasi buka/tutup; navigasi memakai `location.hash`, ganti ke `scrollToTarget` bila Lenis aktif |

**Ditunda dengan sengaja ke Plan 3:** sembunyi navbar saat scroll, indikator SCROLL bergerak, marquee + Pause, pin Karya, split text, curtain, counter, odometer, magnetic, preloader, efek A–F, hash `#work/<slug>` (opsional). `gsap` dan `lenis` belum diimpor di bundle publik.

**Hal yang perlu diketahui:**

- Penyimpangan kecil dari DESIGN §4 yang disengaja: hero punya scrim tipis kedua di atas (`from-black/45`, 7rem) agar navbar transparan tetap terbaca di foto terang. Fungsinya sama dengan scrim bawah (keterbacaan), bukan hiasan.
- Lapisan z: grain 40, navbar 50, menu mobile 60, viewer 70. Viewer dan menu menutupi grain (DESIGN §4).
- Ring fokus global ada di `@layer base`, jadi komponen bisa memindahkannya ke pembungkus (kartu Karya) tanpa menghapusnya. Aturan tanpa layer di `tokens.css` mengalahkan utilitas Tailwind: hindari.
- `section[id]` punya `scroll-margin-top: 4rem` (tinggi navbar). Pin/Lenis perlu memperhitungkannya.
- Nama hero dibatasi tinggi 58% layar: di 1440×900 baris terpanjang ≈ 87% lebar, di 1366×768 ≈ 78% (tinggi menang agar teks di atasnya tidak terpotong).
- Kartu Karya di grid desktop dibatasi tinggi `68svh`. Saat trek di-pin, prototipe memakai kartu `44svh`.
- Ukuran bundle belum diukur karena agen tidak menjalankan `npm run build` (menyalin `.dev.vars`). Periksa ≤ 150 KB gzip JS awal saat build oleh owner atau di Plan 5, terutama setelah GSAP masuk.
- Sufiks stat ikut kapital karena gaya display (`9 TH`). Bila owner ingin huruf kecil, sufiks perlu `span` sendiri.

## Self-Review (sudah dijalankan saat menulis plan)

- **Cakupan spec untuk Plan 2:** §8.1–8.3 (Task 2), §8.5 gerbang prototipe (Task 3), §9.1 navbar/menu tanpa efek gerak (Task 5), §9.3 Hero statis + auto-fit (Task 6), §9.4 Tentang + stat statis (Task 7), §9.5 kartu, carousel, grid, viewer seri (Task 8–9), §9.6 strip galeri + lightbox (Task 10), §9.7 (Task 11), §9.8 + footer + quick form Q9 + CV Q17 (Task 5, 12), §9.11 grain statis (Task 2), §13.3–13.4 bagian yang bisa diuji di dev (Task 13), §14.2 foto awal (Task 1), catatan Plan 1 untuk loader dan App (Task 4). Ditunda ke Plan 3: §8.4, §8.5 efek A–F, §9.2, §9.9, §9.10, gerak di §9.3–9.8, §9.12. Lighthouse, ukuran bundle, dan uji perangkat nyata (§13.1–13.2) di Plan 5.
- **Penggantian token `{year}`/`{name}`** yang di catatan Plan 1 disebut Plan 3, dikerjakan di Plan 2 (Task 4) karena footer dan pesan WhatsApp statis sudah membutuhkannya.
- **Konsistensi nama:** `SectionId`, `seriesWithPhotos`, `marqueePhotos`, `resolveCta`, `formatCounter`, `PhotoViewer`/`ViewerItem`, `useSite`, `readInlineContent` dipakai sama di Task 4–13.
