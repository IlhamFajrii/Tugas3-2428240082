import { pelanggan, polis, toId } from '../db.js';
import { errorHttp } from '../middlewares/errorHandler.js';
import { angkaAman, escapeRe, isDate, num, str } from '../utils/validate.js';
import { toPelanggan } from './pelangganController.js';

const JENIS = ['kesehatan', 'jiwa', 'kendaraan', 'properti', 'perjalanan'];
const LIMIT_DEFAULT = 10;
const LIMIT_MAKS = 50;
const FIELD_SORT = ['nomorPolis', 'jenis', 'premiBulanan', 'tanggalMulai', 'createdAt'];

const toPolis = ({ _id, customer, ...r }) => ({ id: String(_id), ...r, customer: customer ? toPelanggan(customer) : null });
// Polis + data pelanggan (customer) dari collection pelanggan; match setelah $lookup supaya bisa cari nama pelanggan.
const lookupPolis = (match) => [
  { $lookup: { from: 'pelanggan', localField: 'customer', foreignField: '_id', as: 'customer' } },
  { $set: { customer: { $first: '$customer' } } },
  { $match: match },
];
const findOnePolis = async (_id) => (await polis.aggregate(lookupPolis({ _id })).toArray())[0];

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

// GET /api/polis?q=&jenis=&page=&limit=&sort=  (publik)
export async function getAll(req, res) {
  const q = { $regex: escapeRe(str(req.query.q)), $options: 'i' };
  const match = { $or: [{ nomorPolis: q }, { 'customer.nama': q }, { jenis: q }] };
  if (req.query.jenis) match.jenis = str(String(req.query.jenis)).toLowerCase();

  const page = angkaAman(req.query.page, 1, 1, Number.MAX_SAFE_INTEGER);
  const limit = angkaAman(req.query.limit, LIMIT_DEFAULT, 1, LIMIT_MAKS);

  // ?sort=premiBulanan (naik) atau ?sort=-premiBulanan (turun). Bawaan: terbaru dulu.
  const sortParam = String(req.query.sort || '-createdAt');
  const arah = sortParam.startsWith('-') ? -1 : 1;
  const sortField = sortParam.replace(/^-/, '');
  if (!FIELD_SORT.includes(sortField)) throw errorHttp(400, `sort hanya boleh: ${FIELD_SORT.join(', ')}`);
  // Tidak ada field createdAt: waktu dibuat sudah tersimpan di ObjectId _id.
  const sort = sortField === 'createdAt' ? { _id: arah } : { [sortField]: arah, _id: -1 };

  const [{ data, total }] = await polis.aggregate([
    ...lookupPolis(match),
    { $sort: sort },
    { $facet: { data: [{ $skip: (page - 1) * limit }, { $limit: limit }], total: [{ $count: 'n' }] } },
  ]).toArray();
  const n = total[0]?.n ?? 0;
  res.json({ data: data.map(toPolis), page, limit, total: n, totalPages: Math.ceil(n / limit) });
}

export async function getById(req, res) {
  const _id = toId(req.params.id);
  const row = _id && await findOnePolis(_id);
  if (!row) throw errorHttp(404, 'Data polis tidak ditemukan');
  res.json({ data: toPolis(row) });
}

async function save(req, res, id) {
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
      if (!r?.matchedCount) throw errorHttp(404, 'Data polis tidak ditemukan');
    } else {
      id = (await polis.insertOne(doc)).insertedId;
    }
  } catch (e) {
    if (e.code === 11000) return res.status(409).json({ message: 'Nomor polis sudah terdaftar', errors: { nomorPolis: 'Nomor polis sudah terdaftar' } });
    throw e;
  }
  res.status(req.method === 'POST' ? 201 : 200).json({ message: 'Data polis tersimpan', data: toPolis(await findOnePolis(id)) });
}

export const create = (req, res) => save(req, res);
export const update = (req, res) => save(req, res, req.params.id);

export async function remove(req, res) {
  const _id = toId(req.params.id);
  const r = _id && await polis.deleteOne({ _id });
  if (!r?.deletedCount) throw errorHttp(404, 'Data polis tidak ditemukan');
  res.json({ message: 'Data polis dihapus' });
}
