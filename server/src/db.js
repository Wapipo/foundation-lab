// One shared connection pool for the whole app.
import pg from 'pg';

const REQUIRED = ['PGHOST', 'PGPORT', 'PGDATABASE', 'PGUSER', 'PGPASSWORD'];
const missing = REQUIRED.filter((name) => !process.env[name]);
if (missing.length > 0) {
  // Fail fast with a clear message instead of a confusing auth error later.
  // Only the NAMES are printed, never the values.
  console.error(`Missing environment variables: ${missing.join(', ')}. Did you create server/.env?`);
  process.exit(1);
}

export const pool = new pg.Pool({
  host: process.env.PGHOST,
  port: Number(process.env.PGPORT),
  database: process.env.PGDATABASE,
  user: process.env.PGUSER,
  password: process.env.PGPASSWORD,
  max: 10, // at most 10 open connections
});

// An idle connection can break (e.g. the DB restarts). Log it instead of crashing.
pool.on('error', (err) => {
  console.error('Unexpected database pool error:', err.message);
});
