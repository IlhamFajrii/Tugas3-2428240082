// Header keamanan pendamping (modern-web-guidance: security). API hanya JSON, jadi aman diketatkan.
export function security(req, res, next) {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
    'X-Frame-Options': 'DENY',
    'Cross-Origin-Resource-Policy': 'same-site',
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Permissions-Policy': 'camera=(), geolocation=(), microphone=()',
    Vary: 'Origin, Sec-Fetch-Dest, Sec-Fetch-Mode, Sec-Fetch-Site',
  });
  // Fetch Metadata: tolak request lintas situs sebelum auth (browser lama tanpa header tetap lolos).
  const site = req.get('Sec-Fetch-Site');
  if (site && !['same-origin', 'same-site', 'none'].includes(site)) return res.status(403).json({ message: 'Request lintas situs ditolak' });
  next();
}
