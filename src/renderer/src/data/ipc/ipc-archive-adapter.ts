import type {
  AppSettings,
  CharacterDetail,
  CharacterSummary,
  CreateCharacterInput,
  Place,
  PlaceNode,
  SetPlacementInput,
  UpdateCharacterInput,
  UserProfile
} from '@shared/contracts'
import { ERROR_CODES } from '@shared/contracts'
import type { ArchiveAdapter, ArchiveSnapshot, ProfilePatch, SettingsPatch } from '../archive-types'
import { ArchiveError, requireFurstarApi, unwrapResult } from './furstar-client'

/** PlaceNode 树递归展平；暗宇宙复用现实地点，按 id 去重。 */
function flattenPlaceTree(nodes: readonly PlaceNode[]): Place[] {
  const out: Place[] = []

  const visit = (node: PlaceNode): void => {
    const { children, ...place } = node
    out.push(place)
    children.forEach(visit)
  }

  nodes.forEach(visit)
  return out
}

function dedupeById<T extends { id: string }>(items: readonly T[]): T[] {
  const seen = new Set<string>()
  return items.filter((item) => {
    if (seen.has(item.id)) return false
    seen.add(item.id)
    return true
  })
}

function summaryFromDetail(detail: CharacterDetail, place: Place | null): CharacterSummary {
  return {
    id: detail.character.id,
    name: detail.character.name,
    species: detail.character.species,
    avatarMediaId: detail.character.avatarMediaId,
    statusId: detail.character.currentStatusId,
    statusLabel: detail.status?.label ?? '未设定',
    statusColor: detail.status?.color ?? '#9BA3B4',
    realmId: detail.placement?.realmId ?? detail.character.homeRealmId,
    placeId: detail.placement?.placeId ?? '',
    placeName: place?.name ?? '未定位',
    canonState: detail.character.canonState
  }
}

/**
 * 真实资料库 adapter（Wave 3B）。
 *
 * 组合冻结的 window.furstar IPC 通道；故事、生命线、稿件、画师与稿件关联
 * 在 Wave 3 没有真实通道，因此返回空数组，界面显示空状态，不混入任何 mock 数据。
 */
export const ipcArchiveAdapter: ArchiveAdapter = {
  async loadSnapshot(): Promise<ArchiveSnapshot> {
    const api = requireFurstarApi()

    const [realms, scenes, statuses, settings] = await Promise.all([
      api.realm.list().then(unwrapResult),
      api.scene.list().then(unwrapResult),
      api.status.list().then(unwrapResult),
      api.settings.get().then(unwrapResult)
    ])

    const placeTrees = await Promise.all(
      realms.map((realm) => api.place.tree({ realmId: realm.id }).then(unwrapResult))
    )
    const places = dedupeById(placeTrees.flatMap(flattenPlaceTree))

    const summaries = await api.character.list({ includeDeleted: false }).then(unwrapResult)
    const details = await Promise.all(
      summaries.map((summary) => api.character.get({ characterId: summary.id }).then(unwrapResult))
    )

    const resolved = details.filter((detail): detail is CharacterDetail => detail !== null)

    return {
      realms,
      places,
      scenes,
      statuses,
      characters: resolved.map((detail) => detail.character),
      placements: resolved
        .map((detail) => detail.placement)
        .filter((placement) => placement !== null),
      quotes: resolved.flatMap((detail) => detail.quotes),
      stories: [],
      timelineEvents: [],
      artists: [],
      artworks: [],
      artworkCharacters: [],
      settings
    }
  },

  async createCharacter(input: CreateCharacterInput): Promise<CharacterSummary> {
    const api = requireFurstarApi()
    const detail = unwrapResult(await api.character.create(input))

    const place = detail.placement
      ? unwrapResult(await api.place.get({ placeId: detail.placement.placeId }))
      : null

    return summaryFromDetail(detail, place)
  },

  async updateCharacter(input: UpdateCharacterInput): Promise<CharacterDetail> {
    const api = requireFurstarApi()
    return unwrapResult(await api.character.update(input))
  },

  async getCharacterDetail(characterId: string): Promise<CharacterDetail | null> {
    const api = requireFurstarApi()
    return unwrapResult(await api.character.get({ characterId }))
  },

  async setPlacement(input: SetPlacementInput): Promise<CharacterDetail> {
    const api = requireFurstarApi()
    unwrapResult(await api.character.setPlacement(input))
    const detail = unwrapResult(await api.character.get({ characterId: input.characterId }))
    if (!detail) {
      throw new ArchiveError(ERROR_CODES.notFound, '移动后无法读取角色资料。')
    }
    return detail
  },

  async updateProfile(patch: ProfilePatch): Promise<UserProfile> {
    const api = requireFurstarApi()
    const current = unwrapResult(await api.settings.get())

    const input = {
      displayName: patch.displayName?.trim() || current.profile.displayName,
      signature: patch.signature ?? current.profile.signature,
      bio: patch.bio ?? current.profile.bio,
      avatarMediaId:
        patch.avatarMediaId !== undefined ? patch.avatarMediaId : current.profile.avatarMediaId
    }

    return unwrapResult(await api.settings.updateProfile(input))
  },

  async updateSettings(patch: SettingsPatch): Promise<AppSettings> {
    const api = requireFurstarApi()
    const current = unwrapResult(await api.settings.get())
    let latest = current.settings

    const touchesDisplay = patch.uiBrightness !== undefined || patch.sceneBrightness !== undefined
    if (touchesDisplay) {
      latest = unwrapResult(
        await api.settings.updateDisplay({
          uiBrightness: patch.uiBrightness ?? latest.uiBrightness,
          sceneBrightness: patch.sceneBrightness ?? latest.sceneBrightness
        })
      )
    }

    const touchesMusic =
      patch.musicVolume !== undefined ||
      patch.currentPlaylistId !== undefined ||
      patch.currentTrackId !== undefined
    if (touchesMusic) {
      latest = unwrapResult(
        await api.settings.updateMusic({
          musicVolume: patch.musicVolume ?? latest.musicVolume,
          currentPlaylistId:
            patch.currentPlaylistId !== undefined
              ? patch.currentPlaylistId
              : latest.currentPlaylistId,
          currentTrackId:
            patch.currentTrackId !== undefined ? patch.currentTrackId : latest.currentTrackId
        })
      )
    }

    return latest
  }
}
