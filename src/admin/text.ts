// Teks UI admin (bahasa Indonesia saja, spec CMS §5). Label tombol situs publik tetap di `src/lib/uiText.ts`.

export const T = {
  networkError: 'Tidak tersambung ke server. Periksa koneksi internet, lalu coba lagi.',
  serverError: 'Server sedang bermasalah. Coba lagi sebentar lagi.',
  invalidResponse: 'Jawaban server tidak bisa dibaca. Muat ulang halaman.',
  historyInvalid: 'Versi ini tidak bisa dimuat: ',

  loading: 'Memuat…',
  retry: 'Coba lagi',
  title: 'Admin situs',

  notConfiguredTitle: 'CMS belum dikonfigurasi',
  notConfiguredBody: 'Pengaturan berikut belum dipasang di server, jadi belum ada yang bisa masuk:',
  notConfiguredHelp: 'Hubungi orang yang memasang situs ini.',

  loginTitle: 'Masuk ke admin',
  passcode: 'Passcode',
  showPasscode: 'Tampilkan',
  hidePasscode: 'Sembunyikan',
  loginButton: 'Masuk',
  loggingIn: 'Memeriksa…',
  forgotWithContact: (contact: string) => `Lupa passcode? Hubungi ${contact}.`,
  forgotGeneric: 'Lupa passcode? Hubungi orang yang memasang situs ini.',

  restoreTitle: 'Pulihkan perubahan yang belum disimpan?',
  restoreBody: (at: string) => `Ada perubahan dari ${at} yang belum sempat disimpan di perangkat ini.`,
  restoreYes: 'Pulihkan',
  restoreNo: 'Buang dan pakai versi tersimpan',

  menu: 'Menu',
  closeMenu: 'Tutup menu',
  mainNav: 'Layar admin',
  save: 'Simpan',
  saving: 'Menyimpan…',
  preview: 'Pratinjau',
  viewSite: 'Lihat situs',
  logout: 'Keluar',
  statusSaved: 'Semua perubahan tersimpan',
  statusDirty: 'Ada perubahan yang belum disimpan',
  logoutDirty: 'Ada perubahan yang belum disimpan. Keluar dan buang perubahan itu?',
  screenPending: 'Layar ini menyusul.',
  tempTagline: 'Tagline',

  savedNotice: 'Tersimpan. Situs sudah memakai isi terbaru.',
  notSaved: 'Belum disimpan.',
  previewBlocked: 'Pratinjau belum bisa dibuka.',
  invalidNotice: (lead: string, screen: string, message: string) => `${lead} Perbaiki isian di layar ${screen}: ${message}`,
  invalidNoticeGeneral: (lead: string, message: string) => `${lead} ${message}`,
  conflictReload: 'Muat ulang',
  reloginTitle: 'Sesi berakhir',
  reloginBody: 'Masukkan passcode lagi. Perubahanmu tetap ada dan akan disimpan setelah masuk.',
  cancel: 'Batal',

  required: 'wajib',
  counter: (n: number, max: number) => `${n}/${max}`,
} as const;
