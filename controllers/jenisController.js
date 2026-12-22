import { jenisAsuransi } from '../db.js';
import { str } from '../utils/validate.js';

const toJenis = ({ _id, nama }) => ({ id: String(_id), nama });

export async function getAll(req, res) {
  // Urut _id: jenis bawaan dulu, lalu tambahan sesuai urutan dibuat.
  const rows = await jenisAsuransi.find().sort({ _id: 1 }).toArray();
  res.json({ data: rows.map(toJenis) });
}

export async function create(req, res) {
  const nama = str(req.body.nama).toLowerCase().replace(/\s+/g, ' ');
  if (nama.length < 3 || nama.length > 30 || !/^[a-z]+([ -][a-z]+)*$/.test(nama))
    return res.status(400).json({ message: 'Validasi gagal', errors: { nama: 'Nama jenis 3-30 huruf' } });
  try {
    const { insertedId } = await jenisAsuransi.insertOne({ nama });
    res.status(201).json({ message: 'Jenis asuransi tersimpan', data: toJenis({ _id: insertedId, nama }) });
  } catch (e) {
    if (e.code === 11000) return res.status(409).json({ message: 'Jenis asuransi sudah ada', errors: { nama: 'Jenis asuransi sudah ada' } });
    throw e;
  }
}
