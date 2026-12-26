import { z } from 'zod'
import type { AppInfo } from '../../shared/contracts/app'
import { BACKUP_KIND_VALUES, SCENE_CODE_VALUES } from '../../shared/contracts/constants'
import type { IpcChannel, IpcResponse } from '../../shared/contracts/ipc'
import {
  attachArtworkMediaInputSchema,
  attachTimelineMediaInputSchema,
  artworkIdInputSchema,
  characterIdInputSchema,
  createArtistInputSchema,
  createArtworkInputSchema,
  createCharacterInputSchema,
  createPlaceInputSchema,
  createQuoteInputSchema,
  createRelationshipInputSchema,
  createStoryDocumentInputSchema,
  createTimelineEventInputSchema,
  createVaultInputSchema,
  detachArtworkMediaInputSchema,
  detachTimelineMediaInputSchema,
  identifierSchema,
  listArtworksInputSchema,
  listCharactersInputSchema,
  listRelationshipsInputSchema,
  mediaImportInputSchema,
  musicAddTrackToPlaylistInputSchema,
  musicDeleteTrackInputSchema,
  musicImportAudioInputSchema,
  musicRemoveTrackFromPlaylistInputSchema,
  openVaultInputSchema,
  pickDirectoryInputSchema,
  pickImageInputSchema,
  quoteIdInputSchema,
  relationshipIdInputSchema,
  reorderInputSchema,
  sceneMarkersQuerySchema,
  searchQuerySchema,
  setFullscreenInputSchema,
  setPlacementInputSchema,
  storyDocumentIdInputSchema,
  timelineEventIdInputSchema,
  updateArtistInputSchema,
  updateArtworkInputSchema,
  updateCharacterInputSchema,
  updateDisplaySettingsInputSchema,
  updateMusicSettingsInputSchema,
  updatePlaceInputSchema,
  updateProfileInputSchema,
  updateQuoteInputSchema,
  updateRelationshipInputSchema,
  updateStoryDocumentInputSchema,
  updateTimelineEventInputSchema
} from '../../shared/contracts/inputs'
import type { ApiResult } from '../../shared/contracts/errors'
import type { PickImageResult } from '../../shared/contracts/media'
import type { PickAudioResult } from '../../shared/contracts/music'
import type { PickDirectoryResult } from '../../shared/contracts/vault'
import { ServiceError, toFurstarError, validationError } from '../errors'
import type { BackupService } from '../services/backup/backup-service'
import { createArtist, listArtists, updateArtist } from '../services/database/repositories/artists'
import {
  attachArtworkMedia,
  createArtwork,
  detachArtworkMedia,
  listArtworkMedia,
  listArtworks,
  listArtworksByCharacter,
  softDeleteArtwork,
  updateArtwork
} from '../services/database/repositories/artworks'
import {
  createCharacter,
  getCharacterDetail,
  getCharacterQuotes,
  listCharacters,
  setCharacterPlacement,
  setCharacterStatus,
  softDeleteCharacter,
  updateCharacter
} from '../services/database/repositories/characters'
import {
  createPlace,
  getPlaceById,
  listPlaceTree,
  updatePlace
} from '../services/database/repositories/places'
import {
  createQuote,
  deleteQuote,
  listQuotesByCharacter,
  reorderQuotes,
  updateQuote
} from '../services/database/repositories/quotes'
import {
  addTrackToPlaylist,
  deleteTrack,
  importAudioTrack,
  listMusicLibrary,
  removeTrackFromPlaylist
} from '../services/database/repositories/music'
import { listRealms } from '../services/database/repositories/realms'
import {
  createRelationship,
  deleteRelationship,
  listRelationships,
  updateRelationship
} from '../services/database/repositories/relationships'
import {
  getSceneByCode,
  getSceneMarkers,
  listScenes
} from '../services/database/repositories/scenes'
import { rebuildSearchIndex, searchDocuments } from '../services/database/repositories/search'
import {
  getSettingsSnapshot,
  updateDisplaySettings,
  updateMusicSettings,
  updateProfile
} from '../services/database/repositories/settings'
import { listStatuses } from '../services/database/repositories/statuses'
import {
  createStoryDocument,
  listStoryDocumentsByCharacter,
  reorderStoryDocuments,
  softDeleteStoryDocument,
  updateStoryDocument
} from '../services/database/repositories/stories'
import {
  attachTimelineMedia,
  createTimelineEvent,
  detachTimelineMedia,
  listTimelineEventMedia,
  listTimelineEventsByCharacter,
  reorderTimelineEvents,
  softDeleteTimelineEvent,
  updateTimelineEvent
} from '../services/database/repositories/timeline'
import type { MediaPickerGate } from '../services/media/picker-gate'
import type { MediaService } from '../services/media/media-service'
import type { MusicService } from '../services/music/music-service'
import {
  assertAudioSourceAllowed,
  assertMediaSourceAllowed,
  assertVaultAccessAllowed
} from '../services/vault/paths'
import type { VaultService } from '../services/vault/vault-service'

export interface IpcRouterDependencies {
  vault: VaultService
  backup: BackupService
  media: MediaService
  picker: MediaPickerGate
  audioPicker: MediaPickerGate
  musicService: MusicService
  appInfo: () => AppInfo
  pickDirectory: (input: { mode: 'open' | 'create' }) => Promise<PickDirectoryResult>
  pickImage: (input: { purpose?: 'avatar' | 'artwork' | 'timeline' }) => Promise<PickImageResult>
  pickAudio: () => Promise<PickAudioResult>
  setFullscreen: (fullscreen: boolean) => { fullscreen: boolean }
  quit: () => void
}

export const IMPLEMENTED_CHANNELS = [
  'app.info',
  'app.quit',
  'app.setFullscreen',
  'vault.open',
  'vault.create',
  'vault.status',
  'vault.pickDirectory',
  'media.pickImage',
  'media.import',
  'realm.list',
  'scene.list',
  'scene.get',
  'scene.getMarkers',
  'place.tree',
  'place.get',
  'place.create',
  'place.update',
  'character.list',
  'character.get',
  'character.create',
  'character.update',
  'character.softDelete',
  'character.setPlacement',
  'character.getQuotes',
  'status.list',
  'status.setCurrent',
  'story.listByCharacter',
  'story.create',
  'story.update',
  'story.reorder',
  'story.softDelete',
  'timeline.listByCharacter',
  'timeline.create',
  'timeline.update',
  'timeline.reorder',
  'timeline.attachMedia',
  'timeline.listMedia',
  'timeline.detachMedia',
  'timeline.softDelete',
  'artwork.list',
  'artwork.listByCharacter',
  'artwork.create',
  'artwork.update',
  'artwork.attachMedia',
  'artwork.listMedia',
  'artwork.detachMedia',
  'artwork.softDelete',
  'artist.list',
  'artist.create',
  'artist.update',
  'quote.listByCharacter',
  'quote.create',
  'quote.update',
  'quote.delete',
  'quote.reorder',
  'relationship.list',
  'relationship.create',
  'relationship.update',
  'relationship.delete',
  'search.query',
  'search.rebuildIndex',
  'settings.get',
  'settings.updateProfile',
  'settings.updateDisplay',
  'settings.updateMusic',
  'music.list',
  'music.pickAudio',
  'music.importAudio',
  'music.addTrackToPlaylist',
  'music.removeTrackFromPlaylist',
  'music.deleteTrack',
  'backup.create',
  'backup.list',
  'backup.restorePreview',
  'backup.restore'
] as const satisfies readonly IpcChannel[]

const sceneGetSchema = z.object({ sceneCode: z.enum(SCENE_CODE_VALUES) })
const placeTreeSchema = z.object({ realmId: identifierSchema })
const placeGetSchema = z.object({ placeId: identifierSchema })
const characterIdSchema = z.object({ characterId: identifierSchema })
const statusSetCurrentSchema = z.object({
  characterId: identifierSchema,
  statusId: identifierSchema
})
const backupCreateSchema = z.object({ kind: z.enum(BACKUP_KIND_VALUES) })
const backupPathSchema = z.object({
  backupPath: z.string().trim().min(1).max(1024)
})
const backupRestoreSchema = z.object({
  backupPath: z.string().trim().min(1).max(1024),
  targetPath: z.string().trim().min(1).max(1024)
})

function parseInput<T>(schema: z.ZodType<T>, payload: unknown): T {
  const result = schema.safeParse(payload)
  if (!result.success) {
    throw validationError(
      result.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message
      }))
    )
  }
  return result.data
}

export class IpcRouter {
  private readonly dependencies: IpcRouterDependencies

  constructor(dependencies: IpcRouterDependencies) {
    this.dependencies = dependencies
  }

  async invoke<K extends IpcChannel>(
    channel: K,
    payload: unknown
  ): Promise<ApiResult<IpcResponse<K>>> {
    try {
      const data = (await this.dispatch(channel, payload)) as IpcResponse<K>
      return { ok: true, data }
    } catch (error) {
      return { ok: false, error: toFurstarError(error) }
    }
  }

  private async dispatch(channel: IpcChannel, payload: unknown): Promise<unknown> {
    const { vault, backup } = this.dependencies

    switch (channel) {
      case 'app.info':
        return this.dependencies.appInfo()
      case 'app.quit':
        this.dependencies.quit()
        return undefined
      case 'app.setFullscreen': {
        const input = parseInput(setFullscreenInputSchema, payload)
        return this.dependencies.setFullscreen(input.fullscreen)
      }

      case 'vault.open':
        return vault.open(parseInput(openVaultInputSchema, payload).vaultPath)
      case 'vault.create': {
        const input = parseInput(createVaultInputSchema, payload)
        return vault.create(input.vaultPath, input.displayName)
      }
      case 'vault.status':
        return vault.status()
      case 'vault.pickDirectory': {
        const picked = await this.dependencies.pickDirectory(
          parseInput(pickDirectoryInputSchema, payload)
        )
        return { path: picked.path === null ? null : assertVaultAccessAllowed(picked.path) }
      }

      case 'media.pickImage': {
        const picked = await this.dependencies.pickImage(parseInput(pickImageInputSchema, payload))
        if (picked.path === null) return { path: null }
        const source = assertMediaSourceAllowed(picked.path)
        this.dependencies.picker.allow(source)
        return { path: source }
      }
      case 'media.import': {
        const input = parseInput(mediaImportInputSchema, payload)
        const sourcePath = this.dependencies.picker.consume(input.sourcePath)
        return this.dependencies.media.importImage(sourcePath)
      }

      case 'realm.list':
        return listRealms(vault.database)

      case 'scene.list':
        return listScenes(vault.database)
      case 'scene.get': {
        const input = parseInput(sceneGetSchema, payload)
        return getSceneByCode(vault.database, input.sceneCode)
      }
      case 'scene.getMarkers':
        return getSceneMarkers(vault.database, parseInput(sceneMarkersQuerySchema, payload))

      case 'place.tree':
        return listPlaceTree(vault.database, parseInput(placeTreeSchema, payload).realmId)
      case 'place.get':
        return getPlaceById(vault.database, parseInput(placeGetSchema, payload).placeId)
      case 'place.create':
        return createPlace(vault.database, parseInput(createPlaceInputSchema, payload))
      case 'place.update':
        return updatePlace(vault.database, parseInput(updatePlaceInputSchema, payload))

      case 'character.list':
        return listCharacters(vault.database, parseInput(listCharactersInputSchema, payload))
      case 'character.get': {
        const input = parseInput(characterIdSchema, payload)
        return getCharacterDetail(vault.database, input.characterId)
      }
      case 'character.create':
        return createCharacter(vault.database, parseInput(createCharacterInputSchema, payload))
      case 'character.update':
        return updateCharacter(vault.database, parseInput(updateCharacterInputSchema, payload))
      case 'character.softDelete':
        return softDeleteCharacter(
          vault.database,
          parseInput(characterIdSchema, payload).characterId
        )
      case 'character.setPlacement':
        return setCharacterPlacement(vault.database, parseInput(setPlacementInputSchema, payload))
      case 'character.getQuotes':
        return getCharacterQuotes(
          vault.database,
          parseInput(characterIdSchema, payload).characterId
        )

      case 'status.list':
        return listStatuses(vault.database)
      case 'status.setCurrent': {
        const input = parseInput(statusSetCurrentSchema, payload)
        return setCharacterStatus(vault.database, input.characterId, input.statusId)
      }

      case 'story.listByCharacter':
        return listStoryDocumentsByCharacter(
          vault.database,
          parseInput(characterIdInputSchema, payload).characterId
        )
      case 'story.create':
        return createStoryDocument(
          vault.database,
          parseInput(createStoryDocumentInputSchema, payload)
        )
      case 'story.update':
        return updateStoryDocument(
          vault.database,
          parseInput(updateStoryDocumentInputSchema, payload)
        )
      case 'story.reorder':
        return reorderStoryDocuments(vault.database, parseInput(reorderInputSchema, payload))
      case 'story.softDelete':
        return softDeleteStoryDocument(
          vault.database,
          parseInput(storyDocumentIdInputSchema, payload).documentId
        )

      case 'timeline.listByCharacter':
        return listTimelineEventsByCharacter(
          vault.database,
          parseInput(characterIdInputSchema, payload).characterId
        )
      case 'timeline.create':
        return createTimelineEvent(
          vault.database,
          parseInput(createTimelineEventInputSchema, payload)
        )
      case 'timeline.update':
        return updateTimelineEvent(
          vault.database,
          parseInput(updateTimelineEventInputSchema, payload)
        )
      case 'timeline.reorder':
        return reorderTimelineEvents(vault.database, parseInput(reorderInputSchema, payload))
      case 'timeline.attachMedia':
        return attachTimelineMedia(
          vault.database,
          parseInput(attachTimelineMediaInputSchema, payload)
        )
      case 'timeline.listMedia':
        return listTimelineEventMedia(
          vault.database,
          parseInput(timelineEventIdInputSchema, payload).eventId
        )
      case 'timeline.detachMedia':
        return detachTimelineMedia(
          vault.database,
          parseInput(detachTimelineMediaInputSchema, payload)
        )
      case 'timeline.softDelete':
        return softDeleteTimelineEvent(
          vault.database,
          parseInput(timelineEventIdInputSchema, payload).eventId
        )

      case 'artwork.list':
        return listArtworks(vault.database, parseInput(listArtworksInputSchema, payload))
      case 'artwork.listByCharacter':
        return listArtworksByCharacter(
          vault.database,
          parseInput(characterIdInputSchema, payload).characterId
        )
      case 'artwork.create':
        return createArtwork(vault.database, parseInput(createArtworkInputSchema, payload))
      case 'artwork.update':
        return updateArtwork(vault.database, parseInput(updateArtworkInputSchema, payload))
      case 'artwork.attachMedia':
        return attachArtworkMedia(
          vault.database,
          parseInput(attachArtworkMediaInputSchema, payload)
        )
      case 'artwork.listMedia':
        return listArtworkMedia(vault.database, parseInput(artworkIdInputSchema, payload).artworkId)
      case 'artwork.detachMedia':
        return detachArtworkMedia(
          vault.database,
          parseInput(detachArtworkMediaInputSchema, payload)
        )
      case 'artwork.softDelete':
        return softDeleteArtwork(
          vault.database,
          parseInput(artworkIdInputSchema, payload).artworkId
        )

      case 'artist.list':
        return listArtists(vault.database)
      case 'artist.create':
        return createArtist(vault.database, parseInput(createArtistInputSchema, payload))
      case 'artist.update':
        return updateArtist(vault.database, parseInput(updateArtistInputSchema, payload))

      case 'quote.listByCharacter':
        return listQuotesByCharacter(
          vault.database,
          parseInput(characterIdInputSchema, payload).characterId
        )
      case 'quote.create':
        return createQuote(vault.database, parseInput(createQuoteInputSchema, payload))
      case 'quote.update':
        return updateQuote(vault.database, parseInput(updateQuoteInputSchema, payload))
      case 'quote.delete':
        return deleteQuote(vault.database, parseInput(quoteIdInputSchema, payload).quoteId)
      case 'quote.reorder':
        return reorderQuotes(vault.database, parseInput(reorderInputSchema, payload))

      case 'relationship.list':
        return listRelationships(vault.database, parseInput(listRelationshipsInputSchema, payload))
      case 'relationship.create':
        return createRelationship(
          vault.database,
          parseInput(createRelationshipInputSchema, payload)
        )
      case 'relationship.update':
        return updateRelationship(
          vault.database,
          parseInput(updateRelationshipInputSchema, payload)
        )
      case 'relationship.delete':
        return deleteRelationship(
          vault.database,
          parseInput(relationshipIdInputSchema, payload).relationshipId
        )

      case 'search.query':
        return searchDocuments(vault.database, parseInput(searchQuerySchema, payload))
      case 'search.rebuildIndex':
        return rebuildSearchIndex(vault.database)

      case 'settings.get':
        return getSettingsSnapshot(vault.database)
      case 'settings.updateProfile':
        return updateProfile(vault.database, parseInput(updateProfileInputSchema, payload))
      case 'settings.updateDisplay':
        return updateDisplaySettings(
          vault.database,
          parseInput(updateDisplaySettingsInputSchema, payload)
        )
      case 'settings.updateMusic':
        return updateMusicSettings(
          vault.database,
          parseInput(updateMusicSettingsInputSchema, payload)
        )

      case 'music.list':
        return listMusicLibrary(vault.database)
      case 'music.pickAudio': {
        const picked = await this.dependencies.pickAudio()
        if (picked.path === null) return { path: null }
        const source = assertAudioSourceAllowed(picked.path)
        this.dependencies.audioPicker.allow(source)
        return { path: source }
      }
      case 'music.importAudio': {
        const input = parseInput(musicImportAudioInputSchema, payload)
        const sourcePath = this.dependencies.audioPicker.consume(
          input.sourcePath,
          '请先通过音乐选择器选择要导入的文件。'
        )
        return importAudioTrack(
          vault.database,
          { ...input, sourcePath },
          this.dependencies.musicService
        )
      }
      case 'music.addTrackToPlaylist':
        return addTrackToPlaylist(
          vault.database,
          parseInput(musicAddTrackToPlaylistInputSchema, payload)
        )
      case 'music.removeTrackFromPlaylist':
        return removeTrackFromPlaylist(
          vault.database,
          parseInput(musicRemoveTrackFromPlaylistInputSchema, payload)
        )
      case 'music.deleteTrack':
        return deleteTrack(
          vault.database,
          parseInput(musicDeleteTrackInputSchema, payload),
          this.dependencies.musicService
        )

      case 'backup.create':
        return backup.create(parseInput(backupCreateSchema, payload).kind)
      case 'backup.list':
        return backup.list()
      case 'backup.restorePreview':
        return backup.restorePreview(parseInput(backupPathSchema, payload).backupPath)
      case 'backup.restore': {
        const input = parseInput(backupRestoreSchema, payload)
        return backup.restore(input.backupPath, input.targetPath)
      }

      default:
        throw new ServiceError('INTERNAL')
    }
  }
}
