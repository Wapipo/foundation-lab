// Hand-written validation. Every function either returns clean data or
// throws a 400 HttpError listing EVERY problem, not just the first one.
import { badRequest } from './errors.js';

export const STATUSES = ['open', 'solved', 'recurring'];
const TAG_PATTERN = /^[a-z0-9][a-z0-9.+#_-]{0,49}$/; // matches tags.name rules (lowercase, max 50)
const MAX_TAGS = 10;
const MAX_TEXT = 10_000;

const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

// ---------- ids ----------
// Only plain positive integers; this also blocks "1 OR 1=1"-style input early.
export function parseId(raw) {
  if (!/^[1-9]\d{0,14}$/.test(raw)) {
    throw badRequest('id must be a positive integer', [{ field: 'id', message: 'invalid id' }]);
  }
  return Number(raw);
}

// ---------- entry body (POST and PATCH) ----------
const ENTRY_FIELDS = ['title', 'error_message', 'context', 'root_cause', 'fix', 'status', 'tags'];

function checkText(errors, out, body, field, { required, max }) {
  const value = body[field];
  if (value === undefined) {
    if (required) errors.push({ field, message: 'is required' });
    return;
  }
  if (value === null && !required) {
    out[field] = null; // optional fields may be cleared
    return;
  }
  if (typeof value !== 'string') {
    errors.push({ field, message: 'must be a string' });
    return;
  }
  const trimmed = value.trim();
  if (required && trimmed.length === 0) errors.push({ field, message: 'must not be empty' });
  else if (trimmed.length > max) errors.push({ field, message: `must be at most ${max} characters` });
  else out[field] = trimmed === '' ? null : trimmed;
}

export function normalizeTags(errors, value) {
  if (!Array.isArray(value)) {
    errors.push({ field: 'tags', message: 'must be an array of strings' });
    return undefined;
  }
  if (value.length > MAX_TAGS) {
    errors.push({ field: 'tags', message: `at most ${MAX_TAGS} tags` });
    return undefined;
  }
  const clean = new Set();
  for (const tag of value) {
    const name = typeof tag === 'string' ? tag.trim().toLowerCase() : '';
    if (!TAG_PATTERN.test(name)) {
      errors.push({ field: 'tags', message: `invalid tag "${String(tag).slice(0, 60)}"` });
      return undefined;
    }
    clean.add(name); // Set removes duplicates
  }
  return [...clean];
}

// partial = true for PATCH (every field optional, but at least one needed)
export function validateEntry(body, { partial = false } = {}) {
  if (!isPlainObject(body)) throw badRequest('Request body must be a JSON object');

  const errors = [];
  for (const key of Object.keys(body)) {
    if (!ENTRY_FIELDS.includes(key)) errors.push({ field: key, message: 'unknown field' });
  }
  if (partial && Object.keys(body).length === 0) {
    throw badRequest('Send at least one field to update');
  }

  const out = {};
  checkText(errors, out, body, 'title', { required: !partial, max: 200 });
  checkText(errors, out, body, 'error_message', { required: !partial, max: MAX_TEXT });
  for (const f of ['context', 'root_cause', 'fix']) {
    checkText(errors, out, body, f, { required: false, max: MAX_TEXT });
  }
  // In PATCH, "required" fields may be omitted but not set to null.
  if (partial) {
    for (const f of ['title', 'error_message']) {
      if (body[f] === null) errors.push({ field: f, message: 'cannot be null' });
    }
  }

  if (body.status !== undefined) {
    if (STATUSES.includes(body.status)) out.status = body.status;
    else errors.push({ field: 'status', message: `must be one of: ${STATUSES.join(', ')}` });
  }

  if (body.tags !== undefined) {
    const tags = normalizeTags(errors, body.tags);
    if (tags) out.tags = tags;
  }

  if (errors.length > 0) throw badRequest('Invalid entry', errors);
  return out;
}

// ---------- list query (?q=&tag=&status=&page=&limit=) ----------
const LIST_PARAMS = ['q', 'tag', 'status', 'page', 'limit'];

function parseIntParam(errors, raw, field, { min, max, fallback }) {
  if (raw === undefined) return fallback;
  if (!/^\d{1,6}$/.test(raw)) {
    errors.push({ field, message: 'must be a whole number' });
    return fallback;
  }
  const n = Number(raw);
  if (n < min) {
    errors.push({ field, message: `must be at least ${min}` });
    return fallback;
  }
  return Math.min(n, max); // limit is capped, not rejected
}

export function validateListQuery(query) {
  const errors = [];
  const raw = {};
  for (const [key, value] of Object.entries(query)) {
    if (!LIST_PARAMS.includes(key)) {
      errors.push({ field: key, message: 'unknown query parameter' });
      continue;
    }
    if (typeof value !== 'string') {
      errors.push({ field: key, message: 'must appear only once' }); // ?tag=a&tag=b
      continue;
    }
    if (value.trim() !== '') raw[key] = value.trim(); // empty = not set
  }

  const out = {
    limit: parseIntParam(errors, raw.limit, 'limit', { min: 1, max: 100, fallback: 20 }),
    page: parseIntParam(errors, raw.page, 'page', { min: 1, max: 100_000, fallback: 1 }),
  };
  if (raw.q !== undefined) {
    if (raw.q.length > 200) errors.push({ field: 'q', message: 'must be at most 200 characters' });
    else out.q = raw.q;
  }
  if (raw.status !== undefined) {
    if (STATUSES.includes(raw.status)) out.status = raw.status;
    else errors.push({ field: 'status', message: `must be one of: ${STATUSES.join(', ')}` });
  }
  if (raw.tag !== undefined) {
    const tag = raw.tag.toLowerCase();
    if (TAG_PATTERN.test(tag)) out.tag = tag;
    else errors.push({ field: 'tag', message: 'invalid tag' });
  }

  if (errors.length > 0) throw badRequest('Invalid query parameters', errors);
  return out;
}
