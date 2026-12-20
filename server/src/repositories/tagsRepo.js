import { pool } from '../db.js';

// LEFT JOIN keeps tags with zero entries (count = 0) in the list.
export async function listTagsWithCounts() {
  const { rows } = await pool.query(`
    SELECT t.name, count(et.entry_id)::int AS entry_count
      FROM tags t
      LEFT JOIN entry_tags et ON et.tag_id = t.id
     GROUP BY t.id, t.name
     ORDER BY entry_count DESC, t.name`);
  return rows;
}
