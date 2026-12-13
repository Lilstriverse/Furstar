import { z } from 'zod'
import type { AppInfo } from '../../shared/contracts/app'
import { BACKUP_KIND_VALUES, SCENE_CODE_VALUES } from '../../shared/contracts/constants'
import type { IpcChannel, IpcResponse } from '../../shared/contracts/ipc'
import {
  createCharacterInputSchema,
  createPlaceInputSchema,
  createVaultInputSchema,
  identifierSchema,
  listCharactersInputSchema,
  mediaImportInputSchema,
  openVaultInputSchema,
  pickDirectoryInputSchema,
  pickImageInputSchema,
  sceneMarkersQuerySchema,
  searchQuerySchema,
  setPlacementInputSchema,
  updateCharacterInputSchema,
  updateDisplaySettingsInputSchema,
  updateMusicSettingsInputSchema,
  updatePlaceInputSchema,
  updateProfileInputSchema
} from '../../shared/contracts/inputs'
import type { ApiResult } from '../../shared/contracts/errors'
import type { PickImageResult } from '../../shared/contracts/media'
import type { PickDirectoryResult } from '../../shared/contracts/vault'
import { ServiceError, toFurstarError, validationError } from '../errors'
import type { BackupService } from '../services/backup/backup-service'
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
import { listRealms } from '../services/database/repositories/realms'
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
import type { MediaPickerGate } from '../services/media/picker-gate'
import type { MediaService } from '../services/media/media-service'
import { assertMediaSourceAllowed, assertVaultAccessAllowed } from '../services/vault/paths'
import type { VaultService } from '../services/vault/vault-service'

export interface IpcRouterDependencies {
  vault: VaultService
  backup: BackupService
  media: MediaService
  picker: MediaPickerGate
  appInfo: () => AppInfo
  pickDirectory: (input: { mode: 'open' | 'create' }) => Promise<PickDirectoryResult>
  pickImage: (input: { purpose?: 'avatar' | 'artwork' | 'timeline' }) => Promise<PickImageResult>
  quit: () => void
}

export const IMPLEMENTED_CHANNELS = [
  'app.info',
  'app.quit',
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
  'search.query',
  'search.rebuildIndex',
  'settings.get',
  'settings.updateProfile',
  'settings.updateDisplay',
  'settings.updateMusic',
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
