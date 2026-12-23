import { Router } from 'express';

// [method, path, akses, keterangan]. Route baru wajib ditambah di sini; test gagal bila terlewat.
export const endpoints = [
  ['POST', '/api/auth/register', 'publik', 'Daftar akun. Body: { nama, email, password }'],
  ['POST', '/api/auth/login', 'publik', 'Login, mengembalikan { token, user }. Body: { email, password }'],
  ['GET', '/api/auth/me', 'login', 'Profil akun yang sedang login'],
  ['GET', '/api/jenis', 'publik', 'Daftar jenis asuransi'],
  ['POST', '/api/jenis', 'login', 'Tambah jenis asuransi. Body: { nama }'],
  ['GET', '/api/pelanggan', 'publik', 'Daftar pelanggan beserta jumlahPolis'],
  ['POST', '/api/pelanggan', 'login', 'Tambah pelanggan. Body: { nama, email, nomorTelepon, alamat }'],
  ['PUT', '/api/pelanggan/:id', 'login', 'Ubah pelanggan. Body sama dengan POST'],
  ['DELETE', '/api/pelanggan/:id', 'admin', 'Hapus pelanggan. Ditolak (409) bila masih dipakai polis'],
  ['GET', '/api/polis', 'publik', 'Daftar polis. Query opsional: q, jenis, page, limit (maks 50), sort'],
  ['GET', '/api/polis/:id', 'publik', 'Detail satu polis'],
  ['POST', '/api/polis', 'login', 'Tambah polis. Body: { nomorPolis, customer (id pelanggan), jenis, premiBulanan, tanggalMulai (YYYY-MM-DD) }'],
  ['PUT', '/api/polis/:id', 'login', 'Ubah polis. Body sama dengan POST'],
  ['DELETE', '/api/polis/:id', 'admin', 'Hapus polis'],
];

const baris = ([method, path, akses, ket]) => {
  const bisaDibuka = method === 'GET' && akses === 'publik' && !path.includes(':');
  const alamat = `<code>${path}</code>`;
  return `<tr><td><b>${method}</b></td><td>${bisaDibuka ? `<a href="${path}">${alamat}</a>` : alamat}</td><td>${akses}</td><td>${ket}</td></tr>`;
};

const html = `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>API Polis Asuransi</title>
<style>
:root { color-scheme: light dark }
body { font: 16px/1.5 system-ui, sans-serif; max-width: 64rem; margin: 2rem auto; padding: 0 1rem }
.tabel { overflow-x: auto }
table { border-collapse: collapse; width: 100% }
th, td { text-align: left; vertical-align: top; padding: .5rem .75rem; border-bottom: 1px solid #8886 }
td:nth-child(2) { white-space: nowrap }
</style>
</head>
<body>
<main>
<h1>API Polis Asuransi</h1>
<p>Ilham Fajri · NPM 2428240082</p>
<p>Semua body dan respons berformat JSON. Endpoint dengan akses <b>login</b> atau <b>admin</b> membutuhkan header <code>Authorization: Bearer &lt;token&gt;</code>; token didapat dari <code>/api/auth/login</code>.</p>
<div class="tabel" role="region" aria-label="Daftar endpoint" tabindex="0">
<table>
<thead><tr><th scope="col">Method</th><th scope="col">Endpoint</th><th scope="col">Akses</th><th scope="col">Keterangan</th></tr></thead>
<tbody>
${endpoints.map(baris).join('\n')}
</tbody>
</table>
</div>
</main>
</body>
</html>`;

const router = Router();
router.get('/', (req, res) => {
  // Halaman statis tanpa input pengguna, jadi style inline aman diizinkan.
  res.set({
    'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    'X-Content-Type-Options': 'nosniff',
  });
  res.type('html').send(html);
});
export default router;
