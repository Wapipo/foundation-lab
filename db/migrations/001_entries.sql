-- 001: entries — one row per bug and its fix
CREATE TABLE entries (
  id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  title          VARCHAR(200) NOT NULL,
  error_message  TEXT NOT NULL,
  context        TEXT,
  root_cause     TEXT,
  fix            TEXT,
  status         TEXT NOT NULL DEFAULT 'open'
                 CHECK (status IN ('open', 'solved', 'recurring')),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
