-- 003: entry_tags — links entries to tags (many-to-many)
CREATE TABLE entry_tags (
  entry_id  BIGINT NOT NULL REFERENCES entries (id) ON DELETE CASCADE,
  tag_id    BIGINT NOT NULL REFERENCES tags (id) ON DELETE RESTRICT,
  PRIMARY KEY (entry_id, tag_id)
);

-- The primary key already makes "tags of an entry" fast (entry_id comes first).
-- This index makes the reverse, "entries with a tag", fast too.
CREATE INDEX entry_tags_tag_id_idx ON entry_tags (tag_id);
