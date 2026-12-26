import { z } from 'zod'
import {
  ARTWORK_MEDIA_ROLE_VALUES,
  CANON_STATE_VALUES,
  MEDIA_DERIVATIVE_KIND_VALUES,
  MOVEMENT_SCOPE_VALUES,
  PLACE_TYPE_VALUES,
  REALM_CODE_VALUES,
  SCENE_CODE_VALUES,
  TIME_KIND_VALUES
} from './constants'

export const identifierSchema = z.string().trim().min(1).max(64)
export const isoDateTimeSchema = z.string().datetime({ offset: true })

const nullableText = (max: number): z.ZodType<string | null> =>
  z.string().trim().max(max).nullable()

export const placementCoordinateSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('surface_latlon'),
    latitude: z.number().finite().min(-90).max(90),
    longitude: z.number().finite().min(-180).max(180),
    altitudeKm: z.number().finite().nonnegative().nullable().optional()
  }),
  z.object({
    kind: z.literal('space_xyz'),
    sceneId: identifierSchema,
    x: z.number().finite().min(-1).max(1),
    y: z.number().finite().min(-1).max(1),
    z: z.number().finite().min(-1).max(1)
  }),
  z.object({
    kind: z.literal('anchor'),
    sceneId: identifierSchema.nullable().optional()
  })
])

export type PlacementCoordinateInput = z.infer<typeof placementCoordinateSchema>

export const createCharacterInputSchema = z.object({
  name: z.string().trim().min(1).max(80),
  species: z.string().trim().max(80).optional(),
  avatarMediaId: identifierSchema.nullable().optional(),
  ageNumber: z.number().int().min(0).max(100000).nullable().optional(),
  birthdayText: nullableText(120).optional(),
  message: nullableText(2000).optional(),
  statusId: identifierSchema.optional(),
  realmId: identifierSchema,
  placeId: identifierSchema,
  coordinate: placementCoordinateSchema,
  movementScope: z.enum(MOVEMENT_SCOPE_VALUES).default('fixed'),
  canonState: z.enum(CANON_STATE_VALUES).default('draft')
})

export type CreateCharacterInput = z.infer<typeof createCharacterInputSchema>

export const updateCharacterInputSchema = z.object({
  characterId: identifierSchema,
  patch: z
    .object({
      name: z.string().trim().min(1).max(80).optional(),
      species: z.string().trim().max(80).optional(),
      avatarMediaId: identifierSchema.nullable().optional(),
      ageNumber: z.number().int().min(0).max(100000).nullable().optional(),
      birthdayText: nullableText(120).optional(),
      message: nullableText(2000).optional(),
      statusId: identifierSchema.optional(),
      canonState: z.enum(CANON_STATE_VALUES).optional()
    })
    .refine((patch) => Object.keys(patch).length > 0, {
      message: '至少需要修改一个字段'
    })
})

export type UpdateCharacterInput = z.infer<typeof updateCharacterInputSchema>

export const setPlacementInputSchema = z.object({
  characterId: identifierSchema,
  realmId: identifierSchema,
  placeId: identifierSchema,
  coordinate: placementCoordinateSchema
})

export type SetPlacementInput = z.infer<typeof setPlacementInputSchema>

export const listCharactersInputSchema = z.object({
  realmId: identifierSchema.optional(),
  placeId: identifierSchema.optional(),
  statusId: identifierSchema.optional(),
  canonState: z.enum(CANON_STATE_VALUES).optional(),
  tagIds: z.array(identifierSchema).optional(),
  text: z.string().trim().max(200).optional(),
  includeDeleted: z.boolean().default(false)
})

export type ListCharactersInput = z.infer<typeof listCharactersInputSchema>

export const sceneMarkersQuerySchema = z.object({
  realmId: identifierSchema,
  sceneCode: z.enum(SCENE_CODE_VALUES),
  placeId: identifierSchema.optional()
})

export type SceneMarkersQuery = z.infer<typeof sceneMarkersQuerySchema>

export const createPlaceInputSchema = z.object({
  realmId: identifierSchema,
  parentId: identifierSchema.nullable().optional(),
  code: identifierSchema,
  name: z.string().trim().min(1).max(120),
  nameEn: z.string().trim().max(120).nullable().optional(),
  placeType: z.enum(PLACE_TYPE_VALUES),
  description: z.string().trim().max(4000).default(''),
  allowCharacterCreation: z.boolean().default(true),
  maxActiveCharacters: z.number().int().min(0).nullable().optional(),
  displayColor: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, '颜色必须是 #RRGGBB')
    .nullable()
    .optional(),
  sortOrder: z.number().int().default(0)
})

export type CreatePlaceInput = z.infer<typeof createPlaceInputSchema>

export const updatePlaceInputSchema = z.object({
  placeId: identifierSchema,
  patch: z.object({
    name: z.string().trim().min(1).max(120).optional(),
    nameEn: z.string().trim().max(120).nullable().optional(),
    description: z.string().trim().max(4000).optional(),
    allowCharacterCreation: z.boolean().optional(),
    maxActiveCharacters: z.number().int().min(0).nullable().optional(),
    displayColor: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/, '颜色必须是 #RRGGBB')
      .nullable()
      .optional(),
    sortOrder: z.number().int().optional()
  })
})

export type UpdatePlaceInput = z.infer<typeof updatePlaceInputSchema>

export const createStoryDocumentInputSchema = z.object({
  characterId: identifierSchema,
  title: z.string().trim().min(1).max(160),
  stageLabel: z.string().trim().max(80).nullable().optional(),
  contentJson: z.string().max(1_000_000).default('{"type":"doc","content":[]}'),
  sortOrder: z.number().int().min(0).optional()
})

export const updateStoryDocumentInputSchema = z.object({
  documentId: identifierSchema,
  patch: z.object({
    title: z.string().trim().min(1).max(160).optional(),
    stageLabel: z.string().trim().max(80).nullable().optional(),
    contentJson: z.string().max(1_000_000).optional(),
    sortOrder: z.number().int().min(0).optional()
  })
})

export const reorderInputSchema = z.object({
  characterId: identifierSchema,
  orderedIds: z.array(identifierSchema).min(1)
})

export const createTimelineEventInputSchema = z.object({
  characterId: identifierSchema,
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().max(8000).default(''),
  timeDisplay: z.string().trim().max(120).default(''),
  timeKind: z.enum(TIME_KIND_VALUES).default('unknown'),
  placeId: identifierSchema.nullable().optional(),
  storyDocumentId: identifierSchema.nullable().optional(),
  sortIndex: z.number().int().min(0).optional()
})

export const updateTimelineEventInputSchema = z.object({
  eventId: identifierSchema,
  patch: z.object({
    title: z.string().trim().min(1).max(160).optional(),
    description: z.string().trim().max(8000).optional(),
    timeDisplay: z.string().trim().max(120).optional(),
    timeKind: z.enum(TIME_KIND_VALUES).optional(),
    placeId: identifierSchema.nullable().optional(),
    storyDocumentId: identifierSchema.nullable().optional(),
    sortIndex: z.number().int().min(0).optional()
  })
})

export const attachMediaInputSchema = z.object({
  mediaId: identifierSchema,
  caption: z.string().trim().max(400).nullable().optional(),
  sortOrder: z.number().int().min(0).default(0)
})

export const createArtworkInputSchema = z.object({
  title: z.string().trim().min(1).max(160),
  artistId: identifierSchema.nullable().optional(),
  dateDisplay: z.string().trim().max(80).default(''),
  priceMinor: z.number().int().min(0).nullable().optional(),
  currencyCode: z
    .string()
    .trim()
    .length(3)
    .regex(/^[A-Za-z]{3}$/, '币种必须是 3 位字母代码')
    .nullable()
    .optional(),
  licenseText: z.string().trim().max(2000).nullable().optional(),
  commissionStatus: z.string().trim().max(120).nullable().optional(),
  notes: z.string().trim().max(4000).nullable().optional(),
  characterIds: z.array(identifierSchema).default([]),
  mediaIds: z.array(identifierSchema).default([])
})

export const updateArtworkInputSchema = z.object({
  artworkId: identifierSchema,
  patch: z.object({
    title: z.string().trim().min(1).max(160).optional(),
    artistId: identifierSchema.nullable().optional(),
    dateDisplay: z.string().trim().max(80).optional(),
    priceMinor: z.number().int().min(0).nullable().optional(),
    currencyCode: z
      .string()
      .trim()
      .length(3)
      .regex(/^[A-Za-z]{3}$/, '币种必须是 3 位字母代码')
      .nullable()
      .optional(),
    licenseText: z.string().trim().max(2000).nullable().optional(),
    commissionStatus: z.string().trim().max(120).nullable().optional(),
    notes: z.string().trim().max(4000).nullable().optional()
  })
})

export const characterIdInputSchema = z.object({ characterId: identifierSchema })

export const storyDocumentIdInputSchema = z.object({ documentId: identifierSchema })

export const timelineEventIdInputSchema = z.object({ eventId: identifierSchema })

export const artworkIdInputSchema = z.object({ artworkId: identifierSchema })

export const quoteIdInputSchema = z.object({ quoteId: identifierSchema })

export const relationshipIdInputSchema = z.object({ relationshipId: identifierSchema })

export const listArtworksInputSchema = z.object({
  characterId: identifierSchema.optional(),
  includeDeleted: z.boolean().optional()
})

export const attachTimelineMediaInputSchema = attachMediaInputSchema.extend({
  eventId: identifierSchema
})

export const attachArtworkMediaInputSchema = attachMediaInputSchema.extend({
  artworkId: identifierSchema,
  role: z.enum(ARTWORK_MEDIA_ROLE_VALUES).optional()
})

export const detachTimelineMediaInputSchema = z.object({
  eventId: identifierSchema,
  mediaId: identifierSchema
})

export const detachArtworkMediaInputSchema = z.object({
  artworkId: identifierSchema,
  mediaId: identifierSchema
})

export const createArtistInputSchema = z.object({
  name: z.string().trim().min(1).max(120),
  contact: nullableText(240).optional(),
  notes: nullableText(4000).optional()
})

export const updateArtistInputSchema = z.object({
  artistId: identifierSchema,
  patch: z
    .object({
      name: z.string().trim().min(1).max(120).optional(),
      contact: nullableText(240).optional(),
      notes: nullableText(4000).optional()
    })
    .refine((patch) => Object.keys(patch).length > 0, {
      message: '至少需要修改一个字段'
    })
})

export const createQuoteInputSchema = z.object({
  characterId: identifierSchema,
  content: z.string().trim().min(1).max(4000),
  sortOrder: z.number().int().min(0).optional()
})

export const updateQuoteInputSchema = z.object({
  quoteId: identifierSchema,
  patch: z
    .object({
      content: z.string().trim().min(1).max(4000).optional(),
      sortOrder: z.number().int().min(0).optional()
    })
    .refine((patch) => Object.keys(patch).length > 0, {
      message: '至少需要修改一个字段'
    })
})

export const createRelationshipInputSchema = z
  .object({
    sourceCharacterId: identifierSchema,
    targetCharacterId: identifierSchema,
    label: z.string().trim().min(1).max(80),
    note: nullableText(2000).optional(),
    sortOrder: z.number().int().min(0).optional()
  })
  .refine((input) => input.sourceCharacterId !== input.targetCharacterId, {
    message: '关系不能指向角色自己',
    path: ['targetCharacterId']
  })

export const updateRelationshipInputSchema = z.object({
  relationshipId: identifierSchema,
  patch: z
    .object({
      label: z.string().trim().min(1).max(80).optional(),
      note: nullableText(2000).optional(),
      sortOrder: z.number().int().min(0).optional()
    })
    .refine((patch) => Object.keys(patch).length > 0, {
      message: '至少需要修改一个字段'
    })
})

export const listRelationshipsInputSchema = z.object({
  characterId: identifierSchema.optional()
})

export const searchQuerySchema = z.object({
  text: z.string().trim().max(200).default(''),
  filters: z
    .object({
      realmId: identifierSchema.optional(),
      placeId: identifierSchema.optional(),
      species: z.string().trim().max(80).optional(),
      statusId: identifierSchema.optional(),
      canonState: z.enum(CANON_STATE_VALUES).optional(),
      tagIds: z.array(identifierSchema).optional(),
      hasArtwork: z.boolean().optional(),
      hasTimelineMedia: z.boolean().optional(),
      kinds: z
        .array(z.enum(['character', 'place', 'story', 'event', 'artwork', 'quote']))
        .optional()
    })
    .optional()
})

export const updateProfileInputSchema = z.object({
  displayName: z.string().trim().min(1).max(80),
  signature: z.string().trim().max(200).default(''),
  bio: z.string().trim().max(2000).default(''),
  avatarMediaId: identifierSchema.nullable().optional()
})

export const updateDisplaySettingsInputSchema = z.object({
  uiBrightness: z.number().int().min(0).max(100),
  sceneBrightness: z.number().int().min(0).max(100)
})

export const updateMusicSettingsInputSchema = z.object({
  musicVolume: z.number().int().min(0).max(100),
  currentPlaylistId: identifierSchema.nullable().optional(),
  currentTrackId: identifierSchema.nullable().optional()
})

export const pickDirectoryInputSchema = z.object({
  mode: z.enum(['open', 'create'])
})

export type PickDirectoryInput = z.infer<typeof pickDirectoryInputSchema>

export const pickImageInputSchema = z.object({
  purpose: z.enum(['avatar', 'artwork', 'timeline']).optional()
})

export const setFullscreenInputSchema = z.object({
  fullscreen: z.boolean()
})

export type PickImageInput = z.infer<typeof pickImageInputSchema>
export type SetFullscreenInput = z.infer<typeof setFullscreenInputSchema>

export const vaultPathSchema = z.string().trim().min(1).max(1024)

export const openVaultInputSchema = z.object({ vaultPath: vaultPathSchema })

export const createVaultInputSchema = z.object({
  vaultPath: vaultPathSchema,
  displayName: z.string().trim().max(80).optional()
})

export const restoreInputSchema = z.object({
  backupPath: vaultPathSchema,
  targetPath: vaultPathSchema
})

export const mediaImportInputSchema = z.object({
  sourcePath: vaultPathSchema,
  /** 可选：导入后关联的角色；实际业务由 A1 实现 */
  characterId: identifierSchema.nullable().optional()
})

export const musicImportAudioInputSchema = z.object({
  sourcePath: vaultPathSchema,
  playlistId: identifierSchema,
  title: z.string().trim().min(1).max(160).optional()
})

export const musicAddTrackToPlaylistInputSchema = z.object({
  playlistId: identifierSchema,
  trackId: identifierSchema
})

export const musicRemoveTrackFromPlaylistInputSchema = z.object({
  playlistId: identifierSchema,
  trackId: identifierSchema
})

export const musicDeleteTrackInputSchema = z.object({
  trackId: identifierSchema
})

export const mediaDerivativeKindSchema = z.enum(MEDIA_DERIVATIVE_KIND_VALUES)

export const realmCodeSchema = z.enum(REALM_CODE_VALUES)

export type AttachMediaInput = z.infer<typeof attachMediaInputSchema>
export type CreateStoryDocumentInput = z.infer<typeof createStoryDocumentInputSchema>
export type UpdateStoryDocumentInput = z.infer<typeof updateStoryDocumentInputSchema>
export type ReorderInput = z.infer<typeof reorderInputSchema>
export type CreateTimelineEventInput = z.infer<typeof createTimelineEventInputSchema>
export type UpdateTimelineEventInput = z.infer<typeof updateTimelineEventInputSchema>
export type CreateArtworkInput = z.infer<typeof createArtworkInputSchema>
export type UpdateArtworkInput = z.infer<typeof updateArtworkInputSchema>
export type CharacterIdInput = z.infer<typeof characterIdInputSchema>
export type StoryDocumentIdInput = z.infer<typeof storyDocumentIdInputSchema>
export type TimelineEventIdInput = z.infer<typeof timelineEventIdInputSchema>
export type ArtworkIdInput = z.infer<typeof artworkIdInputSchema>
export type QuoteIdInput = z.infer<typeof quoteIdInputSchema>
export type RelationshipIdInput = z.infer<typeof relationshipIdInputSchema>
export type ListArtworksInput = z.infer<typeof listArtworksInputSchema>
export type AttachTimelineMediaInput = z.infer<typeof attachTimelineMediaInputSchema>
export type AttachArtworkMediaInput = z.infer<typeof attachArtworkMediaInputSchema>
export type DetachTimelineMediaInput = z.infer<typeof detachTimelineMediaInputSchema>
export type DetachArtworkMediaInput = z.infer<typeof detachArtworkMediaInputSchema>
export type CreateArtistInput = z.infer<typeof createArtistInputSchema>
export type UpdateArtistInput = z.infer<typeof updateArtistInputSchema>
export type CreateQuoteInput = z.infer<typeof createQuoteInputSchema>
export type UpdateQuoteInput = z.infer<typeof updateQuoteInputSchema>
export type CreateRelationshipInput = z.infer<typeof createRelationshipInputSchema>
export type UpdateRelationshipInput = z.infer<typeof updateRelationshipInputSchema>
export type ListRelationshipsInput = z.infer<typeof listRelationshipsInputSchema>
export type SearchQueryInput = z.infer<typeof searchQuerySchema>
export type UpdateProfileInput = z.infer<typeof updateProfileInputSchema>
export type UpdateDisplaySettingsInput = z.infer<typeof updateDisplaySettingsInputSchema>
export type UpdateMusicSettingsInput = z.infer<typeof updateMusicSettingsInputSchema>
export type OpenVaultInput = z.infer<typeof openVaultInputSchema>
export type CreateVaultInput = z.infer<typeof createVaultInputSchema>
export type RestoreInput = z.infer<typeof restoreInputSchema>
export type MediaImportInput = z.infer<typeof mediaImportInputSchema>
export type MusicImportAudioInput = z.infer<typeof musicImportAudioInputSchema>
export type MusicAddTrackToPlaylistInput = z.infer<typeof musicAddTrackToPlaylistInputSchema>
export type MusicRemoveTrackFromPlaylistInput = z.infer<
  typeof musicRemoveTrackFromPlaylistInputSchema
>
export type MusicDeleteTrackInput = z.infer<typeof musicDeleteTrackInputSchema>
