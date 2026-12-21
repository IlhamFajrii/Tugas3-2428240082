export function errorHttp(status, message) {
  return Object.assign(new Error(message), { status });
}

export const notFoundHandler = (req, res) =>
  res.status(404).json({ message: `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan` });

// Express 5 meneruskan error dari handler async ke sini.
export function errorHandler(err, req, res, next) {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ message: 'Format JSON tidak valid' });
  if (err.type === 'entity.too.large') return res.status(413).json({ message: 'Body request terlalu besar (maks 10kb)' });
  const status = err.status || 500;
  if (status === 500) console.error(err);
  res.status(status).json({ message: status === 500 ? 'Server error' : err.message });
}
