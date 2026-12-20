// Small, hand-written security middleware (no helmet/cors packages needed).
import { HttpError } from '../errors.js';

// Headers that make browsers treat our JSON responses safely.
export function securityHeaders(req, res, next) {
  res.set({
    'X-Content-Type-Options': 'nosniff', // never guess a different content type
    'X-Frame-Options': 'DENY', // cannot be put in an <iframe> (clickjacking)
    'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'", // API returns data, never pages
    'Referrer-Policy': 'no-referrer',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'Cache-Control': 'no-store', // personal data should not sit in caches
  });
  next();
}

// CORS: only origins listed in CORS_ORIGINS (comma-separated) may call the API
// from a browser. In development the Vite proxy means no CORS is needed at all,
// so the default is "nobody".
export function cors(allowedOrigins) {
  return (req, res, next) => {
    const origin = req.get('Origin');
    if (origin && allowedOrigins.includes(origin)) {
      res.set({
        'Access-Control-Allow-Origin': origin,
        Vary: 'Origin',
        'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Max-Age': '600',
      });
      if (req.method === 'OPTIONS') return res.status(204).end();
    }
    next();
  };
}

// POST/PATCH must send JSON. Stops form posts and other surprises.
export function requireJson(req, res, next) {
  if (['POST', 'PATCH', 'PUT'].includes(req.method) && !req.is('application/json')) {
    return next(new HttpError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Content-Type must be application/json'));
  }
  next();
}
