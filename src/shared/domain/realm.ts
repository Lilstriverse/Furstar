import { REALM_CODES, type RealmCode } from '../contracts/constants'

/**
 * 暗宇宙是现实层的镜像覆盖层：它复用现实地点，但角色群体独立。
 * 四维宇宙及未来独立宇宙只使用自己的地点。
 */
export function isPlaceCompatibleWithRealm(
  placeRealmCode: RealmCode,
  targetRealmCode: RealmCode
): boolean {
  if (targetRealmCode === REALM_CODES.dark) {
    return placeRealmCode === REALM_CODES.real
  }
  return placeRealmCode === targetRealmCode
}

export function isMirrorOverlayRealm(realmCode: RealmCode): boolean {
  return realmCode === REALM_CODES.dark
}

export function baseRealmCodeOf(realmCode: RealmCode): RealmCode | null {
  return realmCode === REALM_CODES.dark ? REALM_CODES.real : null
}
