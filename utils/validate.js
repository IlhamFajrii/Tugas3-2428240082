// Helper validasi bersama untuk semua controller.
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const str = (v) => (typeof v === 'string' ? v.trim() : '');
// String hanya digit: "350.000" (format Indonesia) jangan sampai terbaca 350.
export const num = (v) => (typeof v === 'number' ? v : /^\d+$/.test(str(v)) ? Number(str(v)) : NaN);
// Tanggal kalender YYYY-MM-DD; round-trip menolak tanggal yang digulirkan Date, mis. 2026-02-30.
export const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v;
export const telp = (v) => str(v).replace(/[\s-]/g, '');
export const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Bilangan bulat dari query string, dijepit ke [min, maks].
export function angkaAman(nilai, bawaan, min, maks) {
  const n = parseInt(nilai, 10);
  return Number.isNaN(n) ? bawaan : Math.min(Math.max(n, min), maks);
}
