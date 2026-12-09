// Tipe binding berasal dari `npm run cf-typegen` (worker/worker-configuration.d.ts), bukan ditulis tangan.
// Secret CMS_PASSCODE dan CMS_SESSION_SECRET ikut ter-generate dari `[secrets] required` di wrangler.toml.
// Saat runtime keduanya tetap bisa kosong (belum di-set di dev): kode wajib mengecek nilai kosong.
export type Env = WranglerEnv;
