import type { Migration } from '../migration-runner'

const NOW = "(strftime('%Y-%m-%dT%H:%M:%fZ','now'))"

export const migration0001: Migration = {
  version: 1,
  name: 'initial-schema',
  sql: `
CREATE TABLE IF NOT EXISTS app_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS realms (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('base','mirror_overlay','independent')),
  base_realm_id TEXT REFERENCES realms(id),
  theme_key TEXT NOT NULL DEFAULT '',
  default_playlist_id TEXT,
  description TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT ${NOW},
  updated_at TEXT NOT NULL DEFAULT ${NOW}
);

CREATE TABLE IF NOT EXISTS media_assets (
  id TEXT PRIMARY KEY,
  sha256 TEXT NOT NULL UNIQUE,
  original_filename TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  byte_size INTEGER NOT NULL CHECK (byte_size >= 0),
  width INTEGER,
  height INTEGER,
  storage_key TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','trashed')),
  created_at TEXT NOT NULL DEFAULT ${NOW}
);

CREATE TABLE IF NOT EXISTS media_derivatives (
  id TEXT PRIMARY KEY,
  media_id TEXT NOT NULL REFERENCES media_assets(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('thumbnail','display','avatar','artwork_preview')),
  storage_key TEXT NOT NULL,
  width INTEGER NOT NULL,
  height INTEGER NOT NULL,
  generator_version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT ${NOW},
  UNIQUE (media_id, kind, generator_version)
);

CREATE TABLE IF NOT EXISTS places (
  id TEXT PRIMARY KEY,
  realm_id TEXT NOT NULL REFERENCES realms(id) ON DELETE CASCADE,
  parent_id TEXT REFERENCES places(id),
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  name_en TEXT,
  place_type TEXT NOT NULL CHECK (place_type IN (
    'universe','galaxy','constellation','nebula','star_system','star',
    'planet','black_hole','space_zone','other'
  )),
  description TEXT NOT NULL DEFAULT '',
  allow_character_creation INTEGER NOT NULL DEFAULT 0 CHECK (allow_character_creation IN (0,1)),
  max_active_characters INTEGER CHECK (max_active_characters IS NULL OR max_active_characters >= 0),
  display_color TEXT,
  icon_media_id TEXT REFERENCES media_assets(id),
  map_config_json TEXT NOT NULL DEFAULT '{}',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT ${NOW},
  updated_at TEXT NOT NULL DEFAULT ${NOW},
  deleted_at TEXT,
  UNIQUE (realm_id, code)
);
CREATE INDEX IF NOT EXISTS ix_places_parent ON places(parent_id);
CREATE INDEX IF NOT EXISTS ix_places_realm ON places(realm_id);

CREATE TABLE IF NOT EXISTS scenes (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  view_kind TEXT NOT NULL CHECK (view_kind IN ('3d_immersive','3d_globe','2d_topdown')),
  root_place_id TEXT REFERENCES places(id),
  is_initial INTEGER NOT NULL DEFAULT 0 CHECK (is_initial IN (0,1)),
  supports_dark_theme INTEGER NOT NULL DEFAULT 0 CHECK (supports_dark_theme IN (0,1)),
  camera_config_json TEXT NOT NULL DEFAULT '{}',
  visual_config_json TEXT NOT NULL DEFAULT '{}',
  sort_order INTEGER NOT NULL DEFAULT 0,
  enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0,1)),
  created_at TEXT NOT NULL DEFAULT ${NOW},
  updated_at TEXT NOT NULL DEFAULT ${NOW}
);

CREATE TABLE IF NOT EXISTS scene_places (
  id TEXT PRIMARY KEY,
  scene_id TEXT NOT NULL REFERENCES scenes(id) ON DELETE CASCADE,
  place_id TEXT NOT NULL REFERENCES places(id) ON DELETE CASCADE,
  label TEXT,
  clickable INTEGER NOT NULL DEFAULT 1 CHECK (clickable IN (0,1)),
  sort_order INTEGER NOT NULL DEFAULT 0,
  UNIQUE (scene_id, place_id)
);

CREATE TABLE IF NOT EXISTS scene_highlights (
  id TEXT PRIMARY KEY,
  scene_id TEXT NOT NULL REFERENCES scenes(id) ON DELETE CASCADE,
  place_id TEXT REFERENCES places(id),
  label TEXT NOT NULL,
  color TEXT,
  anchor_x REAL,
  anchor_y REAL,
  anchor_z REAL,
  target_scene_id TEXT REFERENCES scenes(id),
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS portals (
  id TEXT PRIMARY KEY,
  source_place_id TEXT NOT NULL REFERENCES places(id),
  source_scene_id TEXT NOT NULL REFERENCES scenes(id),
  target_realm_id TEXT NOT NULL REFERENCES realms(id),
  target_scene_id TEXT NOT NULL REFERENCES scenes(id),
  interaction_kind TEXT NOT NULL DEFAULT 'click_black_hole',
  label TEXT NOT NULL DEFAULT '',
  confirmation_text TEXT NOT NULL DEFAULT '',
  enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0,1)),
  created_at TEXT NOT NULL DEFAULT ${NOW}
);

CREATE TABLE IF NOT EXISTS statuses (
  id TEXT PRIMARY KEY,
  key TEXT NOT NULL UNIQUE,
  label TEXT NOT NULL,
  icon_key TEXT NOT NULL DEFAULT '',
  color TEXT NOT NULL DEFAULT '#9BA3B4',
  sort_order INTEGER NOT NULL DEFAULT 0,
  enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0,1)),
  created_at TEXT NOT NULL DEFAULT ${NOW},
  updated_at TEXT NOT NULL DEFAULT ${NOW}
);

CREATE TABLE IF NOT EXISTS characters (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  species TEXT NOT NULL DEFAULT '',
  avatar_media_id TEXT REFERENCES media_assets(id),
  age_number INTEGER CHECK (age_number IS NULL OR age_number >= 0),
  birthday_text TEXT,
  message TEXT,
  current_status_id TEXT NOT NULL REFERENCES statuses(id),
  home_realm_id TEXT NOT NULL REFERENCES realms(id),
  movement_scope TEXT NOT NULL DEFAULT 'fixed' CHECK (movement_scope IN ('fixed','cross_realm')),
  canon_state TEXT NOT NULL DEFAULT 'draft' CHECK (canon_state IN ('draft','provisional','canon','retired')),
  created_at TEXT NOT NULL DEFAULT ${NOW},
  updated_at TEXT NOT NULL DEFAULT ${NOW},
  deleted_at TEXT
);
CREATE INDEX IF NOT EXISTS ix_characters_status ON characters(current_status_id);
CREATE INDEX IF NOT EXISTS ix_characters_home_realm ON characters(home_realm_id);

CREATE TABLE IF NOT EXISTS character_placements (
  id TEXT PRIMARY KEY,
  character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  realm_id TEXT NOT NULL REFERENCES realms(id),
  place_id TEXT NOT NULL REFERENCES places(id),
  coordinate_kind TEXT NOT NULL CHECK (coordinate_kind IN ('surface_latlon','space_xyz','anchor')),
  latitude REAL,
  longitude REAL,
  altitude_km REAL,
  scene_id TEXT REFERENCES scenes(id),
  position_x REAL,
  position_y REAL,
  position_z REAL,
  created_at TEXT NOT NULL DEFAULT ${NOW},
  ended_at TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_placements_active_character
  ON character_placements(character_id) WHERE ended_at IS NULL;
CREATE INDEX IF NOT EXISTS ix_placements_realm_place
  ON character_placements(realm_id, place_id, ended_at);

CREATE TABLE IF NOT EXISTS character_status_history (
  id TEXT PRIMARY KEY,
  character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  status_id TEXT NOT NULL REFERENCES statuses(id),
  changed_at TEXT NOT NULL DEFAULT ${NOW}
);
CREATE INDEX IF NOT EXISTS ix_status_history_character
  ON character_status_history(character_id, changed_at);

CREATE TABLE IF NOT EXISTS story_documents (
  id TEXT PRIMARY KEY,
  character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  stage_label TEXT,
  content_json TEXT NOT NULL DEFAULT '{"type":"doc","content":[]}',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT ${NOW},
  updated_at TEXT NOT NULL DEFAULT ${NOW},
  deleted_at TEXT
);
CREATE INDEX IF NOT EXISTS ix_story_character ON story_documents(character_id, sort_order);

CREATE TABLE IF NOT EXISTS timeline_events (
  id TEXT PRIMARY KEY,
  character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  time_display TEXT NOT NULL DEFAULT '',
  time_kind TEXT NOT NULL DEFAULT 'unknown' CHECK (time_kind IN ('exact','approximate','unknown')),
  sort_index INTEGER NOT NULL DEFAULT 0,
  place_id TEXT REFERENCES places(id),
  story_document_id TEXT REFERENCES story_documents(id),
  created_at TEXT NOT NULL DEFAULT ${NOW},
  updated_at TEXT NOT NULL DEFAULT ${NOW},
  deleted_at TEXT
);
CREATE INDEX IF NOT EXISTS ix_timeline_character ON timeline_events(character_id, sort_index);

CREATE TABLE IF NOT EXISTS event_media (
  event_id TEXT NOT NULL REFERENCES timeline_events(id) ON DELETE CASCADE,
  media_id TEXT NOT NULL REFERENCES media_assets(id),
  caption TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (event_id, media_id)
);

CREATE TABLE IF NOT EXISTS artists (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  contact TEXT,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT ${NOW},
  updated_at TEXT NOT NULL DEFAULT ${NOW}
);

CREATE TABLE IF NOT EXISTS artworks (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  artist_id TEXT REFERENCES artists(id),
  date_display TEXT NOT NULL DEFAULT '',
  price_minor INTEGER CHECK (
    price_minor IS NULL OR (price_minor >= 0 AND price_minor = CAST(price_minor AS INTEGER))
  ),
  currency_code TEXT,
  license_text TEXT,
  commission_status TEXT,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT ${NOW},
  updated_at TEXT NOT NULL DEFAULT ${NOW},
  deleted_at TEXT
);
CREATE INDEX IF NOT EXISTS ix_artworks_artist ON artworks(artist_id);

CREATE TABLE IF NOT EXISTS artwork_media (
  artwork_id TEXT NOT NULL REFERENCES artworks(id) ON DELETE CASCADE,
  media_id TEXT NOT NULL REFERENCES media_assets(id),
  role TEXT NOT NULL DEFAULT 'attachment' CHECK (role IN ('primary','attachment')),
  sort_order INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (artwork_id, media_id)
);

CREATE TABLE IF NOT EXISTS artwork_characters (
  artwork_id TEXT NOT NULL REFERENCES artworks(id) ON DELETE CASCADE,
  character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  PRIMARY KEY (artwork_id, character_id)
);

CREATE TABLE IF NOT EXISTS quotes (
  id TEXT PRIMARY KEY,
  character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT ${NOW},
  updated_at TEXT NOT NULL DEFAULT ${NOW}
);
CREATE INDEX IF NOT EXISTS ix_quotes_character ON quotes(character_id, sort_order);

CREATE TABLE IF NOT EXISTS playlists (
  id TEXT PRIMARY KEY,
  realm_id TEXT NOT NULL REFERENCES realms(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  loop_mode TEXT NOT NULL DEFAULT 'sequential' CHECK (loop_mode = 'sequential'),
  created_at TEXT NOT NULL DEFAULT ${NOW},
  updated_at TEXT NOT NULL DEFAULT ${NOW}
);

CREATE TABLE IF NOT EXISTS audio_tracks (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  duration_ms INTEGER NOT NULL DEFAULT 0 CHECK (duration_ms >= 0),
  storage_key TEXT NOT NULL,
  source_kind TEXT NOT NULL DEFAULT 'bundled' CHECK (source_kind IN ('bundled','imported')),
  created_at TEXT NOT NULL DEFAULT ${NOW},
  updated_at TEXT NOT NULL DEFAULT ${NOW}
);

CREATE TABLE IF NOT EXISTS playlist_tracks (
  playlist_id TEXT NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,
  track_id TEXT NOT NULL REFERENCES audio_tracks(id) ON DELETE CASCADE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (playlist_id, track_id)
);

CREATE TABLE IF NOT EXISTS app_settings (
  id TEXT PRIMARY KEY CHECK (id = 'singleton'),
  ui_brightness INTEGER NOT NULL DEFAULT 70 CHECK (ui_brightness BETWEEN 0 AND 100),
  scene_brightness INTEGER NOT NULL DEFAULT 70 CHECK (scene_brightness BETWEEN 0 AND 100),
  music_volume INTEGER NOT NULL DEFAULT 60 CHECK (music_volume BETWEEN 0 AND 100),
  current_playlist_id TEXT REFERENCES playlists(id),
  current_track_id TEXT REFERENCES audio_tracks(id),
  created_at TEXT NOT NULL DEFAULT ${NOW},
  updated_at TEXT NOT NULL DEFAULT ${NOW}
);

CREATE TABLE IF NOT EXISTS user_profile (
  id TEXT PRIMARY KEY CHECK (id = 'singleton'),
  display_name TEXT NOT NULL DEFAULT '旅人',
  signature TEXT NOT NULL DEFAULT '',
  bio TEXT NOT NULL DEFAULT '',
  avatar_media_id TEXT REFERENCES media_assets(id),
  created_at TEXT NOT NULL DEFAULT ${NOW},
  updated_at TEXT NOT NULL DEFAULT ${NOW}
);

CREATE TABLE IF NOT EXISTS backup_runs (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('database_snapshot','full_export')),
  started_at TEXT NOT NULL,
  completed_at TEXT,
  status TEXT NOT NULL CHECK (status IN ('running','completed','failed')),
  output_path TEXT,
  error_code TEXT,
  error_message TEXT
);
CREATE INDEX IF NOT EXISTS ix_backup_runs_started ON backup_runs(started_at);

CREATE TABLE IF NOT EXISTS relationships (
  id TEXT PRIMARY KEY,
  source_character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  target_character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  note TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT ${NOW},
  updated_at TEXT NOT NULL DEFAULT ${NOW},
  CHECK (source_character_id <> target_character_id)
);

CREATE TABLE IF NOT EXISTS tags (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  color TEXT,
  created_at TEXT NOT NULL DEFAULT ${NOW},
  updated_at TEXT NOT NULL DEFAULT ${NOW}
);

CREATE TABLE IF NOT EXISTS character_tags (
  character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  tag_id TEXT NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  PRIMARY KEY (character_id, tag_id)
);
`
}
