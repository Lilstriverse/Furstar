import type { MovementScope, RealmCode } from '../contracts/constants'
import type {
  CharacterPlacement,
  PlacementCoordinate,
  PlacementRequest
} from '../contracts/placement'
import { checkPlaceCapacity } from './capacity'
import { isPlaceCompatibleWithRealm } from './realm'
import { combineChecks, domainFail, domainOk, type DomainCheck } from './result'

export interface PlacementValidationInput {
  character: {
    homeRealmId: string
    movementScope: MovementScope
  }
  targetRealm: {
    id: string
    code: RealmCode
  }
  targetPlace: {
    realmCode: RealmCode
    code: string
    allowCharacterCreation: boolean
    maxActiveCharacters: number | null
  }
  coordinate: PlacementCoordinate
  /** 创建新角色时必须为 false；移动角色时忽略 */
  hasActivePlacement: boolean
  activePlacementsAtTarget: number
}

export function validateCoordinate(coordinate: PlacementCoordinate): DomainCheck {
  switch (coordinate.kind) {
    case 'surface_latlon': {
      const { latitude, longitude, altitudeKm } = coordinate
      if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
        return domainFail('COORDINATE_INVALID', '纬度必须在 -90 到 90 之间。')
      }
      if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
        return domainFail('COORDINATE_INVALID', '经度必须在 -180 到 180 之间。')
      }
      if (altitudeKm != null && (!Number.isFinite(altitudeKm) || altitudeKm < 0)) {
        return domainFail('COORDINATE_INVALID', '高度必须是非负数。')
      }
      return domainOk()
    }
    case 'space_xyz': {
      if (!coordinate.sceneId) {
        return domainFail('COORDINATE_INVALID', '太空坐标必须记录所属场景。')
      }
      const values = [coordinate.x, coordinate.y, coordinate.z]
      if (values.some((value) => !Number.isFinite(value) || value < -1 || value > 1)) {
        return domainFail('COORDINATE_INVALID', '太空坐标必须落在场景归一化范围 [-1, 1] 内。')
      }
      return domainOk()
    }
    case 'anchor':
      return domainOk()
  }
}

export function validatePlacement(
  input: PlacementValidationInput,
  options: { isMove: boolean }
): DomainCheck {
  const checks: DomainCheck[] = [validateCoordinate(input.coordinate)]

  if (!input.targetPlace.allowCharacterCreation) {
    checks.push(domainFail('PLACE_NOT_ALLOWED', '这个地点不允许创建或放置角色。'))
  }

  if (
    input.character.movementScope === 'fixed' &&
    input.targetRealm.id !== input.character.homeRealmId
  ) {
    checks.push(domainFail('REALM_MISMATCH', '普通角色不能跨宇宙移动。'))
  }

  if (!isPlaceCompatibleWithRealm(input.targetPlace.realmCode, input.targetRealm.code)) {
    checks.push(domainFail('REALM_MISMATCH', '地点不属于当前宇宙层。'))
  }

  if (!options.isMove && input.hasActivePlacement) {
    checks.push(domainFail('PLACEMENT_CONFLICT', '这个角色已经有一个当前位置。'))
  }

  checks.push(
    checkPlaceCapacity(
      input.targetPlace.code,
      input.targetPlace.maxActiveCharacters,
      input.activePlacementsAtTarget
    )
  )

  return combineChecks(checks)
}

export function buildPlacementFromRequest(
  request: PlacementRequest,
  id: string,
  createdAt: string
): CharacterPlacement {
  const { coordinate } = request
  return {
    id,
    characterId: request.characterId,
    realmId: request.realmId,
    placeId: request.placeId,
    coordinateKind: coordinate.kind,
    latitude: coordinate.kind === 'surface_latlon' ? coordinate.latitude : null,
    longitude: coordinate.kind === 'surface_latlon' ? coordinate.longitude : null,
    altitudeKm: coordinate.kind === 'surface_latlon' ? (coordinate.altitudeKm ?? null) : null,
    sceneId:
      coordinate.kind === 'space_xyz'
        ? coordinate.sceneId
        : coordinate.kind === 'anchor'
          ? (coordinate.sceneId ?? null)
          : null,
    positionX: coordinate.kind === 'space_xyz' ? coordinate.x : null,
    positionY: coordinate.kind === 'space_xyz' ? coordinate.y : null,
    positionZ: coordinate.kind === 'space_xyz' ? coordinate.z : null,
    createdAt,
    endedAt: null
  }
}

export function endActivePlacement(
  placement: CharacterPlacement,
  endedAt: string
): CharacterPlacement {
  return { ...placement, endedAt }
}

export function findActivePlacement(
  placements: readonly CharacterPlacement[]
): CharacterPlacement | null {
  return placements.find((placement) => placement.endedAt === null) ?? null
}

export function countActivePlacements(placements: readonly CharacterPlacement[]): number {
  return placements.filter((placement) => placement.endedAt === null).length
}
