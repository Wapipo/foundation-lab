// API tests: real HTTP requests against the app, backed by debug_vault_test.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { resetDatabase, startServer, pool } from './helpers.js';

let server;
let baseUrl;

before(async () => {
  await resetDatabase(); // 8 seeded entries, 8 tags
  ({ server, baseUrl } = await startServer());
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await pool.end();
});

// Small fetch wrapper: returns { status, headers, body }.
async function api(method, path, body, headers = {}) {
  const res = await fetch(baseUrl + path, {
    method,
    headers: body !== undefined ? { 'Content-Type': 'application/json', ...headers } : headers,
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, headers: res.headers, body: text ? JSON.parse(text) : null };
}

test('GET /api/health is ok and sends security headers', async () => {
  const res = await api('GET', '/api/health');
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { status: 'ok', database: 'up' });
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(res.headers.get('x-powered-by'), null);
});

test('GET /api/entries lists seeded entries with meta', async () => {
  const res = await api('GET', '/api/entries');
  assert.equal(res.status, 200);
  assert.equal(res.body.data.length, 8);
  assert.deepEqual(res.body.meta, { total: 8, page: 1, limit: 20, pages: 1 });
  assert.ok(Array.isArray(res.body.data[0].tags));
});

test('pagination splits results', async () => {
  const page1 = await api('GET', '/api/entries?limit=3&page=1');
  const page3 = await api('GET', '/api/entries?limit=3&page=3');
  assert.equal(page1.body.data.length, 3);
  assert.equal(page3.body.data.length, 2);
  assert.equal(page1.body.meta.pages, 3);
});

test('filter by tag, status and full-text search', async () => {
  const byTag = await api('GET', '/api/entries?tag=node');
  assert.equal(byTag.body.meta.total, 3);
  assert.ok(byTag.body.data.every((e) => e.tags.includes('node')));

  const open = await api('GET', '/api/entries?status=open');
  assert.ok(open.body.data.every((e) => e.status === 'open'));

  const search = await api('GET', '/api/entries?q=' + encodeURIComponent('ports using'));
  assert.equal(search.status, 200);
  assert.ok(search.body.data.some((e) => e.title === 'Port already in use'));
});

test('a search with SQL in it is just text (parameterised queries)', async () => {
  const res = await api('GET', '/api/entries?q=' + encodeURIComponent("'; DROP TABLE entries; --"));
  assert.equal(res.status, 200);
  const count = await pool.query('SELECT count(*)::int AS n FROM entries');
  assert.equal(count.rows[0].n, 8);
});

test('bad list params give 400 with details', async () => {
  const res = await api('GET', '/api/entries?status=closed&sort=x');
  assert.equal(res.status, 400);
  assert.equal(res.body.error.code, 'VALIDATION_ERROR');
  assert.equal(res.body.error.details.length, 2);
});

test('full CRUD lifecycle', async () => {
  // Create
  const created = await api('POST', '/api/entries', {
    title: 'Test entry',
    error_message: 'Something broke',
    tags: ['Testing', 'node'],
  });
  assert.equal(created.status, 201);
  const { id } = created.body.data;
  assert.equal(created.headers.get('location'), `/api/entries/${id}`);
  assert.equal(created.body.data.status, 'open');
  assert.deepEqual(created.body.data.tags, ['node', 'testing']);

  // Read
  const read = await api('GET', `/api/entries/${id}`);
  assert.equal(read.status, 200);
  assert.equal(read.body.data.title, 'Test entry');

  // Update fields + replace tags; updated_at moves
  const patched = await api('PATCH', `/api/entries/${id}`, {
    status: 'solved',
    fix: 'Turned it off and on',
    tags: ['testing'],
  });
  assert.equal(patched.status, 200);
  assert.equal(patched.body.data.status, 'solved');
  assert.deepEqual(patched.body.data.tags, ['testing']);
  assert.ok(new Date(patched.body.data.updated_at) >= new Date(created.body.data.updated_at));

  // Delete, then it is gone
  assert.equal((await api('DELETE', `/api/entries/${id}`)).status, 204);
  assert.equal((await api('GET', `/api/entries/${id}`)).status, 404);
  assert.equal((await api('DELETE', `/api/entries/${id}`)).status, 404);
});

test('POST validation, unknown fields, bad JSON, wrong content type', async () => {
  const invalid = await api('POST', '/api/entries', { title: '', isAdmin: true });
  assert.equal(invalid.status, 400);
  assert.ok(invalid.body.error.details.some((d) => d.field === 'isAdmin'));

  const badJson = await api('POST', '/api/entries', '{"title": ');
  assert.equal(badJson.status, 400);
  assert.equal(badJson.body.error.code, 'INVALID_JSON');

  const form = await fetch(baseUrl + '/api/entries', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'title=x',
  });
  assert.equal(form.status, 415);
});

test('oversized body gets 413', async () => {
  const res = await api('POST', '/api/entries', { title: 'x', error_message: 'y'.repeat(200_000) });
  assert.equal(res.status, 413);
});

test('bad ids and unknown routes', async () => {
  assert.equal((await api('GET', '/api/entries/abc')).status, 400);
  assert.equal((await api('GET', '/api/entries/999999')).status, 404);
  assert.equal((await api('PATCH', '/api/entries/999999', { status: 'open' })).status, 404);
  const nope = await api('GET', '/api/nope');
  assert.equal(nope.status, 404);
  assert.equal(nope.body.error.code, 'NOT_FOUND');
});

test('GET /api/tags and /api/stats', async () => {
  const tags = await api('GET', '/api/tags');
  assert.equal(tags.status, 200);
  assert.deepEqual(tags.body.data[0], { name: 'node', entry_count: 3 });

  const stats = await api('GET', '/api/stats');
  assert.equal(stats.status, 200);
  const { total, by_status } = stats.body.data;
  assert.equal(total, by_status.open + by_status.solved + by_status.recurring);
});
