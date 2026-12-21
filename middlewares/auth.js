import jwt from 'jsonwebtoken';

export const SECRET = process.env.JWT_SECRET;
if (!SECRET) throw new Error('JWT_SECRET belum di-set di .env');

export function auth(req, res, next) {
  const token = req.headers.authorization?.replace(/^Bearer /, '');
  if (!token) return res.status(401).json({ message: 'Token tidak ada, silakan login' });
  try {
    req.user = jwt.verify(token, SECRET);
    next();
  } catch {
    res.status(401).json({ message: 'Token tidak valid atau kedaluwarsa' });
  }
}

export const adminOnly = (req, res, next) =>
  req.user.role === 'admin' ? next() : res.status(403).json({ message: 'Hanya admin yang boleh' });
