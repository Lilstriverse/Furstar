import {
  INITIAL_SCENE_CODE,
  PLACE_CODES,
  REALM_CODES,
  SCENE_CODES,
  type SceneCode
} from '../contracts/constants'
import type { SceneDefinition } from '../contracts/scene'

/**
 * 场景注册表是数据驱动的：页面不得写死 if (scene === ...)。
 * 新增四维星球或未来地点应主要修改地点表与这里的根地点配置。
 */
export const SCENE_DEFINITIONS: readonly SceneDefinition[] = [
  {
    code: SCENE_CODES.realSolarSystem3D,
    name: '太阳系 3D 大范围总体视角',
    viewKind: '3d_immersive',
    realmCode: REALM_CODES.real,
    rootPlaceCode: PLACE_CODES.solarSystem,
    isInitial: true,
    supportsDarkTheme: true,
    allowsCharacterCreation: true
  },
  {
    code: SCENE_CODES.realSolarSystem2D,
    name: '太阳系 2D 俯视图',
    viewKind: '2d_topdown',
    realmCode: REALM_CODES.real,
    rootPlaceCode: PLACE_CODES.solarSystem,
    isInitial: false,
    supportsDarkTheme: true,
    allowsCharacterCreation: false
  },
  {
    code: SCENE_CODES.realEarth3D,
    name: '地球 3D',
    viewKind: '3d_globe',
    realmCode: REALM_CODES.real,
    rootPlaceCode: PLACE_CODES.earth,
    isInitial: false,
    supportsDarkTheme: true,
    allowsCharacterCreation: true
  },
  {
    code: SCENE_CODES.realTotalUniverse3D,
    name: '总宇宙视角',
    viewKind: '3d_immersive',
    realmCode: REALM_CODES.real,
    rootPlaceCode: null,
    isInitial: false,
    supportsDarkTheme: false,
    allowsCharacterCreation: false
  },
  {
    code: SCENE_CODES.realAndromedaBlackHole3D,
    name: '仙女座中心黑洞',
    viewKind: '3d_immersive',
    realmCode: REALM_CODES.real,
    rootPlaceCode: PLACE_CODES.andromedaBlackHole,
    isInitial: false,
    supportsDarkTheme: true,
    allowsCharacterCreation: true
  },
  {
    code: SCENE_CODES.realRosetteNebula3D,
    name: '玫瑰星云',
    viewKind: '3d_immersive',
    realmCode: REALM_CODES.real,
    rootPlaceCode: PLACE_CODES.rosetteNebula,
    isInitial: false,
    supportsDarkTheme: true,
    allowsCharacterCreation: true
  },
  {
    code: SCENE_CODES.fourDOverview3D,
    name: '四维宇宙 3D 总览',
    viewKind: '3d_immersive',
    realmCode: REALM_CODES.fourD,
    rootPlaceCode: PLACE_CODES.fourDUniverse,
    isInitial: false,
    supportsDarkTheme: false,
    allowsCharacterCreation: true
  },
  {
    code: SCENE_CODES.fourDOverview2D,
    name: '四维宇宙 2D 俯视图',
    viewKind: '2d_topdown',
    realmCode: REALM_CODES.fourD,
    rootPlaceCode: PLACE_CODES.fourDUniverse,
    isInitial: false,
    supportsDarkTheme: false,
    allowsCharacterCreation: false
  }
]

export function getSceneDefinition(code: SceneCode): SceneDefinition | undefined {
  return SCENE_DEFINITIONS.find((definition) => definition.code === code)
}

export function getInitialSceneDefinition(): SceneDefinition {
  const definition = getSceneDefinition(INITIAL_SCENE_CODE)
  if (!definition) {
    throw new Error(`初始场景未注册：${INITIAL_SCENE_CODE}`)
  }
  return definition
}

export function listScenesForRealm(realmCode: SceneDefinition['realmCode']): SceneDefinition[] {
  return SCENE_DEFINITIONS.filter((definition) => definition.realmCode === realmCode)
}
