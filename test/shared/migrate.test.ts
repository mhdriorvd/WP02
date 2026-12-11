// test/shared/migrate.test.ts
import { it, expect } from 'vitest';
import { migrateContent, validateContent, CURRENT_SCHEMA_VERSION, MIGRATIONS } from '../../shared';
import { validContent } from './fixtures';
it('passes current version through', () => expect(migrateContent({ schemaVersion: CURRENT_SCHEMA_VERSION, a: 1 })).toEqual({ ok: true, content: { schemaVersion: CURRENT_SCHEMA_VERSION, a: 1 } }));
it('rejects missing version', () => expect(migrateContent({})).toEqual({ ok: false, error: 'schemaVersion: tidak dikenal.' }));
it('rejects newer version', () => expect(migrateContent({ schemaVersion: 99 }).ok).toBe(false));

// Tes tambahan: input bukan objek, pesan versi, dan jalannya registry MIGRATIONS.
it('rejects non-object input', () => {
  for (const raw of [null, undefined, [], 'konten', 1]) expect(migrateContent(raw)).toEqual({ ok: false, error: '(root): harus berupa objek.' });
});
it('rejects non-numeric and non-integer versions', () => {
  for (const schemaVersion of ['1', null, 1.5, Number.NaN]) expect(migrateContent({ schemaVersion })).toEqual({ ok: false, error: 'schemaVersion: tidak dikenal.' });
});
it('names the newer-version error', () => expect(migrateContent({ schemaVersion: CURRENT_SCHEMA_VERSION + 1 })).toEqual({ ok: false, error: 'schemaVersion: versi konten lebih baru dari template.' }));
it('rejects an older version without a migration path', () => expect(migrateContent({ schemaVersion: 0 })).toEqual({ ok: false, error: 'schemaVersion: tidak dikenal.' }));
it('runs migrations in order and stamps each version', () => {
  const trail: unknown[] = [];
  MIGRATIONS[-1] = (c) => { trail.push(c.schemaVersion); return { ...c, a: 'x' }; };
  MIGRATIONS[0] = (c) => { trail.push(c.schemaVersion); return { ...c, b: c.a }; };
  try {
    expect(migrateContent({ schemaVersion: -1 })).toMatchObject({ ok: true, content: { schemaVersion: CURRENT_SCHEMA_VERSION, a: 'x', b: 'x' } });
    expect(trail).toEqual([-1, 0]);
  } finally {
    delete MIGRATIONS[-1];
    delete MIGRATIONS[0];
  }
});
it('turns a throwing migration into an error instead of throwing', () => {
  MIGRATIONS[0] = () => { throw new TypeError('boom'); };
  try {
    expect(migrateContent({ schemaVersion: 0 })).toEqual({ ok: false, error: 'schemaVersion: migrasi dari versi 0 gagal.' });
  } finally {
    delete MIGRATIONS[0];
  }
});

// Plan 4: konten v1 di R2 (sebelum Experience dan Education) tetap terbaca, kedua bagian baru tersembunyi.
it('migrates v1 content to a valid v2 with experience and education hidden', () => {
  const { experience, education, ...rest } = validContent();
  void experience; void education;
  const { brand, contactButton, adminLinkLabel, ...meta } = rest.meta;
  const { socials, cardRole, ...hero } = rest.hero;
  const { linkedinUrl, websiteUrl, websitePendingText, ...contact } = rest.contact;
  void brand; void contactButton; void adminLinkLabel; void socials; void cardRole; void linkedinUrl; void websiteUrl; void websitePendingText;
  const migrated = migrateContent({ ...rest, meta, hero, contact, schemaVersion: 1 });
  expect(migrated.ok).toBe(true);
  const result = validateContent(migrated.ok ? migrated.content : null);
  expect(result.ok).toBe(true);
  if (!result.ok) return;
  expect(result.content.experience).toEqual({ visible: false, label: '', heading: '', entries: [] });
  expect(result.content.education).toEqual({ visible: false, label: '', heading: '', entries: [] });
  // Logo navbar kosong = nama lengkap, seperti sebelum v2.
  expect(result.content.meta.brand).toBe('');
  expect(result.content.meta.contactButton).toBe('');
  expect(result.content.meta.adminLinkLabel).toBe('');
  // Daftar sosmed di hero mati dan LinkedIn/Website kosong, jadi tampilan lama tidak berubah.
  expect(result.content.hero.socials).toBe(false);
  // Kartu lanyard tanpa teks jabatan sendiri memakai peran terbaru dari Experience.
  expect(result.content.hero.cardRole).toBe('');
  expect(result.content.contact.linkedinUrl).toBe('');
  expect(result.content.contact.websiteUrl).toBe('');
  expect(result.content.contact.websitePendingText).toBe('');
});
