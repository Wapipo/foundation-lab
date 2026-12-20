// Test helpers: rebuild the TEST database and start the app on a random port.
import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { pool } from '../src/db.js';
import { createApp } from '../src/app.js';

const DB_DIR = fileURLToPath(new URL('../../db/', import.meta.url));

// Safety guard: these helpers DROP tables. Never run them on the real database.
function assertTestDatabase() {
  if (!process.env.PGDATABASE?.endsWith('_test')) {
    throw new Error(`Refusing to reset "${process.env.PGDATABASE}": tests need a *_test database`);
  }
}

// Drop everything, run every migration in order, then load the seed data.
export async function resetDatabase() {
  assertTestDatabase();
  await pool.query(`
    DROP TABLE IF EXISTS entry_tags, tags, entries CASCADE;
    DROP FUNCTION IF EXISTS set_updated_at() CASCADE;`);
  const files = (await readdir(path.join(DB_DIR, 'migrations'))).filter((f) => f.endsWith('.sql')).sort();
  for (const file of files) {
    await pool.query(await readFile(path.join(DB_DIR, 'migrations', file), 'utf8'));
  }
  await pool.query(await readFile(path.join(DB_DIR, 'seed.sql'), 'utf8'));
}

// Start the app on port 0 (= any free port) and return its base URL.
export async function startServer() {
  assertTestDatabase();
  const server = createApp({ logRequests: false }).listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address();
  return { server, baseUrl: `http://127.0.0.1:${port}` };
}

export { pool };
