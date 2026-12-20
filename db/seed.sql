-- seed.sql: sample data for local development.
-- Safe to re-run: it empties the tables first. NEVER run this on real data.
BEGIN;

TRUNCATE entry_tags, entries, tags RESTART IDENTITY;

INSERT INTO tags (name) VALUES
  ('node'), ('postgres'), ('git'), ('vue'), ('cors'), ('npm'), ('ssh'), ('sql');

INSERT INTO entries (title, error_message, context, root_cause, fix, status) VALUES
  ('Port already in use',
   'Error: listen EADDRINUSE: address already in use :::3000',
   'Starting a Node HTTP server',
   'An old server process was still running in another terminal.',
   'Find it with lsof -i :3000 and stop it with kill <PID>.',
   'solved'),
  ('Cannot use import statement outside a module',
   'SyntaxError: Cannot use import statement outside a module',
   'Node.js with ES module syntax',
   'package.json had no "type": "module", so Node treated .js files as CommonJS.',
   'Add "type": "module" to package.json.',
   'solved'),
  ('Password authentication failed',
   'FATAL: password authentication failed for user "app"',
   'Connecting to PostgreSQL from Node with pg',
   'The .env file was not loaded, so the password was undefined.',
   'Start Node with --env-file=.env and log which variables are missing at startup.',
   'recurring'),
  ('Blocked by CORS policy',
   'Access to fetch at http://localhost:3000 from origin http://localhost:5173 has been blocked by CORS policy',
   'Vue dev server calling the API',
   'The API did not send an Access-Control-Allow-Origin header for the Vite origin.',
   'Proxy /api through the Vite dev server, so the browser sees one origin.',
   'solved'),
  ('Relation does not exist',
   'ERROR: relation "entry" does not exist',
   'Running a SELECT in psql',
   'Typo in the table name: the table is called entries.',
   'Use \dt to list tables and check the exact name.',
   'solved'),
  ('Push rejected: non-fast-forward',
   '! [rejected] main -> main (non-fast-forward)',
   'git push after editing on GitHub',
   'The remote had a commit that the local branch did not have.',
   'Run git pull --rebase, then push again.',
   'solved'),
  ('Vue list does not update',
   'No error; the list on screen stays the same after adding an item',
   'Vue 3 Composition API',
   NULL,
   NULL,
   'open'),
  ('Permission denied (publickey)',
   'git@github.com: Permission denied (publickey).',
   'Pushing to GitHub over SSH',
   'The remote URL used github.com instead of the github-personal alias, so the wrong key was offered.',
   'Set the remote to git@github-personal:<user>/<repo>.git.',
   'solved');

-- Link entries to tags by title and tag name (so the ids never need to be guessed).
INSERT INTO entry_tags (entry_id, tag_id)
SELECT e.id, t.id
FROM (VALUES
  ('Port already in use', 'node'),
  ('Cannot use import statement outside a module', 'node'),
  ('Cannot use import statement outside a module', 'npm'),
  ('Password authentication failed', 'postgres'),
  ('Password authentication failed', 'node'),
  ('Blocked by CORS policy', 'cors'),
  ('Blocked by CORS policy', 'vue'),
  ('Relation does not exist', 'postgres'),
  ('Relation does not exist', 'sql'),
  ('Push rejected: non-fast-forward', 'git'),
  ('Vue list does not update', 'vue'),
  ('Permission denied (publickey)', 'git'),
  ('Permission denied (publickey)', 'ssh')
) AS link(title, tag)
JOIN entries e ON e.title = link.title
JOIN tags t    ON t.name  = link.tag;

COMMIT;
