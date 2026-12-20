import { useCallback, useMemo, useState } from 'react'
import {
  ANDROMEDA_BLACK_HOLE_DISPLAY_NAME,
  PLACE_CODES,
  SCENE_CODES,
  type PlaceId,
  type SceneCode
} from '@shared/contracts'
import { useArchiveSnapshot } from '@renderer/data/use-archive-data'
import {
  ATLAS_STAGE_MOUNT_ID,
  type AtlasMarker,
  type AtlasStageProps
} from '../atlas-stage/atlas-stage-contract'
import { SolarSystemScene } from './scenes/SolarSystemScene'
import { EarthScene } from './scenes/EarthScene'
import { SolarSystem2DScene } from './scenes/SolarSystem2DScene'
import { TotalUniverseScene } from './scenes/TotalUniverseScene'
import { AndromedaBlackHoleScene } from './scenes/AndromedaBlackHoleScene'
import { RosetteNebulaScene } from './scenes/RosetteNebulaScene'
import { FourDOverviewScene } from './scenes/FourDOverviewScene'
import { FourDOverview2DScene } from './scenes/FourDOverview2DScene'
import {
  filterMarkersForRealm,
  findPlaceByCode,
  markersForPlace,
  placeDisplayName
} from './lib/atlas-data'
import { resolveAtlasTheme } from './config/atlas-theme'
import './atlas.css'

type AtlasInternalScene =
  | 'solar_system_3d'
  | 'solar_system_2d'
  | 'earth'
  | 'total_universe'
  | 'andromeda_black_hole'
  | 'rosette_nebula'
  | 'four_d_3d'
  | 'four_d_2d'

interface SceneOverride {
  source: SceneCode
  scene: AtlasInternalScene
}

const SUPPORTED_SCENES: readonly SceneCode[] = [
  SCENE_CODES.realSolarSystem3D,
  SCENE_CODES.realSolarSystem2D,
  SCENE_CODES.realEarth3D,
  SCENE_CODES.realTotalUniverse3D,
  SCENE_CODES.realAndromedaBlackHole3D,
  SCENE_CODES.realRosetteNebula3D,
  SCENE_CODES.fourDOverview3D,
  SCENE_CODES.fourDOverview2D
]

const ROSETTE_FALLBACK_NAME = '玫瑰星云'

function propInternalScene(sceneCode: SceneCode, viewMode: '3d' | '2d'): AtlasInternalScene {
  switch (sceneCode) {
    case SCENE_CODES.realEarth3D:
      return 'earth'
    case SCENE_CODES.realTotalUniverse3D:
      return 'total_universe'
    case SCENE_CODES.realAndromedaBlackHole3D:
      return 'andromeda_black_hole'
    case SCENE_CODES.realRosetteNebula3D:
      return 'rosette_nebula'
    case SCENE_CODES.fourDOverview3D:
    case SCENE_CODES.fourDOverview2D:
      return viewMode === '2d' ? 'four_d_2d' : 'four_d_3d'
    case SCENE_CODES.realSolarSystem2D:
    case SCENE_CODES.realSolarSystem3D:
    default:
      return viewMode === '2d' ? 'solar_system_2d' : 'solar_system_3d'
  }
}

function sceneCodeForInternalScene(scene: AtlasInternalScene, fallback: SceneCode): SceneCode {
  switch (scene) {
    case 'solar_system_3d':
      return SCENE_CODES.realSolarSystem3D
    case 'solar_system_2d':
      return SCENE_CODES.realSolarSystem2D
    case 'earth':
      return SCENE_CODES.realEarth3D
    case 'total_universe':
      return SCENE_CODES.realTotalUniverse3D
    case 'andromeda_black_hole':
      return SCENE_CODES.realAndromedaBlackHole3D
    case 'rosette_nebula':
      return SCENE_CODES.realRosetteNebula3D
    case 'four_d_3d':
      return SCENE_CODES.fourDOverview3D
    case 'four_d_2d':
      return SCENE_CODES.fourDOverview2D
    default:
      return fallback
  }
}

function isTwoDimensionalScene(scene: AtlasInternalScene): boolean {
  return scene === 'solar_system_2d' || scene === 'four_d_2d'
}

function isFourDInternalScene(scene: AtlasInternalScene): boolean {
  return scene === 'four_d_3d' || scene === 'four_d_2d'
}

export function AtlasStage({
  sceneCode,
  realmId,
  realmMode,
  viewMode,
  selectedCharacterId,
  markers,
  events,
  placementMode
}: AtlasStageProps): React.JSX.Element {
  const snapshot = useArchiveSnapshot()
  const [sceneOverride, setSceneOverride] = useState<SceneOverride | null>(null)

  // 外部场景代码变化时丢弃旧覆盖，内部状态自动回到外部来源；
  // 进入/离开地球只写内部覆盖，不要求外层立即改 sceneCode。
  const internalScene =
    sceneOverride && sceneOverride.source === sceneCode
      ? sceneOverride.scene
      : propInternalScene(sceneCode, viewMode)

  const sceneSupported = SUPPORTED_SCENES.includes(sceneCode)
  const effectiveViewMode = isTwoDimensionalScene(internalScene) ? '2d' : '3d'
  const theme = resolveAtlasTheme(realmMode)

  const resolvedRealmId = useMemo(
    () => realmId || snapshot?.realms.find((realm) => realm.code === realmMode)?.id || '',
    [realmId, realmMode, snapshot]
  )

  const realmMarkers = useMemo(
    () => (resolvedRealmId ? filterMarkersForRealm(markers, resolvedRealmId) : markers),
    [markers, resolvedRealmId]
  )

  const earthMarkers = useMemo(
    () =>
      realmMarkers.filter(
        (marker) =>
          marker.placeCode === PLACE_CODES.earth &&
          marker.latitude !== null &&
          marker.longitude !== null
      ),
    [realmMarkers]
  )

  const spaceMarkers = useMemo(
    () =>
      realmMarkers.filter(
        (marker) =>
          marker.placeCode === PLACE_CODES.solarSystemSpace &&
          marker.positionX !== null &&
          marker.positionY !== null &&
          marker.positionZ !== null
      ),
    [realmMarkers]
  )

  const andromedaPlace = useMemo(
    () => findPlaceByCode(snapshot, PLACE_CODES.andromedaBlackHole),
    [snapshot]
  )
  const rosettePlace = useMemo(
    () => findPlaceByCode(snapshot, PLACE_CODES.rosetteNebula),
    [snapshot]
  )

  const andromedaMarkers = useMemo(
    () => markersForPlace(realmMarkers, andromedaPlace?.id ?? null, PLACE_CODES.andromedaBlackHole),
    [andromedaPlace, realmMarkers]
  )

  const rosetteMarkers = useMemo(
    () => markersForPlace(realmMarkers, rosettePlace?.id ?? null, PLACE_CODES.rosetteNebula),
    [realmMarkers, rosettePlace]
  )

  const selectCharacter = useCallback(
    (characterId: AtlasMarker['characterId']) => events.onSelectCharacter(characterId),
    [events]
  )

  const navigateToScene = useCallback(
    (target: SceneCode, placeId?: PlaceId | null) => {
      const targetIsTwoD =
        target === SCENE_CODES.realSolarSystem2D || target === SCENE_CODES.fourDOverview2D
      setSceneOverride({
        source: sceneCode,
        scene: propInternalScene(target, targetIsTwoD ? '2d' : '3d')
      })
      if (!targetIsTwoD && viewMode === '2d') {
        events.onViewModeChange('3d')
      }
      if (placeId) events.onSelectPlace(placeId)
      events.onSceneChange?.(target)
    },
    [events, sceneCode, viewMode]
  )

  const enterEarth = useCallback(() => {
    setSceneOverride({ source: sceneCode, scene: 'earth' })
    events.onSceneChange?.(SCENE_CODES.realEarth3D)
    if (earthMarkers[0]?.placeId) events.onSelectPlace(earthMarkers[0].placeId)
    if (viewMode === '2d') events.onViewModeChange('3d')
  }, [earthMarkers, events, sceneCode, viewMode])

  const exitEarth = useCallback(() => {
    setSceneOverride({
      source: sceneCode,
      scene: viewMode === '2d' ? 'solar_system_2d' : 'solar_system_3d'
    })
    events.onSceneChange?.(
      viewMode === '2d' ? SCENE_CODES.realSolarSystem2D : SCENE_CODES.realSolarSystem3D
    )
  }, [events, sceneCode, viewMode])

  const changeViewMode = useCallback(
    (mode: '3d' | '2d') => {
      if (mode === viewMode) return
      events.onViewModeChange(mode)
      if (isFourDInternalScene(internalScene)) {
        events.onSceneChange?.(
          mode === '2d' ? SCENE_CODES.fourDOverview2D : SCENE_CODES.fourDOverview3D
        )
        return
      }
      events.onSceneChange?.(
        mode === '2d' ? SCENE_CODES.realSolarSystem2D : SCENE_CODES.realSolarSystem3D
      )
    },
    [events, internalScene, viewMode]
  )

  const backToOverview = useCallback(() => {
    setSceneOverride({
      source: sceneCode,
      scene: viewMode === '2d' ? 'solar_system_2d' : 'solar_system_3d'
    })
    events.onBackToOverview()
  }, [events, sceneCode, viewMode])

  const enterFourD = useCallback(() => {
    navigateToScene(SCENE_CODES.fourDOverview3D, null)
  }, [navigateToScene])

  const returnToReality = useCallback(() => {
    setSceneOverride({ source: sceneCode, scene: 'solar_system_3d' })
    if (viewMode === '2d') events.onViewModeChange('3d')
    events.onSceneChange?.(SCENE_CODES.realSolarSystem3D)
  }, [events, sceneCode, viewMode])

  const currentSceneCode: SceneCode = !sceneSupported
    ? sceneCode
    : sceneCodeForInternalScene(internalScene, sceneCode)

  const sceneLabel = !sceneSupported
    ? '场景待接入'
    : internalScene === 'earth'
      ? '地球 3D'
      : internalScene === 'solar_system_2d'
        ? '太阳系 2D 俯视'
        : internalScene === 'solar_system_3d'
          ? '太阳系 3D 总览'
          : internalScene === 'total_universe'
            ? '总宇宙视角'
            : internalScene === 'andromeda_black_hole'
              ? placeDisplayName(andromedaPlace, ANDROMEDA_BLACK_HOLE_DISPLAY_NAME)
              : internalScene === 'rosette_nebula'
                ? placeDisplayName(rosettePlace, ROSETTE_FALLBACK_NAME)
                : internalScene === 'four_d_2d'
                  ? '四维宇宙 2D'
                  : '四维宇宙 3D'

  const realmLabel =
    realmMode === 'dark' ? '暗宇宙' : realmMode === 'four_d' ? '四维宇宙' : '现实宇宙'

  const isSolarScene = internalScene === 'solar_system_3d' || internalScene === 'solar_system_2d'
  const isFourDScene = isFourDInternalScene(internalScene)

  return (
    <div
      id={ATLAS_STAGE_MOUNT_ID}
      className="atlas-stage furstar-atlas"
      data-atlas-mount="wave-4c"
      data-scene={currentSceneCode}
      data-realm={realmMode}
      data-theme={theme.key}
      data-view-mode={effectiveViewMode}
      data-marker-count={realmMarkers.length}
      data-placement-mode={placementMode ? 'true' : 'false'}
    >
      {!sceneSupported && (
        <div className="furstar-atlas__unsupported">
          <p className="furstar-atlas__unsupported-title">该场景尚未在 Wave 4C 接入</p>
          <p className="furstar-atlas__unsupported-copy">
            当前版本已接入全部已注册的星图与宇宙场景。
          </p>
          <button type="button" className="fa-button" onClick={backToOverview}>
            回到太阳系总览
          </button>
        </div>
      )}

      {sceneSupported && internalScene === 'earth' && (
        <EarthScene
          markers={earthMarkers}
          realmMode={realmMode}
          selectedCharacterId={selectedCharacterId}
          onSelectCharacter={selectCharacter}
          placementMode={placementMode}
          onPickPlacement={events.onPlacementPick}
        />
      )}

      {sceneSupported && internalScene === 'solar_system_3d' && (
        <SolarSystemScene
          spaceMarkers={spaceMarkers}
          earthMarkerCount={earthMarkers.length}
          realmMode={realmMode}
          selectedCharacterId={selectedCharacterId}
          onSelectCharacter={selectCharacter}
          onEnterEarth={enterEarth}
          placementMode={placementMode}
          onPickPlacement={events.onPlacementPick}
        />
      )}

      {sceneSupported && internalScene === 'solar_system_2d' && (
        <SolarSystem2DScene
          markers={realmMarkers}
          realmMode={realmMode}
          selectedCharacterId={selectedCharacterId}
          onSelectCharacter={selectCharacter}
          onSelectPlace={events.onSelectPlace}
          onEnterEarth={enterEarth}
        />
      )}

      {sceneSupported && internalScene === 'total_universe' && (
        <TotalUniverseScene
          markers={realmMarkers}
          realmMode={realmMode}
          onNavigate={navigateToScene}
        />
      )}

      {sceneSupported && internalScene === 'andromeda_black_hole' && (
        <AndromedaBlackHoleScene
          markers={andromedaMarkers}
          realmMode={realmMode}
          realmId={resolvedRealmId}
          selectedCharacterId={selectedCharacterId}
          onSelectCharacter={selectCharacter}
          onEnterFourD={enterFourD}
        />
      )}

      {sceneSupported && internalScene === 'rosette_nebula' && (
        <RosetteNebulaScene
          markers={rosetteMarkers}
          realmMode={realmMode}
          realmId={resolvedRealmId}
          selectedCharacterId={selectedCharacterId}
          onSelectCharacter={selectCharacter}
        />
      )}

      {sceneSupported && internalScene === 'four_d_3d' && (
        <FourDOverviewScene
          markers={realmMarkers}
          realmMode={realmMode}
          realmId={resolvedRealmId}
          selectedCharacterId={selectedCharacterId}
          onSelectCharacter={selectCharacter}
          onSelectPlace={events.onSelectPlace}
          placementMode={placementMode}
          onPickPlacement={events.onPlacementPick}
        />
      )}

      {sceneSupported && internalScene === 'four_d_2d' && (
        <FourDOverview2DScene
          markers={realmMarkers}
          realmMode={realmMode}
          realmId={resolvedRealmId}
          selectedCharacterId={selectedCharacterId}
          onSelectCharacter={selectCharacter}
          onSelectPlace={events.onSelectPlace}
        />
      )}

      <div className="furstar-atlas__hud">
        <div className="furstar-atlas__hud-left">
          <span className="furstar-atlas__chip">{sceneLabel}</span>
          <span className="furstar-atlas__chip furstar-atlas__chip--quiet">{realmLabel}</span>
          {sceneSupported && (
            <span className="furstar-atlas__chip furstar-atlas__chip--quiet">
              {realmMarkers.length > 0 ? `${realmMarkers.length} 个角色标记` : '暂无角色标记'}
            </span>
          )}
        </div>

        <div className="furstar-atlas__hud-right">
          {sceneSupported && internalScene === 'earth' && (
            <button type="button" className="fa-button fa-button--primary" onClick={exitEarth}>
              返回太阳系
            </button>
          )}

          {sceneSupported && isSolarScene && (
            <>
              <div className="fa-segmented" role="group" aria-label="视图模式">
                <button
                  type="button"
                  className={
                    effectiveViewMode === '3d'
                      ? 'fa-segmented__item is-active'
                      : 'fa-segmented__item'
                  }
                  aria-pressed={effectiveViewMode === '3d'}
                  onClick={() => changeViewMode('3d')}
                >
                  3D
                </button>
                <button
                  type="button"
                  className={
                    effectiveViewMode === '2d'
                      ? 'fa-segmented__item is-active'
                      : 'fa-segmented__item'
                  }
                  aria-pressed={effectiveViewMode === '2d'}
                  onClick={() => changeViewMode('2d')}
                >
                  2D
                </button>
              </div>
              <button
                type="button"
                className="fa-button"
                onClick={() => navigateToScene(SCENE_CODES.realTotalUniverse3D)}
              >
                总宇宙视角
              </button>
              <button type="button" className="fa-button" onClick={backToOverview}>
                回到总览
              </button>
            </>
          )}

          {sceneSupported &&
            (internalScene === 'andromeda_black_hole' || internalScene === 'rosette_nebula') && (
              <button
                type="button"
                className="fa-button"
                onClick={() => navigateToScene(SCENE_CODES.realTotalUniverse3D)}
              >
                返回总宇宙
              </button>
            )}

          {sceneSupported && isFourDScene && (
            <>
              <div className="fa-segmented" role="group" aria-label="视图模式">
                <button
                  type="button"
                  className={
                    effectiveViewMode === '3d'
                      ? 'fa-segmented__item is-active'
                      : 'fa-segmented__item'
                  }
                  aria-pressed={effectiveViewMode === '3d'}
                  onClick={() => changeViewMode('3d')}
                >
                  3D
                </button>
                <button
                  type="button"
                  className={
                    effectiveViewMode === '2d'
                      ? 'fa-segmented__item is-active'
                      : 'fa-segmented__item'
                  }
                  aria-pressed={effectiveViewMode === '2d'}
                  onClick={() => changeViewMode('2d')}
                >
                  2D
                </button>
              </div>
              <button
                type="button"
                className="fa-button fa-button--primary"
                onClick={returnToReality}
              >
                返回现实宇宙
              </button>
            </>
          )}
        </div>
      </div>

      {sceneSupported && internalScene === 'earth' && (
        <p className="furstar-atlas__hint">拖动地球旋转 · 滚轮缩放 · 背面标记自动隐藏</p>
      )}
    </div>
  )
}
