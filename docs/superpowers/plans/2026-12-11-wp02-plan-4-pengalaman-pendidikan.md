# WP02 Plan 4: Experience dan Education, Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dua bagian baru di halaman publik, Experience (timeline vertikal dengan filter dan durasi otomatis) dan Education (kartu dengan status dari tanggal), yang isinya berasal dari konten tervalidasi sehingga siap diedit di CMS.

**Architecture:** Skema konten naik ke versi 2 dengan dua bagian baru dan satu migrasi v1 → v2 (konten lama mendapat kedua bagian dalam keadaan tersembunyi). Semua aturan tanggal, durasi, urutan, pengelompokan, dan status adalah fungsi murni di `src/lib/timeline.ts` yang diuji di Node. Komponen bagian hanya merender hasilnya dan memakai `SectionLabel`, `RevealHeading`, dan `useMotion` yang sudah ada. Logo adalah foto biasa di `photos` (tanpa seri, tidak di galeri) yang dirujuk `logoPhotoId`, dibuat `make-demo` dari `demo-source/logo-<id entri>.<ext>`.

**Tech Stack:** React 19, TypeScript strict, Tailwind v4, GSAP ScrollTrigger (sudah terpasang), Vitest (jsdom + workerd), Playwright. Tidak ada dependensi baru.

**Spec:** `docs/superpowers/specs/2026-12-11-wp02-experience-education.md` (keputusan owner dan isi seed). Aturan umum tetap dari `docs/superpowers/specs/2026-12-09-wp02-fotografer-portfolio-design.md` dan `DESIGN.md`.

## Global Constraints

- Semua isi seed disalin persis dari bagian "Isi seed" di spec. Tidak ada fakta di luar CV. Tidak ada peran Marketing atau kata "Stabat" di repo.
- Tanpa em dash di teks mana pun. Periode memakai en dash berspasi: `Dec 2024 – Mar 2026`.
- Teks UI baru masuk `src/lib/uiText.ts` untuk `id` dan `en`.
- Durasi inklusif (Okt–Nov 2024 = 2 bulan). Tanggal berformat `YYYY-MM`; `end: ''` berarti masih berjalan.
- Gerak hanya `transform`/`opacity`, satu `useMotion` per komponen, reduced motion = keadaan akhir statis.
- Tap target ≥ 44 px (`min-h-11`), fokus terlihat, 0 overflow horizontal di 360/768/1440 untuk konten seed/max/min, 0 pelanggaran axe serious/critical.
- Kontak pribadi dari CV tidak pernah di-commit (WhatsApp tetap placeholder, email kosong).
- Tes dijalankan dari Bash: unit `npx vitest run -c vitest.config.ts <file>`, worker `npm run test:worker`, e2e `npx playwright test <file>` (dev server port 5199). Flake Vitest "failed to find the current suite" diulang sampai 4 kali; e2e yang timeout karena beban diulang dengan `--last-failed`.
- **Jangan** buka atau buat `.dev.vars`/`dist/worker/.dev.vars`, jangan `npm run build`, jangan deploy. Commit di `main`, diakhiri `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; push `origin main` diizinkan.
- **Gerbang owner** setelah Task 4: owner melihat kedua bagian di `npm run dev` (laptop dan HP) dan menjawab "lanjut" atau memberi koreksi sebelum Task 5.

## Review Focus

1. **Filter diganti atau "Show all" dibuka saat trek Work (di bawahnya) di-pin di 1440×900:** posisi pin dihitung ulang, klik menu Work mendarat dengan judul Work terlihat di bawah navbar, dan kartu terakhir tetap tercapai. Tes: Task 3 (e2e).
2. **Entri yang masih berjalan (`end: ''`, seperti PT Berca Kawan Sejati):** periode berakhir "Present"/"Sekarang", durasi dihitung sampai bulan ini, entri berada paling atas; di Education statusnya "In progress". Tes: Task 2 (unit dengan `now` tetap) dan Task 3 (render).
3. **Isi yang tidak lengkap:** semua entri satu jenis (filter tidak tampil), daftar kosong dengan `visible: true` (bagian dan menunya tidak tampil), entri tanpa butir tugas (tanpa daftar dan tanpa toggle), entri tanpa logo (tanpa kotak logo, tidak ada ruang kosong). Tes: Task 2 (unit) dan Task 3/4 (render).
4. **Konten maksimum (12 entri × 8 butir panjang, nama institusi 70 karakter) di 360 px:** tidak ada overflow, tombol "Show all" bisa dicapai dan dibuka dengan keyboard. Tes: loop overflow yang sudah ada setelah `maxContent` diperbarui (Task 1), keyboard di Task 3.
5. **Konten v1 lama di R2:** dimuat lewat migrasi dengan kedua bagian tersembunyi, lolos validasi, halaman tidak berubah. Tes: Task 1 (unit migrate → validate).

---

## File Structure

```
shared/schema/types.ts        + ExperienceKind, ExperienceEntry, EducationEntry, PortfolioContent.experience/.education
shared/schema/limits.ts       + LIMITS.experience/education/duties/highlights, YEAR_MONTH_RE
shared/schema/validate.ts     + readExperience, readEducation (tanggal, urutan start ≤ end, id unik)
shared/schema/migrate.ts      CURRENT_SCHEMA_VERSION = 2, MIGRATIONS[1]
scripts/demo-content.mjs      SCHEMA_VERSION = 2, isi experience dan education dari spec
scripts/demo-photos.mjs       sourceBaseName mengenali ph-demo-logo-<id> → logo-<id>
scripts/make-demo.mjs         foto logo dari demo-source/logo-*, mengisi logoPhotoId
src/lib/timeline.ts           aturan murni: bulan, durasi, periode, urutan, grup, hitungan jenis, status pendidikan
src/lib/content.ts            SectionId + 'experience' | 'education', urutan halaman dan menu
src/lib/uiText.ts             label menu, filter, toggle, Present, status, tautan foto
src/motion/gsap.ts            + refreshScrollTriggers()
src/sections/Experience.tsx   bagian timeline
src/sections/Education.tsx    bagian kartu
src/PublicPage.tsx            urutan render baru
test/shared/{validate,migrate,fixtures}.ts, test/fixtures/content.ts, test/src/timeline.test.ts,
test/src/{Experience,Education}.test.tsx, test/src/content.test.ts, test/e2e/resume.spec.ts
```

---

### Task 1: Skema v2, migrasi, dan seed

**Files:**
- Modify: `shared/schema/types.ts`, `shared/schema/limits.ts`, `shared/schema/validate.ts`, `shared/schema/migrate.ts`, `scripts/demo-content.mjs`, `scripts/demo-photos.mjs` (+ `.d.mts`), `scripts/make-demo.mjs`, `public/content.json` dan `public/images/demo/ph-demo-logo-*.webp` (hasil `npm run demo:build`), `docs/superpowers/specs/2026-12-09-wp02-demo-copy.md` (tambah bagian Experience/Education yang menunjuk spec baru)
- Test: `test/shared/validate.test.ts`, `test/shared/migrate.test.ts`, `test/shared/fixtures.ts`, `test/fixtures/content.ts`, `test/shared/seed.test.ts`, `test/scripts/demo-photos.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export type ExperienceKind = 'work' | 'organization';
  export interface ExperienceEntry {
    id: string;              // ITEM_ID_RE
    kind: ExperienceKind;
    organization: string;    // wajib, ≤ 60
    location: string;        // ≤ 40
    role: string;            // wajib, ≤ 60
    start: string;           // YYYY-MM, wajib
    end: string;             // YYYY-MM atau '' (masih berjalan), tidak boleh sebelum start
    duties: string[];        // 0..LIMITS.duties, tiap butir wajib, ≤ 200
    workLink: boolean;
    logoPhotoId: string;     // '' = tanpa logo; selain itu harus ada di photos
  }
  export interface EducationEntry {
    id: string;              // ITEM_ID_RE
    institution: string;     // wajib, ≤ 70
    location: string;        // ≤ 40
    degree: string;          // wajib, ≤ 70
    start: string;           // YYYY-MM, wajib
    end: string;             // YYYY-MM atau ''
    milestone: string;       // ≤ 60
    highlights: string[];    // 0..LIMITS.highlights, tiap butir wajib, ≤ 100
    logoPhotoId: string;     // '' = tanpa logo; selain itu harus ada di photos
  }
  // PortfolioContent, setelah `about`:
  experience: { visible: boolean; label: string; heading: string; entries: ExperienceEntry[] };
  education: { visible: boolean; label: string; heading: string; entries: EducationEntry[] };
  ```
  `label` ≤ 24, `heading` ≤ 70. `LIMITS.experience = 12`, `LIMITS.education = 6`, `LIMITS.duties = 8`, `LIMITS.highlights = 6`. `YEAR_MONTH_RE = /^(19[5-9]\d|20\d\d)-(0[1-9]|1[0-2])$/`. `CURRENT_SCHEMA_VERSION = 2`.
- `logoPhotoId` dicek di `checkReferences` dengan `requirePhoto(id, path, true)`. Foto logo tetap terlindungi dari pembersihan media karena `collectPhotoIds` membaca seluruh `photos`.
- Pesan error (format validator yang ada): tanggal salah → `harus berformat YYYY-MM, misalnya 2024-12.`; end sebelum start → `<path>.end: tidak boleh sebelum tanggal mulai.`; id ganda → `harus unik.`
- `MIGRATIONS[1]` mengembalikan `{ ...c, experience: EMPTY, education: EMPTY }` dengan `EMPTY = { visible: false, label: '', heading: '', entries: [] }` (objek baru per bagian).

- [ ] **Step 1: Tes gagal.** Di `validate.test.ts`:
  - `validContent()` (sekarang `schemaVersion: 2` dengan satu entri experience dan satu education) lolos.
  - `experience.entries[0].start = '2024-13'` → `{ ok: false, error: 'experience.entries[0].start: harus berformat YYYY-MM, misalnya 2024-12.' }`.
  - `end = '2024-01'` dengan `start = '2024-02'` → error `experience.entries[0].end: tidak boleh sebelum tanggal mulai.`; `end = ''` lolos.
  - `kind = 'hobby'` → error `harus salah satu dari: work, organization.`
  - dua entri dengan id sama → `experience.entries[1].id: harus unik.`
  - 13 entri experience → `maksimal 12 item.`; 9 butir duties → `maksimal 8 item.`
  - education dengan `degree: ''` → `education.entries[0].degree: wajib diisi.`
  - `experience.entries[0].logoPhotoId = 'ph-tidak-ada'` → `experience.entries[0].logoPhotoId: foto tidak ditemukan.`; `''` lolos.
  Di `migrate.test.ts`:
  - `migrateContent(v1)` (v1 = `validContent()` tanpa `experience`/`education`, `schemaVersion: 1`) lalu `validateContent` → ok, dengan `experience.visible === false` dan `education.entries` kosong.
  - Tes yang ada menyebut versi `1` secara harfiah diganti `CURRENT_SCHEMA_VERSION`. Tes rantai `-1 → 0` sekarang juga melewati `MIGRATIONS[1]`, jadi pakai `toMatchObject({ ok: true, content: { schemaVersion: CURRENT_SCHEMA_VERSION, a: 'x', b: 'x' } })`.
- [ ] **Step 2:** `npx vitest run -c vitest.config.ts test/shared` → FAIL (field belum ada, versi masih 1).
- [ ] **Step 3: Implementasi** tipe, batas, `readExperience`/`readEducation` (dengan pola `fields`/`readList`/`assertUnique` yang ada, dipanggil di `validateContent` setelah `about`), dan migrasi.
- [ ] **Step 4: Seed.** `SCHEMA_VERSION = 2`; tambahkan `experience` dan `education` setelah `about`, persis seperti spec, semua `logoPhotoId: ''`. id: `berca-it-support` (`end: ''`, 4 butir tugas dari spec), `bri-it-support`, `smbc-teller`, `btpn-back-office`, `centra-mitra-remaja`, `pmr-070`, `potensi-utama`, `smk-tritech`. Hanya `bri-it-support` yang `workLink: true`. `work.label` menjadi `'Skills'` (keputusan owner).
- [ ] **Step 5: Logo di make-demo.** Tes dulu di `demo-photos.test.ts`: `sourceBaseName('ph-demo-logo-bri-it-support')` → `'logo-bri-it-support'`. Lalu di `make-demo.mjs`: untuk tiap entri experience/education yang punya `logo-<id>.(jpg|jpeg|png|webp)` di `demo-source/`, render foto `ph-demo-logo-<id>` lewat `renderSource` yang ada (warna = warna dominan, tanpa pembesaran) dengan `seriesId: null`, `inMarquee: false`, alt `<organization/institution> logo`, lalu isi `logoPhotoId` entri itu di content.json. Tanpa file, `logoPhotoId` tetap `''`. File sumber sudah ada untuk `berca-it-support`, `bri-it-support`, `smbc-teller`, `btpn-back-office`, `potensi-utama`. Jalankan `npm run demo:build`.
- [ ] **Step 6: Tes seed** di `seed.test.ts`: `JSON.stringify(seed)` tidak cocok `/marketing|stabat/i`; kelima entri di atas punya `logoPhotoId` yang menunjuk foto dengan `seriesId: null` dan `inMarquee: false`; `centra-mitra-remaja`, `pmr-070`, `smk-tritech` ber-`logoPhotoId: ''`.
- [ ] **Step 7: Fixture.** `maxContent()`: 12 entri experience (6 `work`, 6 `organization`, `organization` 60 karakter, 8 duties × 200) dan 6 education (`institution` 70 karakter, 6 highlights × 100, milestone 60), semua `longText`, semua memakai logo seed BRI sebagai `logoPhotoId`. `minContent()`: `experience.visible = false`, `education.visible = false`.
- [ ] **Step 8:** `npm run typecheck`, `npx vitest run -c vitest.config.ts test/shared test/scripts`, `npm run test:worker` → PASS. Tes worker yang menaruh `{ schemaVersion: 1, … }` di R2 tetap berperilaku sama (migrasi berhasil, validasi tetap gagal karena isinya tidak lengkap).
- [ ] **Step 9: Commit** `feat(schema): experience and education sections with logos, schema v2 with migration`.

---

### Task 2: Aturan timeline, urutan bagian, dan teks UI

**Files:**
- Create: `src/lib/timeline.ts`, `test/src/timeline.test.ts`
- Modify: `src/lib/content.ts`, `src/lib/uiText.ts`, `src/components/{Navbar,MobileMenu,Footer}.tsx`, `test/fixtures/content.ts`, `test/src/content.test.ts`

**Interfaces:**
- Consumes: tipe dari Task 1.
- Produces (`src/lib/timeline.ts`):
  - `monthIndex(ym: string): number` = `tahun * 12 + (bulan - 1)`.
  - `monthsInclusive(start: string, end: string, now: Date): number`: `end` kosong berarti bulan `now` (UTC); minimal 1.
  - `formatDuration(months: number, lang: Lang): string`: en `1 year 4 months`, `2 months`, `4 years 7 months`, `1 year`, `1 month`; id `1 tahun 4 bulan`, `2 bulan`, `1 tahun`.
  - `formatMonth(ym: string, lang: Lang): string`: `Intl.DateTimeFormat` (`en-US` / `id-ID`, `{ month: 'short', year: 'numeric', timeZone: 'UTC' }`), misalnya `Dec 2024` / `Des 2024`.
  - `formatPeriod(start: string, end: string, lang: Lang, present: string): string` → `Dec 2024 – Mar 2026` atau `Jan 2025 – Present`.
  - `sortByRecency<T extends { start: string; end: string }>(entries: readonly T[]): T[]`: yang berjalan dulu, lalu `end` terbaru, lalu `start` terbaru; stabil; tidak mengubah masukan.
  - `interface ExperienceGroup { organization: string; kind: ExperienceKind; roles: ExperienceEntry[] }`; `groupExperience(entries: readonly ExperienceEntry[], filter: ExperienceFilter): ExperienceGroup[]`: saring, urutkan, lalu gabungkan entri **berurutan** dengan `organization` (trim, tanpa beda huruf besar) dan `kind` yang sama.
  - `type ExperienceFilter = 'all' | ExperienceKind`; `kindCounts(entries): Record<ExperienceKind, number>`; `showFilter(entries): boolean` = kedua jenis > 0.
  - `educationStatus(end: string, now: Date): 'graduated' | 'inProgress'`: `inProgress` bila `end` kosong atau setelah bulan `now`.
- Produces (`src/lib/content.ts`): `SectionId` bertambah `'experience' | 'education'`. `PAGE_ORDER = ['about', 'education', 'experience', 'work', 'gallery', 'services', 'contact']` (keputusan owner). **Menu mengikuti urutan halaman** (`NAV_ORDER = PAGE_ORDER`). `visibleSections`: `experience`/`education` tampil bila `visible` dan `entries.length > 0`.
- Produces (menu): `navItems(content: Content, fallback: Record<SectionId, string>): Array<{ id: SectionId; href: string; label: string }>`; `label` = `content[id].label` yang di-trim, atau `fallback[id]` bila kosong. `Navbar`, `MobileMenu`, dan `Footer` memanggilnya dengan `text.nav` dan merender `item.label`. `templateContent()` di `test/fixtures/content.ts` mengisi label ketujuh bagian dengan `UI_TEXT.id.nav` agar tes menu yang ada tetap berbahasa Indonesia.
- Produces (`UiText`):
  - `nav.experience` `Pengalaman`/`Experience`; `nav.education` `Pendidikan`/`Education`.
  - `filterExperience` `Saring pengalaman`/`Filter experience`.
  - `filterAll(n)` `Semua (n)`/`All (n)`; `filterKind: Record<ExperienceKind, (n: number) => string>`: `Kerja (n)`/`Work (n)`, `Organisasi (n)`/`Organizations (n)`.
  - `showAll(n)` `Lihat semua ${n}`/`Show all ${n}`; `showLess` `Lebih sedikit`/`Show less`.
  - `present` `Sekarang`/`Present`; `seeWorkPhotos` `Lihat foto proyek`/`See project photos`.
  - `graduated` `Lulus`/`Graduated`; `inProgress` `Sedang berjalan`/`In progress`.

- [ ] **Step 1: Tes gagal** `timeline.test.ts` (`now = new Date(Date.UTC(2026, 11, 11))`):
  - `monthsInclusive('2024-10', '2024-11', now)` → `2`; `('2024-12', '2026-03')` → `16`; `('2020-03', '2024-09')` → `55`; `('2026-12', '', now)` → `1`.
  - `formatDuration(16, 'en')` → `'1 year 4 months'`; `(2, 'en')` → `'2 months'`; `(12, 'en')` → `'1 year'`; `(1, 'en')` → `'1 month'`; `(55, 'id')` → `'4 tahun 7 bulan'`.
  - `formatPeriod('2024-12', '2026-03', 'en', 'Present')` → `'Dec 2024 – Mar 2026'`; `('2024-12', '2026-03', 'id', 'Sekarang')` → `'Des 2024 – Mar 2026'`; `('2025-01', '', 'en', 'Present')` → `'Jan 2025 – Present'`.
  - `sortByRecency` dengan urutan masukan acak dari seed → id `berca-it-support` (berjalan) pertama, lalu `bri-it-support`, `smbc-teller`, `btpn-back-office`, `centra-mitra-remaja`, `pmr-070` (urut `end` terbaru).
  - `groupExperience`: dua entri `Bank X` dan ` bank x ` berurutan → satu grup dengan 2 peran; dipisah entri lain → 2 grup; filter `organization` pada seed → 2 grup.
  - `kindCounts(seed)` → `{ work: 4, organization: 2 }`; `showFilter` false bila semua `work`.
  - `educationStatus('2023-10', now)` → `'graduated'`; `('', now)` → `'inProgress'`; `('2027-06', now)` → `'inProgress'`.
  `content.test.ts`: `visibleSections(templateContent())` → `['about', 'education', 'experience', 'work', 'gallery', 'services', 'contact']`; `navItems` sama urutannya; dengan `seedContent()`, label item `work` adalah `'Skills'`; dengan `work.label = ''` labelnya `fallback.work`; `experience.visible = true` dengan `entries: []` → `experience` tidak ada di keduanya.
- [ ] **Step 2:** FAIL → **Step 3:** implementasi → **Step 4:** `npx vitest run -c vitest.config.ts test/src/timeline.test.ts test/src/content.test.ts test/src/uiText.test.ts test/src/Navbar.test.tsx test/src/App.test.tsx` PASS (perbarui harapan urutan menu lama bila ada).
- [ ] **Step 5: Commit** `feat(content): timeline rules, section order, menu labels from content, UI text`.

---

### Task 3: Bagian Experience

**Files:**
- Create: `src/sections/Experience.tsx`, `test/src/Experience.test.tsx`, `test/e2e/resume.spec.ts`
- Modify: `src/PublicPage.tsx`, `src/motion/gsap.ts`

**Interfaces:**
- Consumes: `groupExperience`, `kindCounts`, `showFilter`, `formatPeriod`, `monthsInclusive`, `formatDuration`, `ExperienceFilter` (Task 2); `SectionLabel`, `RevealHeading`, `useMotion`, `useSite`.
- Produces: `export function Experience(): JSX.Element`; `export function refreshScrollTriggers(): void` di `src/motion/gsap.ts` (memanggil `ScrollTrigger.refresh()` hanya bila `motionSupported`).

Markup yang diputuskan:
- `<section id="experience" className="bg-bg px-4 pt-24 pb-28 sm:px-8 lg:pt-36 lg:pb-40">`. Desktop 12 kolom: kolom kiri `lg:col-span-4 lg:sticky lg:top-24 lg:self-start` berisi `SectionLabel`, `RevealHeading` (`type-display text-[clamp(2.5rem,6vw,6rem)]`), lalu filter. Kolom kanan `lg:col-span-8` berisi timeline. HP: satu kolom.
- Filter: `<div role="group" aria-label={text.filterExperience}>` berisi tombol `aria-pressed` (kelas seperti tombol Jeda galeri: `btn-line type-mono min-h-11 aria-pressed:bg-text aria-pressed:text-bg`), hanya bila `showFilter`.
- Timeline: `<ol data-timeline className="relative">` dengan garis `<span aria-hidden data-timeline-line className="absolute inset-y-0 left-0 w-px origin-top bg-line">`. Tiap grup `<li>` dengan titik kecil di garis, baris kepala berisi kotak logo (bila ada) dan `<h3>` nama organisasi, lalu tiap peran: `<h4>` peran, baris mono `text-muted` `{location} · {periode} · {durasi}`, `<ul id="{id}-duties">` butir tugas.
- Kotak logo: `size-12 shrink-0 overflow-hidden rounded-sm p-1.5` dengan `style={{ backgroundColor: logo.color }}`, gambar `ResponsiveImage` `fit="contain"` `sizes="48px"` dan `alt=""` (tambahkan prop `alt` opsional ke `ResponsiveImage` bila belum ada). Logo grup = logo peran pertama yang punya logo.
- Peran tanpa butir tugas: tanpa `<ul>` dan tanpa toggle.
- Butir ke-3 dan seterusnya memakai atribut `hidden` sampai dibuka. Tombol toggle (`type-mono min-h-11`, `aria-expanded`, `aria-controls="{id}-duties"`) hanya bila butir > 2; teksnya `showAll(n)` atau `showLess`.
- `workLink` → `<a href="#work">` berteks `seeWorkPhotos`, hanya bila `work` ada di `visibleSections`.
- Gerak: di mode non-reduced, `gsap.fromTo(line, { scaleY: 0 }, { scaleY: 1, ease: 'none', scrollTrigger: { trigger: list, start: 'top 75%', end: 'bottom 60%', scrub: true } })`; deps `[filter]`.
- Setiap kali `filter` atau keadaan buka/tutup berubah, `useLayoutEffect` memanggil `refreshScrollTriggers()` (tinggi bagian ini menggeser pin Work di bawahnya).

- [ ] **Step 1: Tes gagal** `Experience.test.tsx` (render `<App initialContent={templateContent()} />`, query di dalam `#experience`):
  - `getAllByRole('heading', { level: 3 })` berisi 6 nama organisasi, urutan `PT Berca Kawan Sejati`, `Bank Rakyat Indonesia (BRI)`, `Bank SMBC Indonesia`, `Bank BTPN`, `Centra Mitra Remaja`, `PMR 070 SMK Tritech Informatika`.
  - Teks `Des 2024 – Mar 2026` dan `1 tahun 4 bulan` ada (UI bahasa `id`); entri Berca berisi `Okt 2026 – Sekarang` dan tombol `Lihat semua 4`; dengan `duties: []` pada Berca, entri itu tanpa `<ul>` dan tanpa tombol toggle.
  - Grup BRI punya `img` ber-`alt=""` di kotak logo; grup Centra Mitra Remaja tidak punya `img`.
  - Tombol `Semua (6)` `aria-pressed="true"`; klik `Organisasi (2)` → hanya 2 `h3` tersisa dan tombol itu `aria-pressed="true"`.
  - Entri BRI: hanya 2 butir tanpa `hidden`; tombol `Lihat semua 5` `aria-expanded="false"` dan `aria-controls` menunjuk `<ul>` itu; klik → 5 butir terlihat, teks tombol `Lebih sedikit`, `aria-expanded="true"`.
  - Tautan `Lihat foto proyek` ber-`href="#work"`; dengan `work.visible = false` tautan itu tidak ada.
  - Semua entri `kind: 'work'` → tidak ada `role="group"` filter. `experience.entries = []` → tidak ada `#experience` dan menu tidak berisi `Pengalaman`.
- [ ] **Step 2:** `npx vitest run -c vitest.config.ts test/src/Experience.test.tsx` → FAIL.
- [ ] **Step 3: Implementasi** `Experience.tsx`, `refreshScrollTriggers`, dan render di `PublicPage` sesuai urutan halaman Task 2 (perbarui komentar urutan di sana).
- [ ] **Step 4:** tes Step 1 PASS.
- [ ] **Step 5: e2e** `resume.spec.ts`:
  - 1440×900: buka "Lihat semua 5" pada BRI dan klik filter `Kerja (4)`, lalu klik menu `Karya` → judul `#work h2` terlihat dengan `top ≥ 64`; scroll sampai kartu seri terakhir terlihat penuh di layar (Review Focus 1).
  - 360 dengan `maxContent()`: Tab sampai tombol `Lihat semua 8` pertama, tekan Enter → `aria-expanded="true"` dan butir ke-8 terlihat (Review Focus 4).
  - `reducedMotion: 'reduce'`: `[data-timeline-line]` tanpa transform tersisa (`getComputedStyle(...).transform` `none` atau matriks identitas).
  - `npx playwright test test/e2e/resume.spec.ts` PASS.
- [ ] **Step 6: Commit** `feat(experience): vertical timeline with filter, grouped roles and computed durations`.

---

### Task 4: Bagian Education

**Files:**
- Create: `src/sections/Education.tsx`, `test/src/Education.test.tsx`
- Modify: `src/PublicPage.tsx`, `test/e2e/resume.spec.ts`

**Interfaces:**
- Consumes: `sortByRecency`, `educationStatus`, `formatPeriod`, `monthsInclusive`, `formatDuration` (Task 2).
- Produces: `export function Education(): JSX.Element`.

Markup yang diputuskan:
- `<section id="education" className="bg-bg-2 px-4 pt-24 pb-28 sm:px-8 lg:pt-36 lg:pb-40">`; kepala bagian (`SectionLabel`, `RevealHeading` dengan ukuran sama dengan Experience) selebar penuh; lalu `<ol className="mt-12 grid gap-6 md:grid-cols-2 lg:mt-16">`.
- Kartu `<li className="flex flex-col border border-line p-6 lg:p-8">`: baris atas berisi kotak logo (sama dengan Experience, bila ada) dan mono `{status} · {periode}`; `<h3>` institusi; `degree` (`text-lg text-text`); baris mono `text-muted` `{location} · {durasi}`; `highlights` sebagai `<ul>`; kaki `mt-auto border-t border-line pt-5` berisi `milestone` (`type-display text-2xl`) bila tidak kosong. Hanya kartu pertama (setelah `sortByRecency`) yang milestone-nya `text-accent`.
- Tanpa gerak tambahan selain `RevealHeading`.

- [ ] **Step 1: Tes gagal** `Education.test.tsx`:
  - 2 kartu, `h3` berurutan `Universitas Potensi Utama`, `SMK Tritech Informatika`; kartu pertama punya `img` logo ber-`alt=""`, kartu kedua tidak.
  - Kartu pertama berisi `Lulus`, `Okt 2019 – Okt 2023`, `4 tahun 1 bulan`, `Networking Security certification`, dan milestone `GPA 3.70 / 4.00, cum laude` dengan kelas `text-accent`; milestone kartu kedua tidak ber-`text-accent`.
  - `end = ''` pada kartu pertama → `Sedang berjalan` dan periode berakhir `Sekarang`.
  - `education.visible = false` → tidak ada `#education`.
- [ ] **Step 2:** FAIL → **Step 3:** implementasi + render di `PublicPage` (Education sebelum Experience) → **Step 4:** `npx vitest run -c vitest.config.ts test/src` PASS.
- [ ] **Step 5: e2e** di `resume.spec.ts`: di 1440 kedua kartu berdampingan dengan tinggi sama, dan milestone keduanya sejajar bawah (selisih `bottom` ≤ 1 px); di 390 kartu bertumpuk (kartu kedua `top` ≥ `bottom` kartu pertama).
- [ ] **Step 6: Commit** `feat(education): education cards with status from dates and milestone footer`.
- [ ] **Step 7: GERBANG OWNER.** Ambil tangkapan layar Experience dan Education di 1440, 1280, dan 390 (seed, bahasa `en`), kirim ke owner bersama perintah `npm run dev -- --host`. Tunggu "lanjut" atau koreksi; koreksi dikerjakan dan dicatat di spec bagian "Keputusan owner" sebelum Task 5.

---

### Task 5: Pemeriksaan seluruh halaman dan review

**Files:**
- Modify: `test/e2e/public.spec.ts`, `test/e2e/motion.spec.ts` (hanya bila posisi scroll absolut di tes lama bergeser karena dua bagian baru), `docs/superpowers/specs/2026-12-09-wp02-demo-copy.md`

- [ ] **Step 1: e2e** di `public.spec.ts`: di 1024×768 dengan `templateContent()` (7 tautan menu, bahasa `id`), menu desktop tidak meluap: `nav.scrollWidth ≤ nav.clientWidth` dan tautan terakhir berakhir sebelum tombol Hubungi.
- [ ] **Step 2:** jalankan semua: `npm run typecheck`, `npm run test:unit`, `npm run test:worker`, `npx playwright test`. Loop overflow (seed/max/min × 360/768/1440) dan axe (360, 1440) yang sudah ada sekarang mencakup kedua bagian. Semua PASS.
- [ ] **Step 3:** tangkapan layar seluruh halaman di 1440 dan 390 tanpa error konsol; periksa transisi latar About (`bg-bg`) → Education (`bg-bg-2`) → Experience (`bg-bg`) → Work, dan logo terbaca jelas di kotaknya.
- [ ] **Step 4: Commit** `test(e2e): navbar fit and full-page checks with experience and education`, lalu push `origin main`.
- [ ] **Step 5:** review seluruh perubahan Plan 4 (satu reviewer segar), perbaiki temuan Critical/Important dengan tes RED → GREEN, push.
