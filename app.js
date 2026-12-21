import express from 'express';
import cors from 'cors';
import jwt from 'jsonwebtoken';
import { users, pelanggan, polis, toId, hashPassword, checkPassword } from './db.js';

const SECRET = process.env.JWT_SECRET;
if (!SECRET) throw new Error('JWT_SECRET belum di-set di .env');

export const app = express();
// Header keamanan pendamping (modern-web-guidance: security). API hanya JSON, jadi aman diketatkan.
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
    'X-Frame-Options': 'DENY',
    'Cross-Origin-Resource-Policy': 'same-site',
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Permissions-Policy': 'camera=(), geolocation=(), microphone=()',
    Vary: 'Origin, Sec-Fetch-Dest, Sec-Fetch-Mode, Sec-Fetch-Site',
  });
  // Fetch Metadata: tolak request lintas situs sebelum auth (browser lama tanpa header tetap lolos).
  const site = req.get('Sec-Fetch-Site');
  if (site && !['same-origin', 'same-site', 'none'].includes(site)) return res.status(403).json({ message: 'Request lintas situs ditolak' });
  next();
});
// CORS: origin spesifik, bukan wildcard. Pisahkan beberapa origin dengan koma.
app.use(cors({ origin: (process.env.CORS_ORIGIN || 'http://localhost:5173').split(',') }));
app.use(express.json({ limit: '10kb' }));

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const str = (v) => (typeof v === 'string' ? v.trim() : '');

const JENIS = ['kesehatan', 'jiwa', 'kendaraan', 'properti', 'perjalanan'];
// String hanya digit: "350.000" (format Indonesia) jangan sampai terbaca 350.
const num = (v) => (typeof v === 'number' ? v : /^\d+$/.test(str(v)) ? Number(str(v)) : NaN);
// Tanggal kalender YYYY-MM-DD; round-trip menolak tanggal yang digulirkan Date, mis. 2026-02-30.
const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v;

// Dokumen Mongo -> bentuk API: _id jadi id (string).
const toPelanggan = ({ _id, ...r }) => ({ id: String(_id), ...r });
const toPolis = ({ _id, customer, ...r }) => ({ id: String(_id), ...r, customer: customer ? toPelanggan(customer) : null });
// Polis + data pelanggan (customer) dari collection pelanggan; match setelah $lookup supaya bisa cari nama pelanggan.
const findPolis = (match) => polis.aggregate([
  { $lookup: { from: 'pelanggan', localField: 'customer', foreignField: '_id', as: 'customer' } },
  { $set: { customer: { $first: '$customer' } } },
  { $match: match },
  { $sort: { _id: -1 } },
]).toArray();
const telp = (v) => str(v).replace(/[\s-]/g, '');
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function validatePolis(b) {
  const errors = {};
  if (!/^[A-Z0-9-]{5,20}$/i.test(str(b.nomorPolis))) errors.nomorPolis = 'Nomor polis 5-20 karakter (huruf, angka, -)';
  if (!JENIS.includes(str(b.jenis).toLowerCase())) errors.jenis = `Jenis harus salah satu: ${JENIS.join(', ')}`;
  const premi = num(b.premiBulanan);
  if (!Number.isInteger(premi) || premi <= 0) errors.premiBulanan = 'Premi bulanan wajib bilangan bulat > 0';
  if (!isDate(str(b.tanggalMulai))) errors.tanggalMulai = 'Tanggal mulai wajib format YYYY-MM-DD';
  if (!toId(str(b.customer))) errors.customer = 'Pilih pelanggan';
  return errors;
}

function validatePelanggan(b) {
  const errors = {};
  if (str(b.nama).length < 3) errors.nama = 'Nama minimal 3 karakter';
  if (!EMAIL_RE.test(str(b.email))) errors.email = 'Email tidak valid';
  if (!/^(\+62|62|0)\d{8,13}$/.test(telp(b.nomorTelepon))) errors.nomorTelepon = 'Nomor telepon 9-15 digit, awali 0 atau +62';
  if (str(b.alamat).length < 5) errors.alamat = 'Alamat minimal 5 karakter';
  return errors;
}

function auth(req, res, next) {
  const token = req.headers.authorization?.replace(/^Bearer /, '');
  if (!token) return res.status(401).json({ message: 'Token tidak ada, silakan login' });
  try {
    req.user = jwt.verify(token, SECRET);
    next();
  } catch {
    res.status(401).json({ message: 'Token tidak valid atau kedaluwarsa' });
  }
}

const adminOnly = (req, res, next) =>
  req.user.role === 'admin' ? next() : res.status(403).json({ message: 'Hanya admin yang boleh' });

// ---------- Auth ----------
app.post('/api/auth/register', async (req, res) => {
  const nama = str(req.body.nama), email = str(req.body.email).toLowerCase(), password = req.body.password;
  const errors = {};
  if (nama.length < 3) errors.nama = 'Nama minimal 3 karakter';
  if (!EMAIL_RE.test(email)) errors.email = 'Email tidak valid';
  if (typeof password !== 'string' || password.length < 6) errors.password = 'Password minimal 6 karakter';
  if (Object.keys(errors).length) return res.status(400).json({ message: 'Validasi gagal', errors });
  try {
    const { insertedId } = await users.insertOne({ nama, email, password: hashPassword(password), role: 'user' });
    res.status(201).json({ message: 'Registrasi berhasil', user: { id: String(insertedId), nama, email, role: 'user' } });
  } catch (e) {
    if (e.code === 11000) return res.status(409).json({ message: 'Email sudah terdaftar' });
    throw e;
  }
});

app.post('/api/auth/login', async (req, res) => {
  const email = str(req.body.email).toLowerCase();
  const user = await users.findOne({ email });
  if (!user || typeof req.body.password !== 'string' || !checkPassword(req.body.password, user.password))
    return res.status(401).json({ message: 'Email atau password salah' });
  const payload = { id: String(user._id), nama: user.nama, email: user.email, role: user.role };
  res.json({ token: jwt.sign(payload, SECRET, { expiresIn: process.env.JWT_EXPIRES || '1d' }), user: payload });
});

app.get('/api/auth/me', auth, (req, res) => res.json({ user: req.user }));

// ---------- Pelanggan ----------
app.get('/api/pelanggan', async (req, res) => {
  res.json({ data: (await pelanggan.find().sort({ nama: 1 }).toArray()).map(toPelanggan) });
});

app.post('/api/pelanggan', auth, async (req, res) => {
  const errors = validatePelanggan(req.body);
  if (Object.keys(errors).length) return res.status(400).json({ message: 'Validasi gagal', errors });
  const b = req.body;
  const doc = { nama: str(b.nama), email: str(b.email).toLowerCase(), nomorTelepon: telp(b.nomorTelepon), alamat: str(b.alamat) };
  try {
    const { insertedId } = await pelanggan.insertOne(doc);
    res.status(201).json({ message: 'Pelanggan tersimpan', data: toPelanggan({ _id: insertedId, ...doc }) });
  } catch (e) {
    if (e.code === 11000) return res.status(409).json({ message: 'Email pelanggan sudah terdaftar', errors: { email: 'Email pelanggan sudah terdaftar' } });
    throw e;
  }
});

// ---------- Polis ----------
// GET publik supaya daftar polis bisa dilihat sebelum login.
app.get('/api/polis', async (req, res) => {
  const q = { $regex: escapeRe(str(req.query.q)), $options: 'i' };
  const rows = await findPolis({ $or: [{ nomorPolis: q }, { 'customer.nama': q }, { jenis: q }] });
  res.json({ data: rows.map(toPolis) });
});

app.get('/api/polis/:id', async (req, res) => {
  const _id = toId(req.params.id);
  const [row] = _id ? await findPolis({ _id }) : [];
  row ? res.json({ data: toPolis(row) }) : res.status(404).json({ message: 'Data polis tidak ditemukan' });
});

async function savePolis(req, res, id) {
  const errors = validatePolis(req.body);
  if (Object.keys(errors).length) return res.status(400).json({ message: 'Validasi gagal', errors });
  const b = req.body;
  const customer = toId(str(b.customer));
  if (!(await pelanggan.findOne({ _id: customer })))
    return res.status(400).json({ message: 'Validasi gagal', errors: { customer: 'Pelanggan tidak ditemukan' } });
  const doc = {
    nomorPolis: str(b.nomorPolis).toUpperCase(), customer, jenis: str(b.jenis).toLowerCase(), premiBulanan: num(b.premiBulanan),
    tanggalMulai: str(b.tanggalMulai),
  };
  try {
    if (id !== undefined) {
      id = toId(id);
      const r = id && await polis.updateOne({ _id: id }, { $set: doc });
      if (!r?.matchedCount) return res.status(404).json({ message: 'Data polis tidak ditemukan' });
    } else {
      id = (await polis.insertOne(doc)).insertedId;
    }
  } catch (e) {
    if (e.code === 11000) return res.status(409).json({ message: 'Nomor polis sudah terdaftar', errors: { nomorPolis: 'Nomor polis sudah terdaftar' } });
    throw e;
  }
  res.status(req.method === 'POST' ? 201 : 200).json({
    message: 'Data polis tersimpan',
    data: toPolis((await findPolis({ _id: id }))[0]),
  });
}

app.post('/api/polis', auth, (req, res) => savePolis(req, res));
app.put('/api/polis/:id', auth, (req, res) => savePolis(req, res, req.params.id));

app.delete('/api/polis/:id', auth, adminOnly, async (req, res) => {
  const _id = toId(req.params.id);
  const r = _id && await polis.deleteOne({ _id });
  r?.deletedCount ? res.json({ message: 'Data polis dihapus' }) : res.status(404).json({ message: 'Data polis tidak ditemukan' });
});

app.use((req, res) => res.status(404).json({ message: 'Endpoint tidak ditemukan' }));
app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ message: err.status ? err.message : 'Server error' });
});
