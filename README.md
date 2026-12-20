# Debug Vault

A personal, localhost-only log of bugs I have hit and how I fixed them.
Node.js + Express 5 + PostgreSQL (raw SQL with `pg`) + Vue 3 + Vite.

## Run it

Needs: Node 22+, the Homebrew `postgresql@18` cluster on port 5433, and `server/.env`
(copy `server/.env.example` and fill in the password; never commit `.env`).

```bash
brew services start postgresql@18
cd server && npm install && npm run dev      # API on http://localhost:3000
cd client && npm install && npm run dev      # app on http://localhost:5173
```

## Database

Migrations are numbered SQL files in `db/migrations`, run in order with psql
(`\i db/migrations/001_entries.sql` ...). `db/seed.sql` resets the data to 8 sample entries.

## Tests

```bash
cd server && npm test
```

Runs unit and API tests with `node:test` against a separate `debug_vault_test`
database, which is rebuilt from the migrations on every run. The test helpers refuse to
run against any database whose name does not end in `_test`.

API contract tests with the Postman CLI (start a server first):

```bash
postman collection run postman/debug-vault.postman_collection.json --env-var baseUrl=http://localhost:3000
```

The collection creates one entry and deletes it again.

## API

| Method | Path | Notes |
|---|---|---|
| GET | /api/health | 200, or 503 if the DB is down |
| GET | /api/entries | `q`, `tag`, `status`, `page`, `limit` (default 20, max 100) → `{ data, meta }` |
| GET | /api/entries/:id | entry with tags; 400 bad id, 404 |
| POST | /api/entries | 201 + `Location`; 400 validation |
| PATCH | /api/entries/:id | partial update; `tags` replaces the tag list |
| DELETE | /api/entries/:id | 204; 404 |
| GET | /api/tags | tags with entry counts |
| GET | /api/stats | totals by status and tag |

Every error is `{ "error": { "code", "message", "details?" } }`.

## Security notes

- All SQL is parameterised; column names come from a fixed allow-list.
- Hand-written validation rejects unknown fields and query params.
- JSON only (415 otherwise), 100 kb body limit (413), no stack traces in responses.
- Security headers on every response; `X-Powered-By` removed; CORS closed by default.
- API listens on 127.0.0.1 only. The app role `debug_vault_app` is not a superuser.
- Vue renders all user text with `{{ }}` (escaped); `v-html` is never used.
