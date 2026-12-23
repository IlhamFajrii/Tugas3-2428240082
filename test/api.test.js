import { test } from 'node:test';
import assert from 'node:assert/strict';

import { MongoClient } from 'mongodb';

// Database terpisah supaya test tidak menyentuh data asli di Compass.
process.env.DB_NAME = 'tugas3_test';
process.env.JWT_SECRET = 'test-secret';
const tmp = await new MongoClient(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017').connect();
await tmp.db('tugas3_test').dropDatabase();
await tmp.close();
const { app } = await import('../app.js');
const { client } = await import('../db.js');
const server = app.listen(0);
const base = `http://localhost:${server.address().port}/api`;
const call = async (method, path, body, token) => {
  const r = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  return { status: r.status, body: await r.json() };
};
const pel = { nama: 'Tes Pelanggan', email: 't@mail.com', nomorTelepon: '0812-3456-7890', alamat: 'Jl. Tes No. 1' };

test('alur lengkap: register, login, CRUD, hapus khusus admin', async () => {
  assert.equal((await call('GET', '/polis')).body.data.length, 2);
  assert.equal((await call('POST', '/auth/register', { nama: 'ab', email: 'x', password: '1' })).status, 400);
  assert.equal((await call('POST', '/auth/register', { nama: 'User Biasa', email: 'u@mail.com', password: 'rahasia' })).status, 201);
  assert.equal((await call('POST', '/auth/register', { nama: 'User Biasa', email: 'u@mail.com', password: 'rahasia' })).status, 409);
  assert.equal((await call('POST', '/auth/login', { email: 'u@mail.com', password: 'salah' })).status, 401);
  const user = (await call('POST', '/auth/login', { email: 'u@mail.com', password: 'rahasia' })).body.token;

  const awal = (await call('GET', '/pelanggan')).body.data;
  assert.deepEqual(awal.map((p) => p.jumlahPolis), [1, 1]); // seed: masing-masing satu polis
  assert.equal((await call('POST', '/pelanggan', pel)).status, 401);
  assert.deepEqual(Object.keys((await call('POST', '/pelanggan', { nama: 'x', nomorTelepon: '12' }, user)).body.errors), ['nama', 'email', 'nomorTelepon', 'alamat']);
  const c = await call('POST', '/pelanggan', pel, user);
  assert.equal(c.status, 201);
  assert.equal(c.body.data.nomorTelepon, '081234567890');
  assert.equal((await call('POST', '/pelanggan', pel, user)).status, 409);
  const polis = { nomorPolis: 'POL-TES-0001', customer: c.body.data.id, jenis: 'kesehatan', premiBulanan: 150000, tanggalMulai: '2026-05-01' };

  assert.equal((await call('POST', '/polis', polis)).status, 401);
  const bad = await call('POST', '/polis', { ...polis, jenis: 'gadget', tanggalMulai: '2026-02-30', customer: 'x' }, user);
  assert.deepEqual(Object.keys(bad.body.errors), ['jenis', 'tanggalMulai', 'customer']);
  assert.equal((await call('POST', '/polis', { ...polis, customer: '000000000000000000000000' }, user)).body.errors.customer, 'Pelanggan tidak ditemukan');
  assert.ok((await call('POST', '/polis', { ...polis, premiBulanan: '350.000' }, user)).body.errors.premiBulanan);
  const created = await call('POST', '/polis', polis, user);
  assert.equal(created.status, 201);
  assert.equal(created.body.data.customer.nama, 'Tes Pelanggan');
  assert.equal((await call('POST', '/polis', { ...polis, nomorPolis: 'pol-tes-0001' }, user)).status, 409);
  const id = created.body.data.id;
  const upd = await call('PUT', `/polis/${id}`, { ...polis, premiBulanan: '200000' }, user);
  assert.equal(upd.body.data.premiBulanan, 200000);

  assert.equal((await call('POST', '/jenis', { nama: 'gadget' })).status, 401);
  assert.equal((await call('POST', '/jenis', { nama: 'x1' }, user)).status, 400);
  const jenis = await call('POST', '/jenis', { nama: '  Hewan   Peliharaan ' }, user);
  assert.deepEqual([jenis.status, jenis.body.data.nama], [201, 'hewan peliharaan']);
  assert.equal((await call('POST', '/jenis', { nama: 'JIWA' }, user)).status, 409);
  assert.equal((await call('GET', '/jenis')).body.data.length, 6);
  assert.equal((await call('PUT', `/polis/${id}`, { ...polis, jenis: 'Hewan Peliharaan' }, user)).body.data.jenis, 'hewan peliharaan');

  assert.equal((await call('DELETE', `/polis/${id}`, null, user)).status, 403);
  const admin = (await call('POST', '/auth/login', { email: 'admin@mail.com', password: 'admin123' })).body.token;

  const pid = c.body.data.id;
  const ubah = await call('PUT', `/pelanggan/${pid}`, { ...pel, nama: 'Tes Diubah' }, user);
  assert.deepEqual([ubah.status, ubah.body.data.nama], [200, 'Tes Diubah']);
  assert.equal((await call('PUT', `/pelanggan/${pid}`, { ...pel, email: 'andi@example.com' }, user)).status, 409);
  assert.equal((await call('PUT', `/pelanggan/${pid}`, { ...pel, nama: 'x' }, user)).status, 400);
  assert.equal((await call('PUT', '/pelanggan/000000000000000000000000', pel, user)).status, 404);
  assert.equal((await call('DELETE', `/pelanggan/${pid}`, null, user)).status, 403);
  // Daftar sambil mengaku admin tetap jadi user biasa, jadi tidak bisa menghapus.
  await call('POST', '/auth/register', { nama: 'Penyusup', email: 'p@mail.com', password: 'rahasia', role: 'admin' });
  const palsu = (await call('POST', '/auth/login', { email: 'p@mail.com', password: 'rahasia' })).body;
  assert.equal(palsu.user.role, 'user');
  assert.equal((await call('DELETE', `/pelanggan/${pid}`, null, palsu.token)).status, 403);
  assert.equal((await call('DELETE', `/pelanggan/${pid}`, null, 'token.palsu.sekali')).status, 401);
  assert.equal((await call('GET', '/pelanggan')).body.data.find((p) => p.id === pid).jumlahPolis, 1);
  assert.equal((await call('DELETE', `/pelanggan/${pid}`, null, admin)).status, 409); // masih dipakai polis

  assert.equal((await call('DELETE', `/polis/${id}`, null, admin)).status, 200);
  assert.equal((await call('DELETE', `/pelanggan/${pid}`, null, admin)).status, 200);
  assert.equal((await call('DELETE', `/pelanggan/${pid}`, null, admin)).status, 404);
  assert.equal((await call('GET', `/polis/${id}`)).status, 404);
  assert.equal((await call('GET', '/polis/bukan-objectid')).status, 404);
  assert.equal((await call('GET', '/polis?q=andi')).body.data.length, 1);
  assert.equal((await call('GET', '/polis?q=.*')).body.data.length, 0);
  server.close();
});

test('pagination, sort, filter jenis, dan error handler', async () => {
  const s = app.listen(0);
  const get = async (path, init) => {
    const r = await fetch(`http://localhost:${s.address().port}/api${path}`, init);
    return { status: r.status, body: await r.json() };
  };
  const p1 = (await get('/polis?limit=1&page=2&sort=premiBulanan')).body;
  assert.deepEqual([p1.page, p1.limit, p1.total, p1.totalPages, p1.data.length], [2, 1, 2, 2, 1]);
  assert.equal(p1.data[0].premiBulanan, 350000); // naik: 200000 lalu 350000
  assert.equal((await get('/polis?sort=-premiBulanan')).body.data[0].premiBulanan, 350000);
  assert.equal((await get('/polis?limit=999')).body.limit, 50);
  assert.equal((await get('/polis?jenis=JIWA')).body.total, 1);
  assert.equal((await get('/polis?sort=password')).status, 400);
  const rusak = await get('/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{x' });
  assert.deepEqual([rusak.status, rusak.body.message], [400, 'Format JSON tidak valid']);
  assert.equal((await get('/tidak-ada')).status, 404);
  s.close();
});

test('halaman / memuat semua endpoint', async () => {
  const { endpoints } = await import('../routes/docsRoutes.js');
  const terpasang = [];
  for (const modul of ['auth', 'jenis', 'pelanggan', 'polis']) {
    const { default: router } = await import(`../routes/${modul}Routes.js`);
    for (const { route } of router.stack) {
      for (const m of Object.keys(route.methods)) terpasang.push(`${m.toUpperCase()} /api/${modul}${route.path.replace(/\/$/, '')}`);
    }
  }
  assert.deepEqual(endpoints.map(([m, p]) => `${m} ${p}`).sort(), terpasang.sort());

  const s = app.listen(0);
  const r = await fetch(`http://localhost:${s.address().port}/`, { headers: { 'Sec-Fetch-Site': 'cross-site' } });
  assert.equal(r.status, 200);
  assert.match(r.headers.get('content-type'), /html/);
  const isi = await r.text();
  for (const [, path] of endpoints) assert.ok(isi.includes(`<code>${path}</code>`));
  s.close();
});

test('header keamanan & CORS origin spesifik', async () => {
  const s = app.listen(0)
  const url = `http://localhost:${s.address().port}/api/polis`
  const r = await fetch(url, { headers: { Origin: 'http://localhost:5173' } })
  assert.equal(r.headers.get('x-content-type-options'), 'nosniff')
  assert.equal(r.headers.get('access-control-allow-origin'), 'http://localhost:5173')
  assert.equal((await fetch(url, { headers: { Origin: 'https://jahat.example' } })).headers.get('access-control-allow-origin'), null)
  assert.equal((await fetch(url, { headers: { 'Sec-Fetch-Site': 'cross-site' } })).status, 403)
  s.close()
  await client.close()
})
