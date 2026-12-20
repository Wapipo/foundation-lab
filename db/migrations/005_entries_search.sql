-- 005: full-text search on entries
-- A generated column: Postgres rebuilds it automatically whenever the row changes.
-- Weights rank matches: A (title) > B (error_message) > C (root_cause, fix).
ALTER TABLE entries
  ADD COLUMN search tsvector
  GENERATED ALWAYS AS (
    setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(error_message, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(root_cause, '') || ' ' || coalesce(fix, '')), 'C')
  ) STORED;

-- GIN index: makes searching the tsvector fast.
CREATE INDEX entries_search_idx ON entries USING GIN (search);
