import type { Migration } from '../migration-runner'

const NOW = "(strftime('%Y-%m-%dT%H:%M:%fZ','now'))"

/**
 * 搜索派生索引。FTS5 虚表不放在迁移里：部分 SQLite 构建缺少 trigram tokenizer，
 * 由 repository 在运行时探测并按需创建，失败时退回 LIKE。
 */
export const migration0002: Migration = {
  version: 2,
  name: 'search-index',
  sql: `
CREATE TABLE IF NOT EXISTS search_documents (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('character','place','story','event','artwork','quote')),
  ref_id TEXT NOT NULL,
  character_id TEXT,
  realm_id TEXT,
  place_id TEXT,
  species TEXT NOT NULL DEFAULT '',
  status_id TEXT,
  canon_state TEXT,
  title TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT ${NOW},
  UNIQUE (kind, ref_id)
);
CREATE INDEX IF NOT EXISTS ix_search_documents_kind ON search_documents(kind);
CREATE INDEX IF NOT EXISTS ix_search_documents_updated ON search_documents(updated_at);
CREATE INDEX IF NOT EXISTS ix_search_documents_character ON search_documents(character_id);
`
}
