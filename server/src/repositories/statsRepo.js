import { pool } from '../db.js';
import { STATUSES } from '../validation.js';

export async function getStats() {
  // Start from the list of ALL statuses, so a status with no entries still shows 0.
  const byStatus = await pool.query(
    `SELECT s.status, count(e.id)::int AS count
       FROM unnest($1::text[]) WITH ORDINALITY AS s(status, ord)
       LEFT JOIN entries e ON e.status = s.status
      GROUP BY s.status, s.ord
      ORDER BY s.ord`,
    [STATUSES],
  );
  const byTag = await pool.query(`
    SELECT t.name, count(et.entry_id)::int AS count
      FROM tags t JOIN entry_tags et ON et.tag_id = t.id
     GROUP BY t.name
     ORDER BY count DESC, t.name`);

  const statusCounts = Object.fromEntries(byStatus.rows.map((r) => [r.status, r.count]));
  const total = byStatus.rows.reduce((sum, r) => sum + r.count, 0);
  return { total, by_status: statusCounts, by_tag: byTag.rows };
}
