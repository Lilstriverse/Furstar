import type { Artist, Artwork, ArtworkMedia } from '../../../../shared/contracts/artwork'
import type { Character, CharacterSummary } from '../../../../shared/contracts/character'
import type {
  ArtworkMediaRole,
  CanonState,
  CoordinateKind,
  MovementScope,
  PlaceType,
  RealmCode,
  RealmMode,
  SceneCode,
  SceneViewKind,
  TimelineTimeKind
} from '../../../../shared/contracts/constants'
import type { CharacterPlacement } from '../../../../shared/contracts/placement'
import type { Place, PlaceNode } from '../../../../shared/contracts/place'
import type { Quote } from '../../../../shared/contracts/quote'
import type { Realm } from '../../../../shared/contracts/realm'
import type { Relationship } from '../../../../shared/contracts/relationship'
import type { Scene } from '../../../../shared/contracts/scene'
import type { Status } from '../../../../shared/contracts/status'
import type { StoryDocument } from '../../../../shared/contracts/story'
import type { TimelineEvent, TimelineEventMedia } from '../../../../shared/contracts/timeline'

export interface RealmRow {
  id: string
  code: string
  name: string
  mode: string
  base_realm_id: string | null
  theme_key: string
  default_playlist_id: string | null
  description: string
  sort_order: number
  created_at: string
  updated_at: string
}

export interface PlaceRow {
  id: string
  realm_id: string
  parent_id: string | null
  code: string
  name: string
  name_en: string | null
  place_type: string
  description: string
  allow_character_creation: number
  max_active_characters: number | null
  display_color: string | null
  icon_media_id: string | null
  map_config_json: string
  sort_order: number
  created_at: string
  updated_at: string
  deleted_at: string | null
}

export interface SceneRow {
  id: string
  code: string
  name: string
  view_kind: string
  root_place_id: string | null
  is_initial: number
  supports_dark_theme: number
  camera_config_json: string
  visual_config_json: string
  sort_order: number
  enabled: number
  created_at: string
  updated_at: string
}

export interface CharacterRow {
  id: string
  name: string
  species: string
  avatar_media_id: string | null
  age_number: number | null
  birthday_text: string | null
  message: string | null
  current_status_id: string
  home_realm_id: string
  movement_scope: string
  canon_state: string
  created_at: string
  updated_at: string
  deleted_at: string | null
}

export interface PlacementRow {
  id: string
  character_id: string
  realm_id: string
  place_id: string
  coordinate_kind: string
  latitude: number | null
  longitude: number | null
  altitude_km: number | null
  scene_id: string | null
  position_x: number | null
  position_y: number | null
  position_z: number | null
  created_at: string
  ended_at: string | null
}

export interface StatusRow {
  id: string
  key: string
  label: string
  icon_key: string
  color: string
  sort_order: number
  enabled: number
}

export interface QuoteRow {
  id: string
  character_id: string
  content: string
  sort_order: number
}

export interface StoryDocumentRow {
  id: string
  character_id: string
  title: string
  stage_label: string | null
  content_json: string
  sort_order: number
  created_at: string
  updated_at: string
  deleted_at: string | null
}

export interface TimelineEventRow {
  id: string
  character_id: string
  title: string
  description: string
  time_display: string
  time_kind: string
  sort_index: number
  place_id: string | null
  story_document_id: string | null
  created_at: string
  updated_at: string
  deleted_at: string | null
}

export interface TimelineEventMediaRow {
  event_id: string
  media_id: string
  caption: string | null
  sort_order: number
}

export interface ArtistRow {
  id: string
  name: string
  contact: string | null
  notes: string | null
  created_at: string
  updated_at: string
}

export interface ArtworkRow {
  id: string
  title: string
  artist_id: string | null
  date_display: string
  price_minor: number | null
  currency_code: string | null
  license_text: string | null
  commission_status: string | null
  notes: string | null
  created_at: string
  updated_at: string
  deleted_at: string | null
}

export interface ArtworkMediaRow {
  artwork_id: string
  media_id: string
  role: string
  sort_order: number
}

export interface RelationshipRow {
  id: string
  source_character_id: string
  target_character_id: string
  label: string
  note: string | null
  sort_order: number
  created_at: string
  updated_at: string
}

export interface CharacterSummaryRow extends CharacterRow {
  placement_id: string | null
  placement_realm_id: string | null
  placement_place_id: string | null
  place_name: string | null
  status_label: string | null
  status_color: string | null
}

function parseJson(value: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(value) as unknown
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

export function mapRealm(row: RealmRow): Realm {
  return {
    id: row.id,
    code: row.code as RealmCode,
    name: row.name,
    mode: row.mode as RealmMode,
    baseRealmId: row.base_realm_id,
    themeKey: row.theme_key,
    defaultPlaylistId: row.default_playlist_id,
    description: row.description,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  }
}

export function mapPlace(row: PlaceRow): Place {
  return {
    id: row.id,
    realmId: row.realm_id,
    parentId: row.parent_id,
    code: row.code,
    name: row.name,
    nameEn: row.name_en,
    placeType: row.place_type as PlaceType,
    description: row.description,
    allowCharacterCreation: row.allow_character_creation === 1,
    maxActiveCharacters: row.max_active_characters,
    displayColor: row.display_color,
    iconMediaId: row.icon_media_id,
    mapConfig: parseJson(row.map_config_json),
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at
  }
}

export function buildPlaceTree(places: readonly Place[]): PlaceNode[] {
  const nodes = new Map<string, PlaceNode>()
  for (const place of places) {
    nodes.set(place.id, { ...place, children: [] })
  }
  const roots: PlaceNode[] = []
  for (const node of nodes.values()) {
    const parent = node.parentId ? nodes.get(node.parentId) : undefined
    if (parent) {
      parent.children.push(node)
    } else {
      roots.push(node)
    }
  }
  const sortNodes = (items: PlaceNode[]): void => {
    items.sort(
      (left, right) => left.sortOrder - right.sortOrder || left.name.localeCompare(right.name)
    )
    for (const item of items) sortNodes(item.children)
  }
  sortNodes(roots)
  return roots
}

export function mapScene(row: SceneRow): Scene {
  const camera = parseJson(row.camera_config_json)
  const visual = parseJson(row.visual_config_json)
  return {
    id: row.id,
    code: row.code as SceneCode,
    name: row.name,
    viewKind: row.view_kind as SceneViewKind,
    rootPlaceId: row.root_place_id,
    isInitial: row.is_initial === 1,
    supportsDarkTheme: row.supports_dark_theme === 1,
    cameraConfig: {
      initialPosition: (camera.initialPosition as [number, number, number]) ?? [0, 8, 14],
      target: (camera.target as [number, number, number]) ?? [0, 0, 0],
      minDistance: typeof camera.minDistance === 'number' ? camera.minDistance : 4,
      maxDistance: typeof camera.maxDistance === 'number' ? camera.maxDistance : 24,
      allowUserRotate: camera.allowUserRotate !== false,
      allowFreeFlight: false
    },
    visualConfig: {
      backgroundColor:
        typeof visual.backgroundColor === 'string' ? visual.backgroundColor : '#05070D',
      supportsDarkTheme: row.supports_dark_theme === 1,
      highlightCodes: Array.isArray(visual.highlightCodes)
        ? visual.highlightCodes.filter((code): code is string => typeof code === 'string')
        : []
    },
    sortOrder: row.sort_order,
    enabled: row.enabled === 1
  }
}

export function mapCharacter(row: CharacterRow): Character {
  return {
    id: row.id,
    name: row.name,
    species: row.species,
    avatarMediaId: row.avatar_media_id,
    ageNumber: row.age_number,
    birthdayText: row.birthday_text,
    message: row.message,
    currentStatusId: row.current_status_id,
    homeRealmId: row.home_realm_id,
    movementScope: row.movement_scope as MovementScope,
    canonState: row.canon_state as CanonState,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at
  }
}

export function mapPlacement(row: PlacementRow): CharacterPlacement {
  return {
    id: row.id,
    characterId: row.character_id,
    realmId: row.realm_id,
    placeId: row.place_id,
    coordinateKind: row.coordinate_kind as CoordinateKind,
    latitude: row.latitude,
    longitude: row.longitude,
    altitudeKm: row.altitude_km,
    sceneId: row.scene_id,
    positionX: row.position_x,
    positionY: row.position_y,
    positionZ: row.position_z,
    createdAt: row.created_at,
    endedAt: row.ended_at
  }
}

export function mapStatus(row: StatusRow): Status {
  return {
    id: row.id,
    key: row.key,
    label: row.label,
    iconKey: row.icon_key,
    color: row.color,
    sortOrder: row.sort_order,
    enabled: row.enabled === 1
  }
}

export function mapQuote(row: QuoteRow): Quote {
  return {
    id: row.id,
    characterId: row.character_id,
    content: row.content,
    sortOrder: row.sort_order
  }
}

export function mapStoryDocument(row: StoryDocumentRow): StoryDocument {
  return {
    id: row.id,
    characterId: row.character_id,
    title: row.title,
    stageLabel: row.stage_label,
    contentJson: row.content_json,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at
  }
}

export function mapTimelineEvent(row: TimelineEventRow): TimelineEvent {
  return {
    id: row.id,
    characterId: row.character_id,
    title: row.title,
    description: row.description,
    timeDisplay: row.time_display,
    timeKind: row.time_kind as TimelineTimeKind,
    sortIndex: row.sort_index,
    placeId: row.place_id,
    storyDocumentId: row.story_document_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at
  }
}

export function mapTimelineEventMedia(row: TimelineEventMediaRow): TimelineEventMedia {
  return {
    eventId: row.event_id,
    mediaId: row.media_id,
    caption: row.caption,
    sortOrder: row.sort_order
  }
}

export function mapArtist(row: ArtistRow): Artist {
  return {
    id: row.id,
    name: row.name,
    contact: row.contact,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  }
}

export function mapArtwork(row: ArtworkRow): Artwork {
  return {
    id: row.id,
    title: row.title,
    artistId: row.artist_id,
    dateDisplay: row.date_display,
    priceMinor: row.price_minor,
    currencyCode: row.currency_code,
    licenseText: row.license_text,
    commissionStatus: row.commission_status,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at
  }
}

export function mapArtworkMedia(row: ArtworkMediaRow): ArtworkMedia {
  return {
    artworkId: row.artwork_id,
    mediaId: row.media_id,
    role: row.role as ArtworkMediaRole,
    sortOrder: row.sort_order
  }
}

export function mapRelationship(row: RelationshipRow): Relationship {
  return {
    id: row.id,
    sourceCharacterId: row.source_character_id,
    targetCharacterId: row.target_character_id,
    label: row.label,
    note: row.note,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  }
}

export function mapCharacterSummary(row: CharacterSummaryRow): CharacterSummary {
  return {
    id: row.id,
    name: row.name,
    species: row.species,
    avatarMediaId: row.avatar_media_id,
    statusId: row.current_status_id,
    statusLabel: row.status_label ?? '',
    statusColor: row.status_color ?? '#9BA3B4',
    realmId: row.placement_realm_id ?? '',
    placeId: row.placement_place_id ?? '',
    placeName: row.place_name ?? '',
    canonState: row.canon_state as CanonState
  }
}
