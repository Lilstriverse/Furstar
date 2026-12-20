import {
  ANDROMEDA_BLACK_HOLE_DISPLAY_NAME,
  REALM_CODES,
  SCENE_CODES,
  type RealmCode,
  type SceneCode
} from '@shared/contracts'
import { getSceneDefinition } from '@shared/domain'
import type { AtlasViewMode } from './view-mode'

const REALM_FALLBACK_LABELS: Readonly<Record<RealmCode, string>> = {
  [REALM_CODES.real]: '现实宇宙',
  [REALM_CODES.dark]: '暗宇宙',
  [REALM_CODES.fourD]: '四维宇宙'
}

const SCENE_NAME_SUFFIX = /\s*(?:大范围总体视角|总览|俯视图)$/u

function shortSceneName(name: string): string {
  return name.replace(SCENE_NAME_SUFFIX, '').trim()
}

export function isFourDSceneCode(sceneCode: SceneCode): boolean {
  return getSceneDefinition(sceneCode)?.realmCode === REALM_CODES.fourD
}

/** 当前场景实际使用的宇宙层：四维场景固定使用四维宇宙，不受暗宇宙开关影响。 */
export function resolveSceneRealmCode(sceneCode: SceneCode, realmMode: 'real' | 'dark'): RealmCode {
  const definition = getSceneDefinition(sceneCode)
  if (definition?.realmCode === REALM_CODES.fourD) return REALM_CODES.fourD
  return realmMode === 'dark' ? REALM_CODES.dark : REALM_CODES.real
}

export function resolveRealmDisplayName(realmCode: RealmCode, realmName?: string | null): string {
  return realmName?.trim() || REALM_FALLBACK_LABELS[realmCode]
}

/**
 * 场景显示名优先来自共享场景注册表；仙女座中心黑洞使用契约里的显示名覆盖。
 * 2D 视图下太阳系/四维总览显示对应 2D 场景名。
 */
export function resolveSceneDisplayName(
  sceneCode: SceneCode,
  viewMode?: AtlasViewMode,
  fallbackName?: string | null
): string {
  if (sceneCode === SCENE_CODES.realAndromedaBlackHole3D) {
    return ANDROMEDA_BLACK_HOLE_DISPLAY_NAME
  }

  let effectiveCode = sceneCode
  if (
    viewMode === '2d' &&
    (sceneCode === SCENE_CODES.realSolarSystem3D || sceneCode === SCENE_CODES.fourDOverview3D)
  ) {
    effectiveCode =
      sceneCode === SCENE_CODES.realSolarSystem3D
        ? SCENE_CODES.realSolarSystem2D
        : SCENE_CODES.fourDOverview2D
  }

  const definition = getSceneDefinition(effectiveCode)
  const name = definition?.name ?? fallbackName
  return name ? shortSceneName(name) : effectiveCode
}
