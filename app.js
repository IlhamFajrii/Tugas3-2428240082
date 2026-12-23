import express from 'express';
import cors from 'cors';
import { security } from './middlewares/security.js';
import { logger } from './middlewares/logger.js';
import { notFoundHandler, errorHandler } from './middlewares/errorHandler.js';
import docsRoutes from './routes/docsRoutes.js';
import authRoutes from './routes/authRoutes.js';
import jenisRoutes from './routes/jenisRoutes.js';
import pelangganRoutes from './routes/pelangganRoutes.js';
import polisRoutes from './routes/polisRoutes.js';

export const app = express();

// ---------- Middleware global ----------
app.disable('x-powered-by');
app.use(logger);
// Sebelum security: halaman dokumentasi harus bisa dibuka dari link di situs lain.
app.use(docsRoutes);
app.use(security);
// CORS: origin spesifik, bukan wildcard. Pisahkan beberapa origin dengan koma.
app.use(cors({ origin: (process.env.CORS_ORIGIN || 'http://localhost:5173').split(',') }));
app.use(express.json({ limit: '10kb' }));

// ---------- Route per modul ----------
app.use('/api/auth', authRoutes);
app.use('/api/jenis', jenisRoutes);
app.use('/api/pelanggan', pelangganRoutes);
app.use('/api/polis', polisRoutes);

// ---------- 404 dan error handler (paling bawah) ----------
app.use(notFoundHandler);
app.use(errorHandler);

// Entry untuk Vercel (Express zero-config); server.js tetap dipakai saat lokal.
export default app;
