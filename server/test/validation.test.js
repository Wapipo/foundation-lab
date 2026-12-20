// Unit tests: pure functions, no database or server needed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseId, validateEntry, validateListQuery } from '../src/validation.js';

test('parseId accepts positive integers only', () => {
  assert.equal(parseId('42'), 42);
  for (const bad of ['0', '-1', 'abc', '1.5', '1 OR 1=1', '0012', '']) {
    assert.throws(() => parseId(bad), { status: 400 }, `should reject "${bad}"`);
  }
});

test('validateEntry trims text, lowercases and de-duplicates tags', () => {
  const out = validateEntry({
    title: '  Port in use  ',
    error_message: 'EADDRINUSE',
    context: '   ',
    tags: ['Node', 'node', ' NPM '],
  });
  assert.equal(out.title, 'Port in use');
  assert.equal(out.context, null); // blank optional text becomes null
  assert.deepEqual(out.tags, ['node', 'npm']);
});

test('validateEntry reports every problem at once', () => {
  try {
    validateEntry({ title: '', status: 'done', hacker: true });
    assert.fail('should have thrown');
  } catch (err) {
    assert.equal(err.status, 400);
    const fields = err.details.map((d) => d.field).sort();
    assert.deepEqual(fields, ['error_message', 'hacker', 'status', 'title']);
  }
});

test('validateEntry partial mode (PATCH)', () => {
  assert.deepEqual(validateEntry({ status: 'solved' }, { partial: true }), { status: 'solved' });
  assert.throws(() => validateEntry({}, { partial: true }), { status: 400 });
  assert.throws(() => validateEntry({ title: null }, { partial: true }), { status: 400 });
});

test('validateEntry rejects bad tags and non-object bodies', () => {
  assert.throws(() => validateEntry({ title: 'a', error_message: 'b', tags: 'node' }), { status: 400 });
  assert.throws(() => validateEntry({ title: 'a', error_message: 'b', tags: ['has space'] }), { status: 400 });
  assert.throws(() => validateEntry([1, 2]), { status: 400 });
  assert.throws(() => validateEntry(null), { status: 400 });
});

test('validateListQuery defaults, caps limit, ignores empty values', () => {
  assert.deepEqual(validateListQuery({}), { limit: 20, page: 1 });
  assert.equal(validateListQuery({ limit: '500' }).limit, 100);
  assert.deepEqual(validateListQuery({ q: '', tag: 'NODE' }), { limit: 20, page: 1, tag: 'node' });
});

test('validateListQuery rejects unknown and malformed params', () => {
  assert.throws(() => validateListQuery({ sort: 'x' }), { status: 400 });
  assert.throws(() => validateListQuery({ page: '0' }), { status: 400 });
  assert.throws(() => validateListQuery({ limit: 'ten' }), { status: 400 });
  assert.throws(() => validateListQuery({ status: 'closed' }), { status: 400 });
  assert.throws(() => validateListQuery({ tag: ['a', 'b'] }), { status: 400 });
});
