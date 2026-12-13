import type { SceneMarkersQuery } from '../../../../shared/contracts/inputs'
import type { Scene, SceneMarker } from '../../../../shared/contracts/scene'
import { ServiceError } from '../../../errors'
import type { DatabaseHandle } from '../connection'
import { mapScene, type SceneRow } from './mappers'
import { getRealmById } from './realms'

export function listScenes(db: DatabaseHandle, includeDisabled = false): Scene[] {
  const sql = includeDisabled
    ? 'SELECT * FROM scenes ORDER BY sort_order'
    : 'SELECT * FROM scenes WHERE enabled = 1 ORDER BY sort_order'
  const rows = db.prepare(sql).all() as unknown as SceneRow[]
  return rows.map(mapScene)
}

export function getSceneByCode(db: DatabaseHandle, code: string): Scene | null {
  const row = db.prepare('SELECT * FROM scenes WHERE code = ?').get(code) as SceneRow | undefined
  return row ? mapScene(row) : null
}

interface SceneMarkerRow {
  character_id: string
  name: string
  avatar_media_id: string | null
  status_id: string
  status_label: string
  status_color: string
  realm_id: string
  place_id: string
  place_name: string
  latitude: number | null
  longitude: number | null
  position_x: number | null
  position_y: number | null
  position_z: number | null
}

/**
 * 标记由活动出现记录装配。暗宇宙查询使用 realm_id = dark，
 * 但地点子树仍来自现实地点，因此不会串层。
 */
export function getSceneMarkers(db: DatabaseHandle, query: SceneMarkersQuery): SceneMarker[] {
  const realm = getRealmById(db, query.realmId)
  if (!realm) throw new ServiceError('NOT_FOUND', '没有找到对应的宇宙层。')

  const scene = getSceneByCode(db, query.sceneCode)
  if (!scene || !scene.rootPlaceId) return []

  const values: unknown[] = [scene.rootPlaceId, query.realmId]
  let placeCondition = ''
  if (query.placeId) {
    placeCondition = 'AND cp.place_id = ?'
    values.push(query.placeId)
  }

  const rows = db
    .prepare(
      `WITH RECURSIVE subtree(id) AS (
         SELECT id FROM places WHERE id = ?
         UNION ALL
         SELECT p.id FROM places p JOIN subtree s ON p.parent_id = s.id
       )
       SELECT
         c.id AS character_id,
         c.name AS name,
         c.avatar_media_id AS avatar_media_id,
         st.id AS status_id,
         st.label AS status_label,
         st.color AS status_color,
         cp.realm_id AS realm_id,
         cp.place_id AS place_id,
         pl.name AS place_name,
         cp.latitude AS latitude,
         cp.longitude AS longitude,
         cp.position_x AS position_x,
         cp.position_y AS position_y,
         cp.position_z AS position_z
       FROM character_placements cp
       JOIN characters c ON c.id = cp.character_id AND c.deleted_at IS NULL
       JOIN statuses st ON st.id = c.current_status_id
       JOIN places pl ON pl.id = cp.place_id
       WHERE cp.ended_at IS NULL
         AND cp.realm_id = ?
         AND cp.place_id IN (SELECT id FROM subtree)
         ${placeCondition}
       ORDER BY c.name COLLATE NOCASE`
    )
    .all(...values) as unknown as SceneMarkerRow[]

  return rows.map((row) => ({
    characterId: row.character_id,
    name: row.name,
    avatarMediaId: row.avatar_media_id,
    statusId: row.status_id,
    statusLabel: row.status_label,
    statusColor: row.status_color,
    realmId: row.realm_id,
    placeId: row.place_id,
    placeName: row.place_name,
    latitude: row.latitude,
    longitude: row.longitude,
    positionX: row.position_x,
    positionY: row.position_y,
    positionZ: row.position_z
  }))
}
