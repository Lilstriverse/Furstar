import { PLACE_CODES, REALM_CODES } from '@shared/contracts'
import type { Place } from '@shared/contracts'
import type { ArchiveSnapshot } from '@renderer/data/archive-types'
import {
  collectAncestorCodes,
  getPlaceDisplayName,
  type CharacterRow
} from '@renderer/data/archive-view'

export interface DirectoryGroup {
  id: string
  title: string
  hint: string
  entries: CharacterRow[]
}

/**
 * 现实层内的目录分组顺序（A2 Wave 1 约定）：
 * 可观测宇宙 → 太阳系 → 玫瑰星云 → J0040+41。
 * 分组落在“有效出现记录”的祖先链上，同一角色只进一个组。
 */
const REAL_SECTION_PLACE_CODES: readonly string[] = [
  PLACE_CODES.observableUniverse,
  PLACE_CODES.solarSystem,
  PLACE_CODES.rosetteNebula,
  PLACE_CODES.andromedaBlackHole
]

function findPlaceByCode(snapshot: ArchiveSnapshot, code: string): Place | undefined {
  return snapshot.places.find((place) => place.code === code)
}

export function buildDirectoryGroups(
  rows: readonly CharacterRow[],
  snapshot: ArchiveSnapshot
): DirectoryGroup[] {
  const groups: DirectoryGroup[] = []
  const groupById = new Map<string, DirectoryGroup>()

  const addGroup = (id: string, title: string, hint: string): DirectoryGroup => {
    const group: DirectoryGroup = { id, title, hint, entries: [] }
    groups.push(group)
    groupById.set(id, group)
    return group
  }

  const placesById = new Map(snapshot.places.map((place) => [place.id, place]))
  const realmsById = new Map(snapshot.realms.map((realm) => [realm.id, realm]))
  const realmsByCode = new Map(snapshot.realms.map((realm) => [realm.code, realm]))

  for (const code of REAL_SECTION_PLACE_CODES) {
    const place = findPlaceByCode(snapshot, code)
    if (!place) continue
    addGroup(`place:${code}`, getPlaceDisplayName(place), '现实宇宙 · 按当前地点归组')
  }

  const darkRealm = realmsByCode.get(REALM_CODES.dark)
  const fourDRealm = realmsByCode.get(REALM_CODES.fourD)
  addGroup(`realm:${REALM_CODES.dark}`, darkRealm?.name ?? '暗宇宙', '现实地点的镜像覆盖层')
  addGroup(
    `realm:${REALM_CODES.fourD}`,
    fourDRealm?.name ?? '四维宇宙',
    '独立宇宙 · 使用自己的地点'
  )
  addGroup('scope:cross_realm', '探索', '可跨宇宙移动的探索者')
  addGroup('unplaced', '未定位', '尚未完成放置的角色草稿')

  // 同一角色只按当前有效出现记录归入一个组；额外的 seen 集合兜底，防止快照重复行。
  const placedCharacterIds = new Set<string>()

  for (const row of rows) {
    if (placedCharacterIds.has(row.character.id)) continue
    placedCharacterIds.add(row.character.id)

    let target: DirectoryGroup | undefined

    if (row.character.movementScope === 'cross_realm') {
      target = groupById.get('scope:cross_realm')
    } else if (!row.placement) {
      target = groupById.get('unplaced')
    } else {
      const realmCode = realmsById.get(row.placement.realmId)?.code
      if (realmCode === REALM_CODES.dark) {
        target = groupById.get(`realm:${REALM_CODES.dark}`)
      } else if (realmCode === REALM_CODES.fourD) {
        target = groupById.get(`realm:${REALM_CODES.fourD}`)
      } else {
        const ancestorCodes = collectAncestorCodes(row.placement.placeId, placesById)
        const matchedCode = ancestorCodes.find((code) => REAL_SECTION_PLACE_CODES.includes(code))
        target =
          groupById.get(`place:${matchedCode ?? PLACE_CODES.observableUniverse}`) ??
          groupById.get(`place:${PLACE_CODES.observableUniverse}`)
      }
    }

    target?.entries.push(row)
  }

  for (const group of groups) {
    group.entries.sort((left, right) =>
      left.character.name.localeCompare(right.character.name, 'zh-CN')
    )
  }

  return groups
}
