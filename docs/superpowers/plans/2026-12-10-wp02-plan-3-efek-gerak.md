# WP02 Plan 3: Efek Gerak, Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Plan ini dieksekusi **Native** (keputusan owner 2026-12-10): semua task dikerjakan langsung di satu sesi, berhenti di tiga **GERBANG cek rasa** untuk owner, lalu satu review untuk seluruh Plan 3 di Task 12. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Semua gerak PRD §9 dan DESIGN §6 (preloader, efek A–F, split text, curtain, parallax, pin Karya, marquee Galeri, counter, magnetic, navbar sembunyi) terpasang di atas markup Plan 2, dengan fallback mobile ringan dan reduced motion statis, tanpa merusak aksesibilitas dan layout yang sudah lolos di Plan 2.

**Architecture:** Gerak dipisah ke `src/motion/`: fungsi murni (mode, intro, marquee, trek Karya, magnetic) yang diuji di Node, satu modul registrasi GSAP, satu Lenis singleton dengan kunci scroll ber-refcount, dan hook `useMotion` yang membungkus satu `gsap.matchMedia()` per komponen. Komponen Plan 2 hanya mendapat ref dan satu panggilan `useMotion`. Keadaan awal animasi dipasang GSAP di `useLayoutEffect`, tidak pernah oleh CSS, jadi bila JS gerak gagal halaman tetap tampil statis seperti Plan 2.

**Tech Stack:** GSAP 3.15 (ScrollTrigger, SplitText, Flip; sudah terpasang), Lenis 1.3 (sudah terpasang), React 19, Vitest (Node + jsdom), Playwright.

**Spec:** `docs/superpowers/specs/2026-12-09-wp02-fotografer-portfolio-design.md` §8.4, §8.5, §9.1–§9.12, §13.1–§13.3, dan **`DESIGN.md` §6** (berlaku bila berbeda). Nilai yang sudah disetujui owner: bagian "Hasil uji rasa" dan "Catatan untuk Plan 3" di `docs/superpowers/plans/2026-12-10-wp02-plan-2-halaman-publik.md`. Kode prototipe untuk rujukan (bukan untuk disalin utuh): `git show proto/uji-rasa:src/prototype/Prototype.tsx`.

## Global Constraints

- PRD §8.4: animasi berulang atau scrub **hanya** `transform`/`opacity`; reveal sekali (`once: true`); easing `power4.out` / `expo.inOut`, durasi 0,6–1,2 s, tanpa bounce/elastic kecuali pantulan magnetic; satu `gsap.matchMedia()` per komponen; semua ScrollTrigger di-revert saat unmount.
- Tiga mode (PRD §9 "desktop penuh"): `full` = `(min-width: 1024px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)`; `light` = `(prefers-reduced-motion: no-preference)` selain `full`; `reduced` = `(prefers-reduced-motion: reduce)`. Mode `light` memakai amplitudo sekitar setengah `full` (DESIGN §6 aturan 5).
- DESIGN §6: satu gerak utama per bagian; tidak ada gerak tanpa henti tanpa pemicu (Scroll berhenti setelah scroll pertama; marquee punya tombol Jeda yang terlihat); magnetic hanya tombol WhatsApp dan tautan Instagram; split text hanya nama hero dan judul ≤ 8 kata; grain tetap statis.
- Konten tidak pernah disembunyikan oleh CSS awal. Keadaan awal (`yPercent: 100`, `opacity: 0`, tirai tertutup) dipasang GSAP di `useLayoutEffect` di dalam konteks matchMedia. Tanpa `window.matchMedia` (jsdom) mode = `reduced` dan tidak ada efek yang dipasang.
- SplitText: `aria: 'auto'`, `mask: 'lines'`, `autoSplit: true` dengan animasi dibuat di `onSplit`, `revert()` setelah selesai (§9.9). Pengecualian: karakter nama hero di mode `full` tetap ter-split karena efek A memakainya.
- Lenis hanya untuk wheel (sentuh tetap native), berhenti selama preloader, menu mobile, viewer, dan lightbox. `ScrollTrigger.config({ ignoreMobileResize: true })`; `ScrollTrigger.refresh()` setelah `document.fonts.ready` dan `decode()` foto hero.
- Semua perilaku Plan 2 tetap: skip link fokus pertama, navigasi tidak buntu, 0 overflow horizontal di 360/768/1440 untuk konten seed/max/min, 0 pelanggaran axe serious/critical, viewer dan menu dengan fokus terkunci. Tes Plan 2 tetap lulus (helper e2e menunggu intro selesai).
- JS publik awal ≤ 150 KB gzip (PRD §13.1), diukur dengan `node scripts/measure-bundle.mjs` (Task 1), bukan `npm run build`. Tidak ada dependensi baru.
- CSP tetap: tanpa skrip inline; atribut `style` yang ditulis GSAP diizinkan (`style-src 'unsafe-inline'`).
- Teks UI baru masuk `src/lib/uiText.ts` (id dan en), tanpa em dash.
- Tes dijalankan dari Bash; flake Vitest ("failed to find the current suite") diulang sampai 4 kali. **Jangan** buka atau buat `.dev.vars`/`dist/worker/.dev.vars`, jangan `npm run build`, jangan deploy. Commit diakhiri `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; push `origin main` diizinkan.
- **Gerbang owner:** setelah Task 3, Task 8, dan Task 9 eksekusi berhenti. Owner mencoba di `npm run dev` (laptop dan HP lewat Wi-Fi: `npm run dev -- --host`) dan menjawab "lanjut" atau memberi koreksi. Koreksi dikerjakan sebelum task berikutnya, dan nilai yang berubah dicatat di bagian "Hasil cek rasa".

## Review Focus

1. **Jendela diubah ukurannya saat berada di trek Karya yang di-pin** (DevTools dibuka, laptop diputar): pin dihitung ulang (`invalidateOnRefresh`), kartu terakhir tetap bisa dicapai, tidak ada ruang kosong atau lompatan. Tes: Task 6 (e2e resize 1440 → 1100 di tengah trek).
2. **Jumlah konten ekstrem**: 1–2 seri (tanpa pin, grid), 8 seri (trek panjang), < 6 foto marquee (1 baris tetap penuh lewat salinan). Tidak ada error konsol dan overflow tetap 0. Tes: Task 6 dan Task 9 (unit `shouldPinWork`, `copiesNeeded`; e2e konten min/max).
3. **Membuka lalu menutup viewer atau menu saat berada di tengah trek yang di-pin**: posisi scroll sama persis setelah ditutup, dan Lenis berjalan lagi. Tes: Task 8 (e2e `scrollY` sebelum = sesudah).
4. **Navigasi anchor (menu, CTA hero, "Kembali ke atas") setelah pin menambah spacer**: setiap tujuan mendarat dengan judulnya terlihat di bawah navbar. Tes: Task 6 (e2e klik Kontak dan Layanan dari atas).
5. **Reduced motion, atau JS gerak melempar error**: semua judul, foto, dan angka stat tampil dalam keadaan akhir (opacity 1, tanpa transform tersisa). Tes: Task 11 (e2e `reducedMotion: 'reduce'` memeriksa semua `h2`, `img`, `[data-stat-value]`).

---

## File Structure

```
src/motion/modes.ts          MotionMode, MOTION_QUERIES, motionModeFrom(), currentMotionMode()
src/motion/gsap.ts           registrasi ScrollTrigger + SplitText + Flip, config, ekspor ulang
src/motion/smoothScroll.ts   Lenis singleton: initSmoothScroll, pauseScroll (refcount), scrollToElement
src/motion/useMotion.ts      useMotion(scope, setup, deps): satu gsap.matchMedia per komponen
src/motion/reveal.ts         revealHeading(), curtainReveal(), waitForImage()
src/motion/intro.ts          aturan preloader murni (jenis intro, target progres, langkah counter)
src/motion/marquee.ts        aturan marquee murni (kecepatan, salinan, wrap, dorongan, skew)
src/motion/work.ts           aturan trek Karya murni (perlu pin?, posisi scroll untuk kartu, tilt)
src/motion/magnetic.ts       magneticOffset() murni
src/motion/counter.ts        statFrame() murni (angka stat per frame)
src/components/Preloader.tsx preloader (§9.2)
src/components/{Navbar,MobileMenu,SectionLabel,PhotoViewer}.tsx   + gerak
src/sections/{Hero,About,Work,Gallery,Services,Contact}.tsx        + gerak
scripts/measure-bundle.mjs   perkiraan JS awal gzip lewat esbuild (tanpa .dev.vars)
test/src/motion/*.test.ts, test/e2e/motion.spec.ts
```

`src/hooks/useSmoothScroll.ts` dihapus (diganti `src/motion/smoothScroll.ts`).

---

### Task 1: Fondasi gerak

**Files:** Create `src/motion/{modes,gsap,smoothScroll,useMotion}.ts`, `scripts/measure-bundle.mjs`, `test/src/motion/modes.test.ts`, `test/src/motion/smoothScroll.test.ts`; Modify `src/hooks/useModalDialog.ts`, `src/components/Navbar.tsx` (navigasi menu), `src/App.tsx` (init Lenis + refresh), `README.md` (perintah ukur bundle); Delete `src/hooks/useSmoothScroll.ts`.

**Interfaces:**
- Produces:
  - `type MotionMode = 'full' | 'light' | 'reduced'`; `MOTION_QUERIES: Record<MotionMode, string>` (nilai di Global Constraints); `motionModeFrom(f: { wide: boolean; finePointer: boolean; reduced: boolean }): MotionMode`; `currentMotionMode(win?: Window): MotionMode` (`'reduced'` bila `matchMedia` tidak ada).
  - `src/motion/gsap.ts` mengekspor `gsap, ScrollTrigger, SplitText, Flip` yang sudah diregistrasi. Komponen tidak mengimpor `gsap` langsung.
  - `initSmoothScroll(): () => void` (membuat Lenis bila mode bukan `reduced`, menyambung ke `ScrollTrigger.update` dan `gsap.ticker`); `pauseScroll(): () => void` (refcount; > 0 → `lenis.stop()`; fungsi kembalian melepas sekali saja); `scrollToElement(el: HTMLElement): void` (Lenis bila aktif, selain itu `scrollIntoView`; offset −64 px untuk navbar); `scrollToY(y: number, immediate?: boolean): void` (Lenis bila aktif, selain itu `window.scrollTo`); `isScrollPaused(): boolean`.
  - `useMotion(scope: RefObject<HTMLElement | null>, setup: (mode: MotionMode) => void | (() => void), deps: unknown[]): void`: `useLayoutEffect`, satu `gsap.matchMedia()` dengan tiga kondisi `MOTION_QUERIES`, `gsap.context` ber-scope `scope`, revert saat unmount atau deps berubah; tidak melakukan apa pun tanpa `matchMedia`.
- `useModalDialog` memanggil `pauseScroll()` saat terbuka dan melepasnya saat tertutup. Navigasi menu mobile (Plan 2: `location.hash`) memakai `scrollToElement` lalu `history.pushState` (atau `replaceState` bila hash sama).

- [ ] **Step 1: Tes** `modes.test.ts`: `motionModeFrom({ wide: true, finePointer: true, reduced: false })` → `'full'`; `wide: true, finePointer: false` → `'light'`; `wide: false` → `'light'`; `reduced: true` apa pun → `'reduced'`; `currentMotionMode({} as Window)` → `'reduced'`. `smoothScroll.test.ts` (jsdom, Lenis di-mock dengan `vi.mock('lenis')`): dua `pauseScroll()` lalu satu pelepasan → `isScrollPaused()` tetap `true`; pelepasan kedua → `false`; memanggil pelepas yang sama dua kali tidak membuat hitungan negatif.
- [ ] **Step 2: FAIL → implementasi → PASS** (`npm run test:unit`). Tes Plan 2 (`Navbar.test.tsx`, `PhotoViewer.test.tsx`) tetap lulus.
- [ ] **Step 3: `scripts/measure-bundle.mjs`**: bundle `src/main.tsx` dengan esbuild (`bundle`, `minify`, `format: 'esm'`, loader CSS/woff2/webp `empty`, `@vitejs/plugin-react/preamble` external, `define` `process.env.NODE_ENV="production"`) ke `os.tmpdir()`, cetak ukuran gzip, keluar 1 bila > 150 KB. Jalankan sebelum dan sesudah GSAP masuk ke bundle publik; catat keduanya di pesan commit.
- [ ] **Step 4:** `npm run typecheck`, `npm run test:unit`, `npm run test:e2e` PASS. **Commit** `feat(motion): motion modes, gsap setup, smooth scroll with scroll lock`.

---

### Task 2: Preloader dan intro hero

**Files:** Create `src/motion/intro.ts`, `src/components/Preloader.tsx`, `test/src/motion/intro.test.ts`, `test/src/Preloader.test.tsx`; Modify `src/App.tsx`, `src/sections/Hero.tsx`, `src/components/Navbar.tsx`, `src/lib/uiText.ts` (+ `introLabel(name)`), `test/e2e/helpers.ts`.

**Interfaces:**
- Produces:
  - `INTRO_SEEN_KEY = 'wp02-intro-seen'` (`sessionStorage`).
  - `introKind(o: { enabled: boolean; seen: boolean; mode: MotionMode }): 'full' | 'short' | 'none'`: `reduced` atau `!enabled` → `'none'`; `seen` → `'short'`; selain itu `'full'`.
  - `introLimits(mode: MotionMode): { minMs: number; maxMs: number }` = `{ 1000, 2500 }` untuk `full`, `{ 1000, 2000 }` untuk `light`.
  - `introTarget(o: { content: boolean; fonts: boolean; hero: boolean; elapsedMs: number; limits }): number`: bobot `content` 34, `fonts` 33, `hero` 33; ditahan ≤ 99 sebelum `minMs`; `elapsedMs ≥ maxMs` → 100.
  - `stepCounter(shown: number, target: number): number` = `shown + (target - shown) * 0.12`, langsung `target` bila selisih < 0,5.
  - `document.documentElement.dataset.intro`: `'running'` selama intro, `'done'` setelahnya (juga langsung `'done'` untuk `'none'`). E2e dan efek lain menunggu nilai ini.
- Perilaku (PRD §9.2, nilai prototipe):
  - Hanya di `Page` publik, bukan `/admin`.
  - Hero dirender di bawah preloader sejak awal.
  - Overlay `fixed inset-0 z-[80]`, `aria-hidden="true"`, ditambah satu `role="status"` tersembunyi berisi `text.loading`.
  - Counter `000` display tabular di kiri bawah, label mono `introLabel(fullName)` di kiri atas (scramble sekali ≤ 0,6 s), garis progres aksen di bawah (`scaleX`).
  - Keluar:
    - di 100 jeda 150 ms, angka naik keluar (mask);
    - panel atas/bawah `yPercent ∓100`, 1,0 s `expo.inOut`;
    - bersamaan, foto hero `scale 1.15 → 1` 1,4 s;
    - lalu nama hero split (mode `full`: `chars`, mask lines, stagger 0,04, 0,9 s `power4.out`; `light` atau nama > 16 karakter: `lines`, stagger 0,08);
    - lalu eyebrow, tagline, CTA, dan navbar fade-up (`y: 24`, stagger 0,08).
  - `pauseScroll()` selama intro. Preloader dihapus dari DOM setelah selesai.
  - `'short'`: tanpa counter, hanya panel terbelah 0,55 s.
  - `'none'` dengan `intro.enabled === false` dan mode bukan `reduced`: hanya reveal nama saat load.
  - Mode `reduced`: tanpa preloader, semuanya langsung dalam keadaan akhir.
  - Karakter nama hero di mode `full` tidak di-`revert` (dipakai efek A, Task 3).

- [ ] **Step 1: Tes** `intro.test.ts`:
  - `introKind`: `{ enabled: true, seen: false, mode: 'full' }` → `'full'`; `seen: true` → `'short'`; `mode: 'reduced'` → `'none'`; `enabled: false` → `'none'`.
  - `introTarget`: semua sinyal siap di 400 ms → 99; semua siap di 1000 ms → 100; tanpa sinyal di 2500 ms (`full`) → 100; hanya `content` di 1200 ms → 34.
  - `stepCounter`: `stepCounter(0, 100)` → 12; `stepCounter(99.7, 100)` → 100.

  `Preloader.test.tsx` (jsdom, `matchMedia` palsu mode `full`, `sessionStorage` kosong): dirender dengan `aria-hidden="true"` dan satu `role="status"`. Tanpa `matchMedia` (mode `reduced`): tidak dirender dan `dataset.intro === 'done'`. `/admin`: tidak dirender.
- [ ] **Step 2: FAIL → implementasi → PASS.** Ubah `test/e2e/helpers.ts`: `open()` dan tes Plan 2 menunggu `html[data-intro="done"]` (timeout 6 s). `npm run test:e2e` PASS.
- [ ] **Step 3: Cek manual** di `npm run dev`: Performance panel, elemen LCP adalah foto hero dan tidak tertunda oleh intro (PRD §9.2 aturan 2). Bila tertunda, turunkan `maxMs` dan catat. `node scripts/measure-bundle.mjs` ≤ 150 KB.
- [ ] **Step 4: Commit** `feat(motion): preloader and hero intro`.

---

### Task 3: Hero saat scroll (efek A), indikator Scroll, navbar, menu mobile

**Files:** Modify `src/sections/Hero.tsx`, `src/components/Navbar.tsx`, `src/components/MobileMenu.tsx`, `src/styles/tokens.css`.

Nilai (hasil uji rasa, sudah disetujui):
- **Efek A, `full`:**
  - Hero di-pin `end: '+=100%'`, `pinSpacing: false`, scrub. Bagian pertama setelah hero (`#home + section`, biasanya `#about`; berlaku juga bila Tentang disembunyikan) `position: relative; z-index: 2` berlatar solid, naik menutup hero.
  - Bingkai foto `scale 0.88` + `borderRadius 14`. Satu-satunya pengecualian sudut di DESIGN §4.
  - Lapisan hitam `opacity 0 → 0.55`; media `yPercent 0 → 12, scale 1 → 1.05`.
  - Karakter nama `x = (jarak ke tengah nama) * 0.35`; blok teks `yPercent -25` dan `opacity → 0`.
- **Efek A, `light`:** tanpa pin, foto `scale 0.92`, gelap 0,5, media `yPercent 8`.
- Hero membutuhkan pembungkus bingkai (`div`) di sekitar `ResponsiveImage` dan lapisan gelap `aria-hidden`. Scrim Plan 2 tetap.
- **Indikator Scroll:** garis 24 px di samping label "Scroll" bergerak pelan (CSS `@keyframes` `transform`, 1,6 s, berulang) sampai scroll pertama, lalu memudar 0,4 s dan berhenti. `reduced`: statis.
- **Navbar:**
  - Turun lebih dari 8 px setelah hero terlewati → `yPercent -100` (0,35 s `power4.out`); naik → muncul.
  - Selalu muncul bila fokus ada di dalamnya (`focusin`), saat menu terbuka, dan di atas hero.
  - `reduced`: tanpa transisi.
- **Menu mobile:** saat dibuka, tautan muncul bergiliran (`yPercent 100 → 0`, mask, stagger 0,06, 0,6 s). `reduced`: tanpa animasi.

- [ ] **Step 1: Tes** (`Navbar.test.tsx`, jsdom): `focusin` pada tautan navbar membuat header tidak tersembunyi (`data-hidden="false"`). Navbar mengekspos `data-hidden` agar e2e bisa memeriksanya.
- [ ] **Step 2: Implementasi.** E2e baru di `test/e2e/motion.spec.ts`:
  - 1440 px: setelah scroll 400 px lalu 300 px lagi, `header[data-hidden="true"]`; scroll naik 100 px → `"false"`.
  - 1440 px: di tengah pin hero, bingkai foto punya `transform` bukan `none`, dan `#about` menutup sebagian hero (`getBoundingClientRect().top < innerHeight`).
  - 1440 px dengan `about.visible = false` (`withContent`): bagian berikutnya tetap menutup hero, tanpa celah kosong.
  - Overflow 0 tetap di 360/768/1440.
- [ ] **Step 3:** `npm run test:unit`, `npm run test:e2e` PASS. **Commit** `feat(motion): hero curtain effect, scroll cue, navbar hide and menu stagger`.
- [ ] **Step 4: GERBANG cek rasa 1 (owner): preloader + hero + navbar.** Berhenti dan minta owner mencoba di laptop dan HP. Kerjakan koreksinya, catat di "Hasil cek rasa", lalu lanjut.

---

### Task 4: Reveal bersama: judul, tirai, nomor bab (efek D), baris Layanan

**Files:** Create `src/motion/reveal.ts`; Modify `src/components/SectionLabel.tsx`, `src/sections/{About,Work,Gallery,Services,Contact}.tsx` (ref judul), `test/src/SectionLabel.test.tsx` (baru).

**Interfaces:**
- Produces:
  - `revealHeading(el: HTMLElement, mode: MotionMode): void`: §9.9, `type: 'lines'`, mask lines, `yPercent 100 → 0`, stagger 0,08, 0,9 s `power4.out`, trigger `top 85%`, sekali, `revert()` di `onComplete`. Dilewati bila judul > 8 kata (`el.textContent` dipisah spasi).
  - `curtainReveal(frame: HTMLElement, img: HTMLImageElement | null, mode: MotionMode, axis?: 'y' | 'x'): void`: §9.10. Panel penutup `--bg` (elemen `div[data-curtain]` `aria-hidden` dibuat oleh fungsi ini, dihapus setelah selesai) `scaleY 1 → 0` (origin atas; `axis 'x'`: `scaleX`, origin kanan), 1,1 s `power4.inOut` (`light` × 0,8), gambar `scale 1.2 → 1`, trigger `top 80%`, sekali. Menunggu `waitForImage(img, 600)`.
  - `waitForImage(img: HTMLImageElement | null, timeoutMs: number): Promise<void>`: selesai saat `img.complete`, `decode()` beres, error, atau timeout.
- **Efek D (`SectionLabel`):**
  - Setiap digit nomor bab saat ini dirender sebagai kolom `0–9` (`aria-hidden`) di dalam bingkai satu digit. Teks utuh `"03 / 06"` ada di `sr-only`.
  - Saat label `top 85%`, kolom bergulir ke digit tujuan (`yPercent`), 0,9 s `power4.out`, stagger 0,08, sekali. Total bab (`/ 06`) statis.
  - `reduced`: digit langsung di posisi akhir.
- **Layanan:** baris paket `opacity 0, y 24 → 0`, stagger 0,1, trigger `top 85%`. Garis pemisah tumbuh dari kiri: elemen garis `aria-hidden` per baris `scaleX 0 → 1` origin kiri, menggantikan `border-b` hanya saat mode bukan `reduced`.
- Semua judul `h2` bagian memanggil `revealHeading`. Judul Kontak dikecualikan karena memakai efek E (Task 10).

- [ ] **Step 1: Tes** `SectionLabel.test.tsx` (jsdom): teks yang dibacakan (`sr-only`) `"03 / 06"` untuk `#work` pada seed; kolom digit `aria-hidden`; `textContent` tanpa elemen `aria-hidden` sama dengan teks Plan 2 (`"03 / 06"` + label).
- [ ] **Step 2: FAIL → implementasi → PASS.** E2e (`motion.spec.ts`, 1440): setelah judul Tentang di-scroll ke tengah dan tunggu 1,5 s, `h2` tidak berisi elemen hasil split lagi (sudah `revert`) dan `opacity` 1.
- [ ] **Step 3: Commit** `feat(motion): heading split, curtain reveal, odometer section numbers, service rows`.

---

### Task 5: Tentang: tirai potret, parallax dalam bingkai, counter stat

**Files:** Create `src/motion/counter.ts`, `test/src/motion/counter.test.ts`; Modify `src/sections/About.tsx`.

**Interfaces:**
- Produces: `statFrame(stat: Pick<Stat, 'value' | 'suffix'>, progress: number, lang: Lang): string` = `formatStat({ value: Math.round(stat.value * progress), suffix }, lang)`. Nilai `progress` dijepit 0–1.
- **Tirai:** `curtainReveal` pada bingkai 4:5.
- **Parallax:** pembungkus `[data-parallax]` setinggi 115% (`top: -7.5%`), `yPercent -7 → 7` scrub selama `#about` melintas (`full`), `±4` (`light`).
- **Counter:** `[data-stat-value]` dari `statFrame(…, 0)` ke nilai akhir, saat `ul` 70% terlihat (`top 70%`), sekali, 1,6 s `power2.out` (`light` 1,2 s). Teks `sr-only` Plan 2 tetap berisi nilai akhir.

- [ ] **Step 1: Tes** `counter.test.ts`: `statFrame({ value: 250, suffix: '+' }, 0, 'id')` → `'0+'`; progress 0,5 → `'125+'`; progress 1 → `'250+'`; `{ value: 1250, suffix: '+' }` progress 1 `'id'` → `'1.250+'`; progress 1,4 → sama dengan progress 1.
- [ ] **Step 2: FAIL → implementasi → PASS.** E2e (1440): setelah `#about ul` di-scroll ke tengah dan tunggu 2 s, setiap `[data-stat-value]` sama dengan `formatStat` nilainya.
- [ ] **Step 3: Commit** `feat(motion): about portrait curtain, frame parallax, stat counter`.

---

### Task 6: Karya desktop: trek horizontal yang di-pin

**Files:** Create `src/motion/work.ts`, `test/src/motion/work.test.ts`; Modify `src/sections/Work.tsx`, `src/sections/work.css`.

**Interfaces:**
- Produces:
  - `shouldPinWork(seriesCount: number, trackWidth: number, viewportWidth: number): boolean` = `seriesCount >= 3 && trackWidth >= 1.5 * viewportWidth`.
  - `scrollYForCard(o: { cardLeft: number; cardWidth: number; trackWidth: number; viewportWidth: number; start: number; end: number }): number`: posisi scroll halaman yang menaruh kartu di tengah viewport, dijepit ke `[start, end]`. Rumus: `progress = clamp((cardLeft + cardWidth / 2 - viewportWidth / 2) / (trackWidth - viewportWidth), 0, 1)`, hasil `start + progress * (end - start)`.
- Mode `full` dan `shouldPinWork`:
  - `#work` mendapat `data-pinned="true"`, dan CSS mengubah `.work-track` menjadi baris flex tanpa overflow.
  - Kartu setinggi `44svh` (lebar dari rasio cover); judul bagian `clamp(2.75rem, 6vw, 6.5rem)`.
  - Pin `#work`, trek `x: -(trackWidth - innerWidth)`, `scrub: 1`, `end: () => '+=' + (trackWidth - innerWidth)`, `invalidateOnRefresh: true`.
  - **Parallax cards:** gambar 120% lebar (`left: -10%`), `xPercent -8 → 8` lewat `containerAnimation` per kartu.
  - **Progres:** garis aksen `scaleX` mengikuti trek dan teks mono `formatCounter(kartu aktif, jumlah)`, keduanya `aria-hidden`.
  - **Keyboard:** `focusin` pada tombol kartu → `scrollToY(scrollYForCard(…), true)` (Task 1), agar kartu yang terfokus selalu berada di viewport.
  - CTA "Lanjut ke galeri" berada di ujung trek.
- Selain itu (`light`, `reduced`, atau `shouldPinWork` false): tata letak Plan 2 (carousel/grid) tanpa pin.

- [ ] **Step 1: Tes** `work.test.ts`:
  - `shouldPinWork(4, 2400, 1440)` → `true`; `(2, 3000, 1440)` → `false`; `(4, 2000, 1440)` → `false`.
  - `scrollYForCard({ cardLeft: 0, cardWidth: 400, trackWidth: 3000, viewportWidth: 1440, start: 1000, end: 2560 })` → 1000.
  - Kartu di ujung (`cardLeft: 2600`) → 2560.
  - Kartu di tengah (`cardLeft: 1300`) → `1000 + ((1500 - 720) / 1560) * 1560` = 1780.
- [ ] **Step 2: FAIL → implementasi → PASS.** E2e (`motion.spec.ts`, 1440×900, seed):
  - `#work[data-pinned="true"]`; scroll ke tengah pin → `transform` trek berubah.
  - Tab sampai tombol kartu ke-4 terfokus → kartu itu di dalam viewport (`boundingBox` 0 ≤ x, x + w ≤ 1440).
  - Resize ke 1100×900 di tengah trek, lalu scroll ke akhir pin → tombol kartu terakhir terlihat (Review Focus 1).
  - Dari atas, klik menu Kontak dan Layanan → `#contact`/`#services` `top` di antara 0 dan 200 (Review Focus 4).
  - `maxContent` (8 seri) dan `minContent` → tanpa error konsol, overflow 0 (Review Focus 2).
- [ ] **Step 3: Commit** `feat(motion): pinned horizontal work track with card parallax`.

---

### Task 7: Karya di sentuh dan efek C

**Files:** Modify `src/sections/Work.tsx`, `src/sections/work.css`, `src/motion/work.ts` (+ `tiltFor`), `test/src/motion/work.test.ts`, `src/lib/uiText.ts` (+ `view: 'Lihat'` / `'View'`).

**Interfaces:**
- Produces: `tiltFor(px: number, py: number, max: number): { rotateX: number; rotateY: number }`, dengan `px`/`py` posisi pointer relatif −0,5…0,5. `rotateY = px * 2 * max`, `rotateX = -py * 2 * max`. Nilai `max` = 5°.
- **Carousel (`light`):**
  - Gambar 110% di dalam bingkai.
  - `xPercent -5 → 5` dari posisi kartu relatif ke viewport carousel (satu listener `scroll` pasif + rAF, hanya `transform`).
  - Ditambah `yPercent -4 → 4` scrub saat `#work` melintas.
  - Aktif hanya saat `#work` terlihat (IntersectionObserver).
  - Kartu `curtainReveal(…, 'x')` saat masuk.
- **Efek C (`full`):** pointer di atas kartu → tilt `tiltFor` lewat `gsap.quickTo` (`perspective: 900px` di `li`), gambar `scale 1.03`, dan label kursor mono `text.view` (`aria-hidden`, `pointer-events: none`) mengikuti pointer di dalam kartu lewat `quickTo` 0,3 s. Keluar → kembali 0,6 s `power4.out`. Judul tidak berubah warna.
- `reduced`: grid Plan 2, tanpa parallax dan tilt.

- [ ] **Step 1: Tes** `tiltFor(0.5, 0, 5)` → `{ rotateX: 0, rotateY: 5 }`; `tiltFor(0, 0.5, 5)` → `{ rotateX: -5, rotateY: 0 }`; `tiltFor(0, 0, 5)` → nol.
- [ ] **Step 2: FAIL → implementasi → PASS.** E2e (390×844, `hasTouch: true`): carousel tetap `scroll-snap`, overflow halaman 0, geser carousel 300 px → `transform` gambar kartu pertama berubah.
- [ ] **Step 3: Commit** `feat(motion): touch carousel parallax and card tilt with view label`.

---

### Task 8: Efek F dan transisi viewer/lightbox

**Files:** Modify `src/components/PhotoViewer.tsx`, `src/sections/Work.tsx`, `src/sections/Gallery.tsx`.

**Interfaces:**
- Consumes: `Flip` dari `src/motion/gsap.ts`.
- `PhotoViewer` mendapat prop opsional `flipFrom?: HTMLElement | null` (gambar cover pemicu).
  - Saat terbuka dengan `flipFrom` dan mode bukan `reduced`: `Flip.fit(viewerImg, flipFrom, { … })` lalu animasikan ke posisi akhir. Durasi 0,7 s `expo.inOut` (`full`) atau 0,5 s (`light`). Kontrol viewer fade-in setelahnya 0,3 s.
  - Saat ditutup dan foto yang tampil masih foto cover: kebalikannya ke kartu, lalu `onClose`. Selain itu fade-out 0,3 s.
  - Tanpa `flipFrom` (lightbox Galeri): fade-in/out 0,3 s.
  - `reduced`: langsung.
- Fokus tetap ke tombol Tutup saat terbuka dan kembali ke pemicu setelah animasi tutup selesai.
- `pauseScroll` (Task 1) aktif selama viewer terbuka.

- [ ] **Step 1: Tes** `PhotoViewer.test.tsx` tetap lulus (jsdom → `reduced`, langsung). Tambah: `onClose` dipanggil tepat sekali setelah Escape (tidak dua kali karena animasi).
- [ ] **Step 2: Implementasi.** E2e (1440):
  - Klik kartu Wedding → dialog terlihat dalam ≤ 1 s, penghitung `"01 / 06"`.
  - Escape → dialog hilang dalam ≤ 1 s dan fokus di tombol kartu.
  - Di tengah trek yang di-pin: catat `scrollY`, buka dan tutup viewer, `scrollY` sama (±1). Sama untuk menu mobile di 390 px (Review Focus 3).
- [ ] **Step 3: Commit** `feat(motion): card-to-viewer flip and viewer fades`.
- [ ] **Step 4: GERBANG cek rasa 2 (owner): Tentang + Karya + viewer.** Berhenti, minta owner mencoba, kerjakan koreksi, catat, lanjut.

---

### Task 9: Galeri: marquee, Jeda, efek B

**Files:** Create `src/motion/marquee.ts`, `test/src/motion/marquee.test.ts`; Modify `src/sections/Gallery.tsx`, `src/lib/uiText.ts` (+ `pauseGallery: 'Jeda galeri'`, `playGallery: 'Putar galeri'`, en `'Pause gallery'`, `'Play gallery'`).

**Interfaces:**
- Produces:
  - `MARQUEE_SPEED = { slow: 34, medium: 52 }` (px/s); `MOBILE_SPEED_FACTOR = 0.7`.
  - `copiesNeeded(setWidth: number, viewportWidth: number): number` = `Math.max(2, Math.ceil((2 * viewportWidth) / setWidth))`; 0 bila `setWidth <= 0`.
  - `wrapOffset(x: number, setWidth: number): number`: dibungkus ke `(-setWidth, 0]`.
  - `velocityBoost(v: number): number` = `1 + Math.min(Math.abs(v) / 350, 5)`.
  - `skewFor(v: number, maxDeg: number): number` = `clamp(-v / 250, -maxDeg, maxDeg)`.
- **Mode bukan `reduced`:**
  - Setiap baris berubah dari strip scroll menjadi trek `overflow: hidden` berisi set asli + `copiesNeeded - 1` salinan.
  - Salinan memakai atribut `inert`, `aria-hidden="true"`, dan tombol dengan `tabIndex={-1}`; hanya set asli yang bisa difokus dan dibacakan.
  - Arah baris kiri, kanan, kiri.
  - Satu transform per baris lewat `gsap.ticker`, berhenti saat `#gallery` di luar viewport (IntersectionObserver).
- **Efek B (`full` ±6°, `light` ±3°):**
  - Kecepatan scroll dari `ScrollTrigger` `getVelocity()`, diredam × 0,92 per frame.
  - Skew dihaluskan × 0,12 per frame; laju × `velocityBoost`.
- **Hover dan fokus:** hover baris (`full`) melambat ke 0 dalam ±0,4 s; fokus di dalam baris → baris berhenti.
- **Tombol Jeda:**
  - Tombol `btn-line` di header Galeri dengan `aria-pressed` dan label `pauseGallery`/`playGallery` (ikon play/pause baru di `Icons.tsx`).
  - Jeda menghentikan semua baris dan efek B.
  - Tersembunyi di `reduced`, yang tetap memakai strip scroll Plan 2.
- **Mobile:** maks 2 baris (sudah), kecepatan × 0,7, tidak bisa di-drag.

- [ ] **Step 1: Tes** `marquee.test.ts`:
  - `copiesNeeded(3000, 1440)` → 2; `(1000, 1440)` → 3; `(0, 1440)` → 0.
  - `wrapOffset(-3100, 3000)` → -100; `wrapOffset(50, 3000)` → -2950.
  - `velocityBoost(0)` → 1; `velocityBoost(3500)` → 6.
  - `skewFor(-2000, 6)` → 6; `skewFor(500, 6)` → -2.
- [ ] **Step 2: FAIL → implementasi → PASS.** E2e (1440):
  - `#gallery` terlihat: `transform` baris pertama berubah dalam 1 s.
  - Klik Jeda → `aria-pressed="true"` dan `transform` tetap selama 1 s.
  - Tab melewati Galeri hanya mengenai 24 tombol foto (salinan tidak bisa difokus).
  - `minContent` dengan 5 foto marquee → 1 baris, tanpa error.
  - `reducedMotion: 'reduce'` → tidak ada tombol Jeda dan baris `overflow-x: auto`.
- [ ] **Step 3: Commit** `feat(motion): gallery marquee with pause and scroll-velocity skew`.
- [ ] **Step 4: GERBANG cek rasa 3 (owner): Galeri.** Berhenti, minta owner mencoba, kerjakan koreksi, catat, lanjut.

---

### Task 10: Kontak: efek E dan magnetic

**Files:** Create `src/motion/magnetic.ts`, `test/src/motion/magnetic.test.ts`; Modify `src/sections/Contact.tsx`, `src/styles/tokens.css`.

**Interfaces:**
- Produces: `magneticOffset(dx: number, dy: number, width: number, height: number): { x: number; y: number }`. `dx`/`dy` adalah jarak pointer ke pusat elemen. Bila `Math.hypot(dx, dy) <= 1.4 * Math.max(width, height)` hasilnya `{ x: dx * 0.3, y: dy * 0.3 }`, masing-masing dijepit ±20 px; di luar radius itu `{ x: 0, y: 0 }`.
- **Efek E:**
  - Judul Kontak punya dua lapisan: salinan outline `aria-hidden` di belakang (`color: transparent; -webkit-text-stroke: 1px var(--text)`) dan `h2` asli di depan.
  - Baris `h2` asli (SplitText `lines`) `opacity 0 → 1` scrub bergiliran saat judul melintas `top 85%` → `top 35%`.
  - Hanya `opacity`, sesuai §8.4. Berlaku di `full` dan `light`; `reduced` langsung penuh.
- **Magnetic (`full` saja):** tombol WhatsApp dan tautan Instagram bergeser `magneticOffset` lewat `gsap.quickTo` 0,4 s; label di dalamnya bergeser tambahan 10%; keluar → `elastic.out(1, 0.4)` 0,6 s. Fokus keyboard tidak menggerakkan elemen.

- [ ] **Step 1: Tes** `magneticOffset(10, 0, 200, 60)` → `{ x: 3, y: 0 }`; `(100, 0, 200, 60)` → `{ x: 20, y: 0 }` (dijepit); `(400, 0, 200, 60)` → `{ x: 0, y: 0 }`.
- [ ] **Step 2: FAIL → implementasi → PASS.** E2e (1440): setelah scroll judul Kontak ke 35% layar, baris-baris `h2` ber-`opacity` 1; axe di `#contact` tetap 0 serious/critical (salinan outline `aria-hidden`).
- [ ] **Step 3: Commit** `feat(motion): contact heading fill and magnetic links`.

---

### Task 11: Reduced motion, ketahanan, dan performa

**Files:** Create `test/src/motion/useMotion.test.tsx`; Modify `test/e2e/motion.spec.ts`, `test/e2e/public.spec.ts`; Modify komponen mana pun yang gagal.

- [ ] **Step 1: E2e reduced motion** (`test.use({ reducedMotion: 'reduce' })`, 360 dan 1440):
  - tidak ada preloader dan `data-intro="done"` ≤ 300 ms setelah load;
  - `#work` tanpa `data-pinned`;
  - Galeri tanpa tombol Jeda;
  - setiap `h2`, `#main img`, dan `[data-stat-value]` ber-`opacity` 1, tanpa `transform` selain `none`, dan angka stat bernilai akhir (Review Focus 5).
- [ ] **Step 2: Gerak gagal tetap aman.** Tes jsdom: `useMotion` yang `setup`-nya melempar error tidak membuat komponen gagal dirender (error ditangkap dan dicatat sekali dengan `console.error`) dan tidak menyisakan gaya inline.
- [ ] **Step 3: Seluruh suite** `npm run test:e2e` PASS, termasuk tes Plan 2 (overflow seed/max/min × 360/768/1440, keyboard, axe 360 dan 1440 setelah intro selesai).
- [ ] **Step 4: Performa (ukur dan catat, bukan tes CI):**
  - Skrip scratchpad Playwright + CDP `Emulation.setCPUThrottlingRate { rate: 4 }` di 1440×900. Scroll otomatis melewati pin Karya lalu Galeri selama 6 s sambil mengumpulkan durasi frame `requestAnimationFrame`. Target rata-rata ≥ 50 fps di keduanya (PRD §13.2).
  - Bila di bawah target: kurangi kerja per frame (misalnya `will-change` hanya selama pin, matikan komponen vertikal parallax carousel lebih dulu sesuai PRD §9.5), lalu ukur ulang.
  - `node scripts/measure-bundle.mjs` ≤ 150 KB gzip.
  - Catat hasilnya di "Hasil cek rasa".
- [ ] **Step 5: Commit** `test(e2e): reduced motion, motion resilience and performance checks`.

---

### Task 12: Penutup Plan 3

- [ ] **Step 1: Uji manual** di `npm run dev` (laptop dan HP lewat `--host`):
  - kunjungan pertama dan ulang (intro `'short'`);
  - `intro.enabled: false` lewat konten (route/patch);
  - mode reduced lewat pengaturan OS;
  - keyboard penuh dari atas sampai footer.
- [ ] **Step 2: README**: bagian "Gerak" (folder `src/motion/`, tiga mode, Lenis, cara menonaktifkan intro, `measure-bundle.mjs`); hapus rujukan `useSmoothScroll`.
- [ ] **Step 3: Catatan untuk Plan 4** di bawah plan ini: hal yang CMS harus jaga, yaitu:
  - toggle `intro.enabled`;
  - pratinjau admin tidak memuat GSAP publik;
  - konten berubah tidak memerlukan refresh manual ScrollTrigger.

  Juga hal yang sengaja tidak dibuat: hash `#work/<slug>`, scramble pada label selain preloader, label kursor di Galeri.
- [ ] **Step 4: Review satu kali** untuk seluruh Plan 3: satu reviewer baru membaca plan ini, DESIGN.md §6, PRD §8.4–§9.12, dan diff `main` sejak awal Plan 3. Perbaiki temuan Critical dan Important; temuan Minor diperbaiki sekaligus bila murah.
- [ ] **Step 5: Verifikasi akhir**: `npm run typecheck`, `npm test`, `npm run test:e2e`, dan `node scripts/measure-bundle.mjs` PASS.
- [ ] **Step 6: Commit dan push** `origin main`.

---

## Hasil cek rasa

- **Gerbang 1 (Task 3: preloader, hero, navbar):** "lanjut", tanpa koreksi.
- **Gerbang 2 (Task 8: Tentang, Karya, viewer):** dua koreksi, lalu "lanjut".
  - Panah sebelumnya/berikutnya viewer dipindah dari kanan bawah ke kiri-kanan, sejajar tengah foto. Koreksi kedua ("terlalu di ujung"): panah menempel di sisi foto, 8 px di luar tepinya bila ada ruang (laptop), atau 0,5 rem di dalam tepinya dengan latar `--bg` 70% bila foto memenuhi lebar (HP).
  - Klik di mana saja pada viewer menutupnya, kecuali di tombol dan di akhir geseran (> 10 px). Kursor `zoom-out`.
- **Gerbang 3 (Task 9: Galeri):** "lanjut", tanpa koreksi. Tombol Jeda tetap berlabel "Jeda galeri" dengan `aria-pressed` (owner diberi tahu, tidak keberatan).
- **Performa (Task 11):** server dev, Chromium, 1440×900, CPU 4× lebih lambat lewat CDP, wheel 60 px per 40 ms selama 6 s. Variasi antar-run di mesin ini besar, jadi angka di bawah adalah run yang tenang.
  - Sebelum perbaikan: Karya median sekitar 44 fps; Galeri 50–56 fps. Galeri berjalan dan Galeri dijeda memakai waktu main-thread yang sama (sekitar 4,2 s per 6 s), jadi marquee bukan biayanya.
  - Profil Karya: Navbar membaca posisi hero di dalam rAF setelah GSAP menulis transform (layout paksa 248 ms per 6 s), dan penghitung trek ditulis ulang setiap frame.
  - Perbaikan: posisi hero dibaca di event `scroll`, penghitung hanya ditulis saat berganti, foto cover diberi `will-change: transform` selama pin.
  - Sesudah: Karya 49,4 / 51,1 / 51,1 fps (0–1 frame > 50 ms), Galeri 50–58,7 fps. JS awal 141,7 KB gzip (batas 150 KB).
  - Build dev menambah sekitar 1,5 s script per 6 s; ukur ulang di build produksi saat deploy (Plan 5). Bila trek Karya di bawah 50 fps di perangkat nyata, langkah pertama sesuai PRD §9.5: matikan parallax foto di kartu.

## Catatan untuk Plan 4

Yang harus dijaga CMS:

- **`intro.enabled`** perlu toggle di admin. Nilai `false` langsung menandai intro selesai tanpa preloader; kunjungan ulang dalam satu sesi sudah memakai intro pendek tanpa pengaturan.
- **Pratinjau admin tidak memuat gerak publik.** Sekarang `/admin` hanya placeholder, tetapi GSAP dan Lenis ikut di bundle yang sama (Lenis dan `refreshAfterAssets` sengaja tidak dijalankan di `/admin`, lihat `App.tsx`). Admin yang sebenarnya sebaiknya dipisah dengan `import()` agar JS halaman publik tetap ≤ 150 KB dan pratinjau tidak menjalankan pin atau marquee di dalam editor. Pratinjau yang memakai komponen publik sebaiknya dipaksa ke mode `reduced`.
- **Konten yang berubah tidak memerlukan refresh ScrollTrigger manual.** Setiap efek memasang ulang dirinya lewat deps `useMotion` (judul, jumlah kartu, foto marquee) dan `invalidateOnRefresh`. Bila CMS menukar konten tanpa memuat ulang halaman (pratinjau langsung), cukup render ulang; jangan memanggil `ScrollTrigger.refresh()` dari kode CMS.
- **Jumlah konten:** 1–2 seri membuat Karya tidak di-pin (grid), dan kurang dari 6 foto marquee membuat Galeri satu baris. Validasi CMS tidak perlu mencegah keduanya.

Yang sengaja tidak dibuat:

- Hash `#work/<slug>` untuk membuka seri langsung dari tautan.
- Scramble teks pada label selain preloader (odometer nomor bab sudah memberi gerak pada label).
- Label kursor di Galeri ("Geser"); hanya kartu Karya yang punya label "Lihat".

## Keputusan yang sudah diambil di plan ini

- **Sprocket di trek Karya** (PRD §9.5) tidak dipasang. DESIGN §5 tidak memuatnya, dan pola dekoratif berulang bertentangan dengan DESIGN §4.
- **Scramble text** hanya untuk label preloader. Menambahkannya di setiap `SectionLabel` akan memberi dua gerak pada satu label (odometer D sudah ada) dan melanggar DESIGN §6 aturan 1.
- **Label kursor** hanya "LIHAT" di kartu Karya (efek C); tidak ada label "Geser" di Galeri (PRD menandainya opsional).
- **Efek E** memakai `opacity` per baris, bukan `clip-path` atau animasi lebar, agar tetap dalam aturan §8.4.
- **Kartu Karya yang di-pin** setinggi `44svh` sesuai uji rasa (PRD menulis sekitar 70vh). Nilai yang disetujui owner menang.
