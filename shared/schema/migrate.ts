/**
 * Versi skema konten yang dipahami template ini. Saat bentuk `PortfolioContent` berubah, naikkan
 * angka ini dan daftarkan migrasi dari versi lama di `MIGRATIONS`.
 */
export const CURRENT_SCHEMA_VERSION = 2;

/** Mengubah konten versi N menjadi bentuk versi N + 1. Kembalikan objek baru; jangan ubah masukan. */
export type Migration = (content: Record<string, unknown>) => Record<string, unknown>;

export type MigrationResult = { ok: true; content: unknown } | { ok: false; error: string };

const emptyTimeline = () => ({ visible: false, label: '', heading: '', entries: [] });

const isObject = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

/** Tambah kolom baru ke sub-objek; bentuk yang rusak dibiarkan supaya validator yang menolaknya. */
const withFields = (value: unknown, fields: Record<string, unknown>) => (isObject(value) ? { ...value, ...fields } : value);

/**
 * Registry migrasi, kunci = versi asal. `schemaVersion` hasil tiap langkah ditulis oleh `migrateContent`, jadi
 * migrasi tidak perlu mengisinya.
 */
export const MIGRATIONS: Record<number, Migration> = {
  // v2 (Plan 4): bagian Experience dan Education tersembunyi untuk konten lama; logo navbar kosong = nama lengkap;
  // daftar sosmed di hero mati, LinkedIn dan Website kosong. Tampilan konten lama tidak berubah.
  1: (c) => ({
    ...c,
    meta: withFields(c.meta, { brand: '', contactButton: '', adminLinkLabel: '' }),
    hero: withFields(c.hero, { socials: false, cardRole: '' }),
    contact: withFields(c.contact, { linkedinUrl: '', websiteUrl: '', websitePendingText: '' }),
    experience: emptyTimeline(),
    education: emptyTimeline(),
  }),
};

const UNKNOWN_VERSION: MigrationResult = { ok: false, error: 'schemaVersion: tidak dikenal.' };

/**
 * Membawa konten mentah (hasil `JSON.parse`) ke `CURRENT_SCHEMA_VERSION`. Isi konten tidak
 * divalidasi: jalankan `validateContent` pada hasilnya. Tidak melempar error untuk hasil `JSON.parse`.
 * Konten yang sudah versi terkini dikembalikan apa adanya (objek yang sama).
 */
export function migrateContent(raw: unknown): MigrationResult {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: '(root): harus berupa objek.' };
  }
  let content = raw as Record<string, unknown>;
  const declared = Object.hasOwn(content, 'schemaVersion') ? content.schemaVersion : undefined;
  if (typeof declared !== 'number' || !Number.isInteger(declared)) return UNKNOWN_VERSION;
  if (declared > CURRENT_SCHEMA_VERSION) {
    return { ok: false, error: 'schemaVersion: versi konten lebih baru dari template.' };
  }

  for (let version = declared; version < CURRENT_SCHEMA_VERSION; version++) {
    if (!Object.hasOwn(MIGRATIONS, version)) return UNKNOWN_VERSION;
    try {
      content = { ...MIGRATIONS[version](content), schemaVersion: version + 1 };
    } catch {
      return { ok: false, error: `schemaVersion: migrasi dari versi ${version} gagal.` };
    }
  }
  return { ok: true, content };
}
