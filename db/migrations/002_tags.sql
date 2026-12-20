-- 002: tags — labels like postgres, cors, node
CREATE TABLE tags (
  id    BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name  VARCHAR(50) NOT NULL UNIQUE
        CHECK (name = lower(name))
);
