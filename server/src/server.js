// Phase 2: the Express 5 server. (Step 1–2's raw node:http version is in git history.)
import { createApp } from './app.js';
import { pool } from './db.js';

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '127.0.0.1'; // localhost only: not reachable from your Wi-Fi network

const server = createApp().listen(PORT, HOST, () => {
  console.log(`Debug Vault API listening on http://localhost:${PORT}`);
});

// Ctrl+C (SIGINT) or a host stopping the app (SIGTERM): close cleanly.
function shutdown(signal) {
  console.log(`${signal} received, shutting down...`);
  server.close(() => {
    pool.end().then(() => process.exit(0));
  });
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
