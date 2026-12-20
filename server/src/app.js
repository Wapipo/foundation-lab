// Builds the Express app. server.js starts it; tests import it directly.
import express from 'express';
import { pool } from './db.js';
import { entriesRouter } from './routes/entries.js';
import { listTagsWithCounts } from './repositories/tagsRepo.js';
import { getStats } from './repositories/statsRepo.js';
import { HttpError } from './errors.js';
import { securityHeaders, cors, requireJson } from './middleware/security.js';

export function createApp({ logRequests = true } = {}) {
  const app = express();
  app.disable('x-powered-by'); // don't advertise "Express"
  app.set('query parser', 'simple'); // ?a[b]=1 stays a plain string, no nested objects

  const allowedOrigins = (process.env.CORS_ORIGINS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  // Log method, path, status and time. Never bodies (they can contain secrets).
  if (logRequests) {
    app.use((req, res, next) => {
      const start = process.hrtime.bigint();
      res.on('finish', () => {
        const ms = Number(process.hrtime.bigint() - start) / 1e6;
        console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${ms.toFixed(1)}ms`);
      });
      next();
    });
  }

  app.use(securityHeaders);
  app.use(cors(allowedOrigins));
  app.use(requireJson);
  app.use(express.json({ limit: '100kb' })); // bigger bodies get 413

  app.get('/api/health', async (req, res) => {
    try {
      await pool.query('SELECT 1');
      res.json({ status: 'ok', database: 'up' });
    } catch (err) {
      console.error('Health check failed:', err.message);
      res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database is not reachable' } });
    }
  });

  app.use('/api/entries', entriesRouter);
  app.get('/api/tags', async (req, res) => res.json({ data: await listTagsWithCounts() }));
  app.get('/api/stats', async (req, res) => res.json({ data: await getStats() }));

  // No route matched.
  app.use((req, res) => {
    res.status(404).json({
      error: { code: 'NOT_FOUND', message: `No route for ${req.method} ${req.path}` },
    });
  });

  // Central error handler (Express 5 sends rejected async handlers here too).
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    const send = (status, code, message, details) =>
      res.status(status).json({ error: { code, message, ...(details && { details }) } });

    if (err instanceof HttpError) return send(err.status, err.code, err.message, err.details);
    if (err.type === 'entity.parse.failed') return send(400, 'INVALID_JSON', 'Request body is not valid JSON');
    if (err.type === 'entity.too.large') return send(413, 'PAYLOAD_TOO_LARGE', 'Request body is too large');
    if (err.code === '23505') return send(409, 'CONFLICT', 'That value already exists'); // unique violation

    // Anything else is our bug: log it, but never leak stack or SQL to the client.
    console.error('Unhandled error:', err);
    send(500, 'INTERNAL_ERROR', 'Something went wrong');
  });

  return app;
}
