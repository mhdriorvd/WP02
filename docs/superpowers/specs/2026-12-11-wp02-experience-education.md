# WP02: Bagian Experience dan Education

Status: disetujui owner lewat tanya-jawab 2026-12-11, direvisi hari yang sama (urutan halaman, logo, pekerjaan saat ini). Sumber fakta satu-satunya: CV owner
(salinan pribadi, tidak di-commit). Kontak pribadi di CV tidak pernah masuk repo.

## Keputusan owner

| Topik | Keputusan |
|---|---|
| Bentuk Experience | Timeline vertikal, terbaru di atas. Peran di perusahaan yang sama dikelompokkan di bawah satu nama perusahaan. |
| BRI | Hanya **IT Support (Gunungsitoli, Des 2024 – Mar 2026)**. Peran Marketing Bisnis Mikro di BRI Stabat tidak muncul di mana pun di situs. |
| Durasi | Dihitung otomatis dari tanggal mulai dan selesai, bukan ditulis tangan (durasi di CV tidak konsisten). |
| Organisasi | Masuk timeline Experience dengan filter **All · Work · Organizations** beserta jumlahnya. Filter hilang bila semua entri satu jenis. |
| Tanggung jawab | Dua pertama tampil; sisanya di balik tombol "Show all N" yang aksesibel. |
| About | Paragraf pertama disamakan dengan Experience (revisi owner 2026-12-11): nama resmi perusahaan, outsourced staff di BTPN, dan pekerjaan saat ini di PT Berca Kawan Sejati. |
| Urutan halaman | Hero → About → Education → Experience → Work → Gallery → (Services) → Contact. Menu mengikuti urutan yang sama. |
| Pekerjaan saat ini | IT Support Area di PT Berca Kawan Sejati, Area Sumatera Utara, sejak Oktober 2026 (tanggal 1), masih berjalan. Butir tugas adalah draf yang diminta owner untuk dibuatkan (tidak ada di CV), ditulis umum tanpa angka atau nama klien; owner mengoreksi bila perlu. |
| Nama bagian Work | Label bagian dan menu menjadi **Skills**. Menu mengambil nama dari label bagian di konten (`<bagian>.label`), dengan teks UI sebagai cadangan bila label kosong, sehingga bisa diubah dari CMS. |
| Logo | Revisi owner: logo kampus dan kantor **tidak ditampilkan**. Fitur logo tetap ada (`logoPhotoId`, bisa diisi dari CMS nanti); seed tidak memakai logo. File logo disimpan di `demo-source/unused-logos/`. |
| Education | Revisi owner: tanpa hitungan lama studi (durasi hanya di Experience). |
| Education | Kartu per institusi: status dari tanggal (Graduated / In progress), periode, prestasi di dalam kartu, satu baris pencapaian di kaki kartu. Pencapaian kartu teratas memakai warna aksen. |
| Bahasa | Semua teks dalam bahasa Inggris, diterjemahkan setia dari CV, tanpa em dash, tanpa fakta di luar CV. |
| CMS | Semua isi dan tombol tampil/sembunyi adalah field konten yang divalidasi, siap diedit di panel admin nanti. |
| Judul berwarna | Frasa bertanda `*…*` di judul bagian dan nama hero tampil dengan warna aksen (oranye). Nama hero: "M. Rio *Rivalda*". |
| Logo navbar | Field `meta.brand` ("Portfolio"); kosong berarti nama lengkap. Judul tab, SEO, dan JSON-LD tetap memakai nama lengkap. |
| Tombol hero | Tombol pertama **CV ATS** (`target: 'cv'`) membuka `meta.cv.url`, link Google Drive yang diisi owner lewat CMS; tanpa link tombol tidak tampil. Tombol kedua diganti **daftar sosmed** (`hero.socials`): Instagram (@mhdriorvd), LinkedIn, Website, tampil bila terisi. URL LinkedIn dan Website diisi owner (tautan dari CV tidak disimpan di repo publik). |

## Aturan tampilan

- Periode ditulis `Mon YYYY – Mon YYYY` (bulan pendek sesuai `meta.lang`), atau `Mon YYYY – Present` bila tanggal
  selesai kosong.
- Durasi dihitung inklusif seperti LinkedIn: Okt–Nov 2024 = 2 bulan; Des 2024 – Mar 2026 = 1 tahun 4 bulan. Tanpa
  tanggal selesai, dihitung sampai bulan ini.
- Pengurutan otomatis: yang masih berjalan dulu, lalu tanggal selesai terbaru, lalu tanggal mulai terbaru. Urutan di
  CMS tidak menentukan tampilan.
- Gerak: garis timeline tergambar mengikuti scroll (hanya `transform`), satu gerak per bagian; judul memakai reveal
  yang sudah ada. Reduced motion: garis penuh, tanpa animasi.
- Logo adalah foto biasa di daftar `photos` (tanpa seri, tidak di galeri), dirujuk lewat `logoPhotoId`, jadi nanti
  bisa diunggah dan diganti dari CMS. Tampil di kotak 48 px dengan latar warna dominan logo itu, `object-contain`.
  Logo dekoratif (`alt=""`) karena nama organisasi sudah tertulis di sebelahnya.
- Tautan "See project photos" pada entri dengan `workLink: true` menuju `#work`, hanya bila bagian Work tampil.

## Isi seed (terjemahan CV)

**Experience**, label `Experience`, judul `Six years in banking and *IT support*`.

0. Work · PT Berca Kawan Sejati · North Sumatra area · IT Support Area · 2026-10 – (berjalan)
   - Install, maintain, and troubleshoot client IT hardware and software across the North Sumatra area.
   - Handle service tickets on site and remotely, and document each case until it is closed.
   - Coordinate with the regional team and client staff to schedule site visits and keep service levels on track.
   - Check and restore network connectivity at client sites, including LAN and SD-WAN links.
1. Work · PT Bank Rakyat Indonesia · Gunungsitoli branch · IT Support · 2024-12 – 2026-03 · workLink
   - Installed and troubleshot IT infrastructure, hardware, software, ATMs, CRMs, and EDC machines.
   - Set up IT infrastructure across 12 BRI offices in the Nias Islands: 60 PCs, 30 printers, 224 CCTV cameras, 26 access points, 12 Starlink terminals, and 6 ATMs.
   - Provided technical support to users and kept IT operations running to standard.
   - Analyzed ATM and CRM expansion and coordinated with the parties involved.
   - Built working relationships with the company's partners to keep banking operations running to standard.
2. Work · PT Bank SMBC Indonesia · Medan Putri Hijau branch · Teller · 2024-09 – 2024-11
   - Processed banking transactions accurately and efficiently, in line with banking standards.
   - Managed cash and reconciled daily transactions so that physical balances matched the system.
   - Served customers with attention to transaction quality, rapport, and professional procedure.
   - Carried out transactions in line with banking regulations, mitigating financial, operational, and reputational risk.
3. Work · PT Bank Tabungan Pensiunan Nasional · Medan Gatot Subroto branch · Under Outsource · 2020-03 – 2024-08
   - Verified, validated, and updated pension recipient data to keep their records correct.
   - Processed pension benefit payments in line with banking regulations.
   - Gave information and assistance to pension recipients and their families.
   - Visited pension recipients in the field when they had not yet reported.
4. Organization · Centra Mitra Remaja · Medan · Public Relations · 2020-01 – 2020-12
   - Managed strategic partnerships and the organization's communication.
   - Coordinated programs and events, including seminars, webinars, and youth training.
5. Organization · PMR 070 SMK Tritech Informatika · Medan · Leader · 2018-01 – 2019-06
   - Led the organization and managed its operations.
   - Coordinated work programs, training, and competition preparation that contributed to the team's results in provincial competitions.

Catatan untuk owner: butir proyek Nias (entri 1, butir 2) di CV tertulis di bagian "Project", bukan di bawah peran IT
Support. Ditaruh di peran itu karena Gunungsitoli ada di Kepulauan Nias dan waktunya sama. Hapus bila keliru.

**Education**, label `Education`, judul `Informatics *engineering*`.

1. Universitas Potensi Utama · Medan · Bachelor's degree in Informatics · 2019-09 – 2023-10
   - pencapaian: `GPA 3.70 / 4.00, cum laude`
   - prestasi: `Networking Security Certification`
2. SMK Tritech Informatika · Medan · Computer and Network Engineering · 2016-06 – 2019-06
   - pencapaian: `MikroTik installation test 2019`
   - prestasi: `2nd place, Jumbara PMR-PMI Medan North Sumatera 2018`

## Di luar cakupan

- Logo Centra Mitra Remaja, PMR 070, dan SMK Tritech Informatika (belum ada file; bisa diunggah nanti).
- Membuka seri Work tertentu dari Experience (tautan hanya ke `#work`).
- Panel admin untuk mengedit (dibangun di plan admin).
