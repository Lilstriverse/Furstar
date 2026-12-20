import { PLACE_DISPLAY_NAME_OVERRIDES } from '@shared/contracts'
import type {
  Artwork,
  ArtworkMedia,
  Character,
  CharacterPlacement,
  CharacterSummary,
  Place,
  Quote,
  Realm,
  Status,
  StoryDocument,
  TimelineEvent,
  TimelineEventMedia
} from '@shared/contracts'
import { formatMoney, sortStoryDocuments, sortTimelineEvents } from '@shared/domain'
import type { ArchiveSnapshot } from './archive-types'

/** J0040+41 等显示名覆盖集中在契约常量里，页面不得另写一套。 */
export function getPlaceDisplayName(place: Place | undefined | null): string {
  if (!place) return '未定位'
  return PLACE_DISPLAY_NAME_OVERRIDES[place.code] ?? place.name
}

export interface CharacterRow {
  character: Character
  summary: CharacterSummary
  /** 当前有效出现记录；null 表示未定位 */
  placement: CharacterPlacement | null
  realm: Realm | null
  place: Place | null
  placeLabel: string
  status: Status | null
}

export function findActivePlacement(
  placements: readonly CharacterPlacement[],
  characterId: string
): CharacterPlacement | null {
  return (
    placements.find(
      (placement) => placement.characterId === characterId && placement.endedAt === null
    ) ?? null
  )
}

export function buildCharacterSummary(
  snapshot: ArchiveSnapshot,
  character: Character
): CharacterSummary {
  const placement = findActivePlacement(snapshot.placements, character.id)
  const status = snapshot.statuses.find((item) => item.id === character.currentStatusId) ?? null
  const place = placement
    ? (snapshot.places.find((item) => item.id === placement.placeId) ?? null)
    : null
  const realmId = placement?.realmId ?? character.homeRealmId

  return {
    id: character.id,
    name: character.name,
    species: character.species,
    avatarMediaId: character.avatarMediaId,
    statusId: character.currentStatusId,
    statusLabel: status?.label ?? '未设定',
    statusColor: status?.color ?? '#9BA3B4',
    realmId,
    placeId: placement?.placeId ?? '',
    placeName: getPlaceDisplayName(place),
    canonState: character.canonState
  }
}

export function buildCharacterRow(snapshot: ArchiveSnapshot, character: Character): CharacterRow {
  const placement = findActivePlacement(snapshot.placements, character.id)
  const realm = placement
    ? (snapshot.realms.find((item) => item.id === placement.realmId) ?? null)
    : (snapshot.realms.find((item) => item.id === character.homeRealmId) ?? null)
  const place = placement
    ? (snapshot.places.find((item) => item.id === placement.placeId) ?? null)
    : null
  const status = snapshot.statuses.find((item) => item.id === character.currentStatusId) ?? null

  return {
    character,
    summary: buildCharacterSummary(snapshot, character),
    placement,
    realm,
    place,
    placeLabel: getPlaceDisplayName(place),
    status
  }
}

export function buildCharacterRows(snapshot: ArchiveSnapshot): CharacterRow[] {
  return snapshot.characters.map((character) => buildCharacterRow(snapshot, character))
}

export function findCharacterRow(
  rows: readonly CharacterRow[],
  characterId: string
): CharacterRow | null {
  return rows.find((row) => row.character.id === characterId) ?? null
}

export function collectCharacterQuotes(snapshot: ArchiveSnapshot, characterId: string): Quote[] {
  return snapshot.quotes
    .filter((quote) => quote.characterId === characterId)
    .sort((left, right) => left.sortOrder - right.sortOrder)
}

export function collectCharacterStories(
  snapshot: ArchiveSnapshot,
  characterId: string
): StoryDocument[] {
  return sortStoryDocuments(
    snapshot.stories.filter((story) => story.characterId === characterId && !story.deletedAt)
  )
}

export function collectCharacterTimeline(
  snapshot: ArchiveSnapshot,
  characterId: string
): TimelineEvent[] {
  return sortTimelineEvents(
    snapshot.timelineEvents.filter((event) => event.characterId === characterId && !event.deletedAt)
  )
}

export function collectCharacterArtworks(
  snapshot: ArchiveSnapshot,
  characterId: string
): Artwork[] {
  const linkedIds = new Set(
    snapshot.artworkCharacters
      .filter((link) => link.characterId === characterId)
      .map((link) => link.artworkId)
  )
  return snapshot.artworks.filter((artwork) => linkedIds.has(artwork.id) && !artwork.deletedAt)
}

export function collectTimelineMedia(
  snapshot: ArchiveSnapshot,
  eventId: string
): TimelineEventMedia[] {
  return snapshot.timelineMedia
    .filter((media) => media.eventId === eventId)
    .sort((left, right) => left.sortOrder - right.sortOrder)
}

export function collectArtworkMedia(snapshot: ArchiveSnapshot, artworkId: string): ArtworkMedia[] {
  const items = snapshot.artworkMedia.filter((media) => media.artworkId === artworkId)
  return [...items].sort((left, right) => {
    if (left.role !== right.role) return left.role === 'primary' ? -1 : 1
    return left.sortOrder - right.sortOrder
  })
}

export function primaryArtworkMedia(
  snapshot: ArchiveSnapshot,
  artworkId: string
): ArtworkMedia | null {
  const media = collectArtworkMedia(snapshot, artworkId)
  return media.find((item) => item.role === 'primary') ?? media[0] ?? null
}

export function collectArtworkCharacterIds(snapshot: ArchiveSnapshot, artworkId: string): string[] {
  return snapshot.artworkCharacters
    .filter((link) => link.artworkId === artworkId)
    .map((link) => link.characterId)
}

export function formatArtworkPrice(priceMinor: number | null, currencyCode: string | null): string {
  if (priceMinor === null) return '未记录'
  if (!currencyCode || !/^[A-Za-z]{3}$/.test(currencyCode)) return `${priceMinor}（最小货币单位）`
  const code = currencyCode.toUpperCase()
  try {
    return `${formatMoney(priceMinor, code)}（${priceMinor} ${code} 最小单位）`
  } catch {
    return `${priceMinor} ${code}`
  }
}

export function findArtistName(snapshot: ArchiveSnapshot | null, artistId: string | null): string {
  if (!artistId) return '画师未记录'
  return snapshot?.artists.find((artist) => artist.id === artistId)?.name ?? '画师未记录'
}

/** 从受限富文本 JSON 中提取纯文本，用于字数与摘要；非法内容直接忽略。 */
export function plainTextFromContentJson(contentJson: string): string {
  const chunks: string[] = []

  const visit = (node: unknown): void => {
    if (!node || typeof node !== 'object') return
    const record = node as { type?: unknown; text?: unknown; content?: unknown }
    if (record.type === 'text' && typeof record.text === 'string') chunks.push(record.text)
    if (Array.isArray(record.content)) record.content.forEach(visit)
  }

  try {
    visit(JSON.parse(contentJson) as unknown)
  } catch {
    return ''
  }

  return chunks.join('')
}

/** 从某地点开始向上收集地点代码（含自身），用于目录分组归属。 */
export function collectAncestorCodes(
  placeId: string,
  placesById: ReadonlyMap<string, Place>
): string[] {
  const codes: string[] = []
  const visited = new Set<string>()
  let current = placesById.get(placeId)

  while (current && !visited.has(current.id)) {
    visited.add(current.id)
    codes.push(current.code)
    current = current.parentId ? placesById.get(current.parentId) : undefined
  }

  return codes
}
