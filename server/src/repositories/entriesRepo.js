// All SQL for entries lives here. Repositories never see req or res.
// Every user value goes in as $1, $2, ... — never glued into the SQL text.
import { pool } from '../db.js';

// Tags for one entry, as a sorted text array (empty array if none).
const TAGS_SUBQUERY = `
  COALESCE(
    (SELECT array_agg(t.name ORDER BY t.name)
       FROM entry_tags et JOIN tags t ON t.id = et.tag_id
      WHERE et.entry_id = e.id),
    '{}'
  ) AS tags`;

const ENTRY_COLUMNS = `
  e.id, e.title, e.error_message, e.context, e.root_cause, e.fix,
  e.status, e.created_at, e.updated_at, ${TAGS_SUBQUERY}`;

// Column names come from THIS fixed list, never from the request.
const UPDATABLE = ['title', 'error_message', 'context', 'root_cause', 'fix', 'status'];

export async function listEntries({ q, tag, status, limit, page }) {
  const where = [];
  const params = [];
  const add = (value) => {
    params.push(value);
    return `$${params.length}`;
  };

  if (q) where.push(`e.search @@ websearch_to_tsquery('english', ${add(q)})`);
  if (status) where.push(`e.status = ${add(status)}`);
  if (tag) {
    where.push(`EXISTS (
      SELECT 1 FROM entry_tags et JOIN tags t ON t.id = et.tag_id
       WHERE et.entry_id = e.id AND t.name = ${add(tag)})`);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  // With a search, best matches first; otherwise newest first.
  const orderSql = q
    ? `ORDER BY ts_rank(e.search, websearch_to_tsquery('english', $1)) DESC, e.created_at DESC, e.id DESC`
    : `ORDER BY e.created_at DESC, e.id DESC`;

  const countResult = await pool.query(`SELECT count(*)::int AS total FROM entries e ${whereSql}`, params);

  const limitParam = add(limit);
  const offsetParam = add((page - 1) * limit);
  const rows = await pool.query(
    `SELECT ${ENTRY_COLUMNS} FROM entries e ${whereSql} ${orderSql}
      LIMIT ${limitParam} OFFSET ${offsetParam}`,
    params,
  );

  return { rows: rows.rows, total: countResult.rows[0].total };
}

export async function getEntry(id, client = pool) {
  const { rows } = await client.query(`SELECT ${ENTRY_COLUMNS} FROM entries e WHERE e.id = $1`, [id]);
  return rows[0] ?? null;
}

// Create missing tags (upsert) and link them to the entry. Runs inside a transaction.
async function linkTags(client, entryId, tags) {
  if (tags.length === 0) return;
  await client.query(
    `INSERT INTO tags (name) SELECT unnest($1::text[]) ON CONFLICT (name) DO NOTHING`,
    [tags],
  );
  await client.query(
    `INSERT INTO entry_tags (entry_id, tag_id)
     SELECT $1, id FROM tags WHERE name = ANY($2::text[])
     ON CONFLICT DO NOTHING`,
    [entryId, tags],
  );
}

// Runs fn(client) inside BEGIN/COMMIT; any error rolls everything back.
async function inTransaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release(); // always give the connection back to the pool
  }
}

export function createEntry(data) {
  return inTransaction(async (client) => {
    const { rows } = await client.query(
      `INSERT INTO entries (title, error_message, context, root_cause, fix, status)
       VALUES ($1, $2, $3, $4, $5, COALESCE($6, 'open'))
       RETURNING id`,
      [data.title, data.error_message, data.context ?? null, data.root_cause ?? null,
        data.fix ?? null, data.status ?? null],
    );
    const id = rows[0].id;
    await linkTags(client, id, data.tags ?? []);
    return getEntry(id, client);
  });
}

// Returns the updated entry, or null if the id does not exist.
export function updateEntry(id, data) {
  return inTransaction(async (client) => {
    const sets = [];
    const params = [id];
    for (const column of UPDATABLE) {
      if (data[column] !== undefined) {
        params.push(data[column]);
        sets.push(`${column} = $${params.length}`);
      }
    }
    // Only tags changed? Still touch the row so updated_at moves and we learn if it exists.
    if (sets.length === 0) sets.push('updated_at = now()');

    const result = await client.query(
      `UPDATE entries SET ${sets.join(', ')} WHERE id = $1 RETURNING id`,
      params,
    );
    if (result.rowCount === 0) return null;

    if (data.tags !== undefined) {
      await client.query('DELETE FROM entry_tags WHERE entry_id = $1', [id]);
      await linkTags(client, id, data.tags);
    }
    return getEntry(id, client);
  });
}

// true if a row was deleted. entry_tags rows go too (ON DELETE CASCADE).
export async function deleteEntry(id) {
  const { rowCount } = await pool.query('DELETE FROM entries WHERE id = $1', [id]);
  return rowCount > 0;
}
