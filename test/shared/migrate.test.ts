// test/shared/migrate.test.ts
import { it, expect } from 'vitest';
import { migrateContent, CURRENT_SCHEMA_VERSION } from '../../shared';
it('passes current version through', () => expect(migrateContent({ schemaVersion: CURRENT_SCHEMA_VERSION, a: 1 })).toEqual({ ok: true, content: { schemaVersion: 1, a: 1 } }));
it('rejects missing version', () => expect(migrateContent({})).toEqual({ ok: false, error: 'schemaVersion: tidak dikenal.' }));
it('rejects newer version', () => expect(migrateContent({ schemaVersion: 99 }).ok).toBe(false));

// Tes tambahan: input bukan objek, pesan versi, dan jalannya registry MIGRATIONS.
import { MIGRATIONS } from '../../shared';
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
    expect(migrateContent({ schemaVersion: -1 })).toEqual({ ok: true, content: { schemaVersion: 1, a: 'x', b: 'x' } });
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
