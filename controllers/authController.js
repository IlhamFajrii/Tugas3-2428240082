import jwt from 'jsonwebtoken';
import { users, hashPassword, checkPassword } from '../db.js';
import { SECRET } from '../middlewares/auth.js';
import { EMAIL_RE, str } from '../utils/validate.js';

export async function register(req, res) {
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
}

export async function login(req, res) {
  const email = str(req.body.email).toLowerCase();
  const user = await users.findOne({ email });
  if (!user || typeof req.body.password !== 'string' || !checkPassword(req.body.password, user.password))
    return res.status(401).json({ message: 'Email atau password salah' });
  const payload = { id: String(user._id), nama: user.nama, email: user.email, role: user.role };
  res.json({ token: jwt.sign(payload, SECRET, { expiresIn: process.env.JWT_EXPIRES || '1d' }), user: payload });
}

export const me = (req, res) => res.json({ user: req.user });
