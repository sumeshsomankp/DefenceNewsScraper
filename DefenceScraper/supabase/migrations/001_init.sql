-- Run this once in the Supabase SQL editor to set up the schema.

CREATE TABLE IF NOT EXISTS articles (
    id           BIGSERIAL PRIMARY KEY,
    title        TEXT        NOT NULL,
    url          TEXT        NOT NULL UNIQUE,
    summary      TEXT,
    source_name  TEXT        NOT NULL,
    published_at TIMESTAMPTZ,
    scraped_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Fast lookups for the frontend (newest first, per-source filtering)
CREATE INDEX IF NOT EXISTS articles_published_at_idx ON articles (published_at DESC);
CREATE INDEX IF NOT EXISTS articles_source_name_idx  ON articles (source_name);

-- Row Level Security: public read-only, no anonymous writes
ALTER TABLE articles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "public_read" ON articles
    FOR SELECT USING (true);
