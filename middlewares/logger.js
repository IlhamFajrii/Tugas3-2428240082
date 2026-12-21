// Satu baris per request setelah selesai, lengkap dengan status dan durasi.
export function logger(req, res, next) {
  const mulai = Date.now();
  res.on('finish', () => console.log(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now() - mulai}ms`));
  next();
}
