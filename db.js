import { MongoClient, ObjectId } from 'mongodb';
import { scryptSync, randomBytes, timingSafeEqual } from 'node:crypto';

// 127.0.0.1, bukan localhost: di Windows localhost bisa ke ::1, sedangkan mongod default hanya IPv4.
export const client = new MongoClient(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017', { serverSelectionTimeoutMS: 5000 });
await client.connect();
export const db = client.db(process.env.DB_NAME || 'tugas3');
export const users = db.collection('users');
export const pelanggan = db.collection('pelanggan');
export const polis = db.collection('asuransiPolis');
export const jenisAsuransi = db.collection('jenisAsuransi');

await users.createIndex({ email: 1 }, { unique: true });
await pelanggan.createIndex({ email: 1 }, { unique: true });
await polis.createIndex({ nomorPolis: 1 }, { unique: true });
await jenisAsuransi.createIndex({ nama: 1 }, { unique: true });

// Jenis bawaan; jenis tambahan disimpan di collection yang sama lewat POST /api/jenis.
await jenisAsuransi.bulkWrite(['kesehatan', 'jiwa', 'kendaraan', 'properti', 'perjalanan']
  .map((nama) => ({ updateOne: { filter: { nama }, update: { $setOnInsert: { nama } }, upsert: true } })));

// Id dari URL yang bukan ObjectId valid dianggap tidak ada (404), bukan error 500.
export const toId = (s) => (ObjectId.isValid(s) ? new ObjectId(String(s)) : null);

export const hashPassword = (pw) => {
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${scryptSync(pw, salt, 64).toString('hex')}`;
};

export const checkPassword = (pw, stored) => {
  const [salt, hash] = stored.split(':');
  return timingSafeEqual(Buffer.from(hash, 'hex'), scryptSync(pw, salt, 64));
};

// Seed admin sekali, supaya ada akun yang bisa menghapus data.
const adminEmail = process.env.ADMIN_EMAIL || 'admin@mail.com';
// Upsert, bukan cek-lalu-insert: di Vercel beberapa instance bisa cold start bersamaan.
await users.updateOne(
  { email: adminEmail },
  { $setOnInsert: { nama: 'Administrator', password: hashPassword(process.env.ADMIN_PASSWORD || 'admin123'), role: 'admin' } },
  { upsert: true },
);

// Seed contoh data supaya halaman list di frontend tidak kosong.
if (!(await pelanggan.countDocuments())) try {
  const { insertedIds: c } = await pelanggan.insertMany([
    { nama: 'Andi Wijaya', email: 'andi@example.com', nomorTelepon: '081234567890', alamat: 'Jl. Merdeka No. 1, Palembang' },
    { nama: 'Budi Santoso', email: 'budi@example.com', nomorTelepon: '082198765432', alamat: 'Jl. Sudirman No. 25, Palembang' },
  ]);
  if (!(await polis.countDocuments())) {
    await polis.insertMany([
      { nomorPolis: 'POL-2026-0001', customer: c[0], jenis: 'kesehatan', premiBulanan: 350000, tanggalMulai: '2026-01-01' },
      { nomorPolis: 'POL-2026-0002', customer: c[1], jenis: 'jiwa', premiBulanan: 200000, tanggalMulai: '2026-03-01' },
    ]);
  }
} catch (e) {
  if (e.code !== 11000) throw e; // instance lain sudah seed duluan
}
