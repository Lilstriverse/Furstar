import type { CharacterPlacement } from '../contracts/placement'

/** 暗宇宙/现实层隔离完全由 placement.realmId 决定；渲染层不得自行推断。 */
export function isPlacementVisibleInRealm(
  placement: Pick<CharacterPlacement, 'realmId'>,
  realmId: string
): boolean {
  return placement.realmId === realmId
}

export function filterActivePlacementsForRealm(
  placements: readonly CharacterPlacement[],
  realmId: string
): CharacterPlacement[] {
  return placements.filter(
    (placement) => placement.endedAt === null && isPlacementVisibleInRealm(placement, realmId)
  )
}

export function groupActivePlacementsByPlace(
  placements: readonly CharacterPlacement[]
): Map<string, CharacterPlacement[]> {
  const groups = new Map<string, CharacterPlacement[]>()
  for (const placement of placements) {
    if (placement.endedAt !== null) continue
    const group = groups.get(placement.placeId)
    if (group) {
      group.push(placement)
    } else {
      groups.set(placement.placeId, [placement])
    }
  }
  return groups
}
