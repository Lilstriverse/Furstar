/**
 * 所有实体 ID 均为 UUID/ULID 字符串。名称不承担身份作用，改名不破坏引用。
 * 这里使用带语义的字符串别名，而不是 branded type，避免跨角色（A0/A1/A2/A3）
 * 在构造对象时产生不必要的类型摩擦。
 */
export type EntityId = string

export type RealmId = EntityId
export type PlaceId = EntityId
export type SceneId = EntityId
export type CharacterId = EntityId
export type PlacementId = EntityId
export type StatusId = EntityId
export type StoryDocumentId = EntityId
export type TimelineEventId = EntityId
export type ArtworkId = EntityId
export type ArtistId = EntityId
export type QuoteId = EntityId
export type MediaAssetId = EntityId
export type PlaylistId = EntityId
export type AudioTrackId = EntityId
export type RelationshipId = EntityId
export type TagId = EntityId
export type BackupRunId = EntityId
