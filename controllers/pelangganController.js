import { pelanggan, polis, toId } from '../db.js';
import { errorHttp } from '../middlewares/errorHandler.js';
import { EMAIL_RE, str, telp } from '../utils/validate.js';

// Dokumen Mongo -> bentuk API: _id jadi id (string).
export const toPelanggan = ({ _id, ...r }) => ({ id: String(_id), ...r });

function validatePelanggan(b) {
  const errors = {};
  if (str(b.nama).length < 3) errors.nama = 'Nama minimal 3 karakter';
  if (!EMAIL_RE.test(str(b.email))) errors.email = 'Email tidak valid';
  if (!/^(\+62|62|0)\d{8,13}$/.test(telp(b.nomorTelepon))) errors.nomorTelepon = 'Nomor telepon 9-15 digit, awali 0 atau +62';
  if (str(b.alamat).length < 5) errors.alamat = 'Alamat minimal 5 karakter';
  return errors;
}

// jumlahPolis dipakai frontend untuk menandai pelanggan yang belum boleh dihapus.
export async function getAll(req, res) {
  const rows = await pelanggan.aggregate([
    { $lookup: { from: polis.collectionName, localField: '_id', foreignField: 'customer', as: 'polis' } },
    { $set: { jumlahPolis: { $size: '$polis' } } },
    { $unset: 'polis' },
    { $sort: { nama: 1 } },
  ]).toArray();
  res.json({ data: rows.map(toPelanggan) });
}

const toDoc = (b) => ({ nama: str(b.nama), email: str(b.email).toLowerCase(), nomorTelepon: telp(b.nomorTelepon), alamat: str(b.alamat) });
const DUPLIKAT = { message: 'Email pelanggan sudah terdaftar', errors: { email: 'Email pelanggan sudah terdaftar' } };

export async function create(req, res) {
  const errors = validatePelanggan(req.body);
  if (Object.keys(errors).length) return res.status(400).json({ message: 'Validasi gagal', errors });
  const doc = toDoc(req.body);
  try {
    const { insertedId } = await pelanggan.insertOne(doc);
    res.status(201).json({ message: 'Pelanggan tersimpan', data: toPelanggan({ _id: insertedId, ...doc }) });
  } catch (e) {
    if (e.code === 11000) return res.status(409).json(DUPLIKAT);
    throw e;
  }
}

export async function update(req, res) {
  const _id = toId(req.params.id);
  if (!_id) throw errorHttp(404, 'Data pelanggan tidak ditemukan');
  const errors = validatePelanggan(req.body);
  if (Object.keys(errors).length) return res.status(400).json({ message: 'Validasi gagal', errors });
  const doc = toDoc(req.body);
  try {
    const r = await pelanggan.updateOne({ _id }, { $set: doc });
    if (!r.matchedCount) throw errorHttp(404, 'Data pelanggan tidak ditemukan');
  } catch (e) {
    if (e.code === 11000) return res.status(409).json(DUPLIKAT);
    throw e;
  }
  res.json({ message: 'Pelanggan diperbarui', data: toPelanggan({ _id, ...doc }) });
}

// Pelanggan yang masih dipakai polis tidak boleh dihapus, supaya polis tidak kehilangan pemiliknya.
export async function remove(req, res) {
  const _id = toId(req.params.id);
  if (_id && await polis.countDocuments({ customer: _id }, { limit: 1 }))
    return res.status(409).json({ message: 'Pelanggan masih dipakai polis. Hapus atau pindahkan polisnya dulu.' });
  const r = _id && await pelanggan.deleteOne({ _id });
  if (!r?.deletedCount) throw errorHttp(404, 'Data pelanggan tidak ditemukan');
  res.json({ message: 'Pelanggan dihapus' });
}
