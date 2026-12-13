import { PLACE_CAPACITY_BY_CODE } from '../contracts/constants'
import type { CharacterPlacement } from '../contracts/placement'
import { domainFail, domainOk, type DomainCheck } from './result'

/** 地点容量：显式覆盖优先，否则使用 places.max_active_characters；null 表示不限。 */
export function getPlaceCapacity(
  placeCode: string,
  maxActiveCharacters: number | null
): number | null {
  return PLACE_CAPACITY_BY_CODE[placeCode] ?? maxActiveCharacters
}

export function countActivePlacementsAt(
  placements: readonly CharacterPlacement[],
  realmId: string,
  placeId: string
): number {
  return placements.filter(
    (placement) =>
      placement.endedAt === null && placement.realmId === realmId && placement.placeId === placeId
  ).length
}

export function checkPlaceCapacity(
  placeCode: string,
  maxActiveCharacters: number | null,
  activeCount: number
): DomainCheck {
  const capacity = getPlaceCapacity(placeCode, maxActiveCharacters)
  if (capacity === null) return domainOk()
  if (activeCount < capacity) return domainOk()
  return domainFail('CAPACITY_EXCEEDED', '这个地点已经达到角色数量上限。')
}
