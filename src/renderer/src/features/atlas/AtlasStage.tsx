import { useCallback, useMemo, useState } from 'react'
import { PLACE_CODES, SCENE_CODES, type SceneCode } from '@shared/contracts'
import {
  ATLAS_STAGE_MOUNT_ID,
  type AtlasMarker,
  type AtlasStageProps
} from '../atlas-stage/atlas-stage-contract'
import { SolarSystemScene } from './scenes/SolarSystemScene'
import { EarthScene } from './scenes/EarthScene'
import { SolarSystem2DScene } from './scenes/SolarSystem2DScene'
import './atlas.css'

type AtlasInternalScene = 'solar_system' | 'earth'

interface SceneOverride {
  source: SceneCode
  scene: AtlasInternalScene
}

const SUPPORTED_SCENES: readonly SceneCode[] = [
  SCENE_CODES.realSolarSystem3D,
  SCENE_CODES.realSolarSystem2D,
  SCENE_CODES.realEarth3D
]

function propInternalScene(sceneCode: SceneCode): AtlasInternalScene {
  return sceneCode === SCENE_CODES.realEarth3D ? 'earth' : 'solar_system'
}

export function AtlasStage({
  sceneCode,
  realmId,
  realmMode,
  viewMode,
  selectedCharacterId,
  markers,
  events
}: AtlasStageProps): React.JSX.Element {
  const [sceneOverride, setSceneOverride] = useState<SceneOverride | null>(null)

  // 外部场景代码变化时丢弃旧覆盖，内部状态自动回到外部来源；
  // 进入/离开地球只写内部覆盖，不要求外层立即改 sceneCode。
  const internalScene =
    sceneOverride && sceneOverride.source === sceneCode
      ? sceneOverride.scene
      : propInternalScene(sceneCode)

  const sceneSupported = SUPPORTED_SCENES.includes(sceneCode)
  const effectiveViewMode = internalScene === 'earth' ? '3d' : viewMode

  const realmMarkers = useMemo(
    () => (realmId ? markers.filter((marker) => marker.realmId === realmId) : markers),
    [markers, realmId]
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

  const selectCharacter = useCallback(
    (characterId: AtlasMarker['characterId']) => events.onSelectCharacter(characterId),
    [events]
  )

  const earthPlaceId = earthMarkers[0]?.placeId ?? null

  const enterEarth = useCallback(() => {
    setSceneOverride({ source: sceneCode, scene: 'earth' })
    events.onSceneChange?.(SCENE_CODES.realEarth3D)
    if (earthPlaceId) events.onSelectPlace(earthPlaceId)
    if (viewMode === '2d') events.onViewModeChange('3d')
  }, [earthPlaceId, events, sceneCode, viewMode])

  const exitEarth = useCallback(() => {
    setSceneOverride({ source: sceneCode, scene: 'solar_system' })
    events.onSceneChange?.(
      viewMode === '2d' ? SCENE_CODES.realSolarSystem2D : SCENE_CODES.realSolarSystem3D
    )
  }, [events, sceneCode, viewMode])

  const changeViewMode = useCallback(
    (mode: '3d' | '2d') => {
      if (mode === viewMode) return
      events.onViewModeChange(mode)
      events.onSceneChange?.(
        mode === '2d' ? SCENE_CODES.realSolarSystem2D : SCENE_CODES.realSolarSystem3D
      )
    },
    [events, viewMode]
  )

  const backToOverview = useCallback(() => {
    setSceneOverride({ source: sceneCode, scene: 'solar_system' })
    events.onBackToOverview()
  }, [events, sceneCode])

  const currentSceneCode: SceneCode = !sceneSupported
    ? sceneCode
    : internalScene === 'earth'
      ? SCENE_CODES.realEarth3D
      : effectiveViewMode === '2d'
        ? SCENE_CODES.realSolarSystem2D
        : SCENE_CODES.realSolarSystem3D

  const sceneLabel = !sceneSupported
    ? '场景待接入'
    : internalScene === 'earth'
      ? '地球 3D'
      : effectiveViewMode === '2d'
        ? '太阳系 2D 俯视'
        : '太阳系 3D 总览'

  const solarMarkerCount = spaceMarkers.length + earthMarkers.length

  return (
    <div
      id={ATLAS_STAGE_MOUNT_ID}
      className="atlas-stage furstar-atlas"
      data-atlas-mount="wave-2a"
      data-scene={currentSceneCode}
      data-realm={realmMode}
      data-view-mode={effectiveViewMode}
    >
      {!sceneSupported && (
        <div className="furstar-atlas__unsupported">
          <p className="furstar-atlas__unsupported-title">该场景尚未在 Wave 2A 接入</p>
          <p className="furstar-atlas__unsupported-copy">
            当前版本先交付太阳系 3D、地球 3D 与太阳系 2D 俯视。
          </p>
          <button type="button" className="fa-button" onClick={backToOverview}>
            回到太阳系总览
          </button>
        </div>
      )}

      {sceneSupported && internalScene === 'earth' && (
        <EarthScene
          markers={earthMarkers}
          selectedCharacterId={selectedCharacterId}
          onSelectCharacter={selectCharacter}
        />
      )}

      {sceneSupported && internalScene === 'solar_system' && effectiveViewMode === '3d' && (
        <SolarSystemScene
          spaceMarkers={spaceMarkers}
          earthMarkerCount={earthMarkers.length}
          selectedCharacterId={selectedCharacterId}
          onSelectCharacter={selectCharacter}
          onEnterEarth={enterEarth}
        />
      )}

      {sceneSupported && internalScene === 'solar_system' && effectiveViewMode === '2d' && (
        <SolarSystem2DScene
          markers={realmMarkers}
          selectedCharacterId={selectedCharacterId}
          onSelectCharacter={selectCharacter}
          onSelectPlace={events.onSelectPlace}
          onEnterEarth={enterEarth}
        />
      )}

      <div className="furstar-atlas__hud">
        <div className="furstar-atlas__hud-left">
          <span className="furstar-atlas__chip">{sceneLabel}</span>
          <span className="furstar-atlas__chip furstar-atlas__chip--quiet">
            {realmMode === 'dark' ? '暗宇宙' : '现实宇宙'}
          </span>
          {sceneSupported && internalScene === 'solar_system' && effectiveViewMode === '3d' && (
            <span className="furstar-atlas__chip furstar-atlas__chip--quiet">
              {solarMarkerCount > 0 ? `${solarMarkerCount} 个角色标记` : '暂无角色标记'}
            </span>
          )}
        </div>

        <div className="furstar-atlas__hud-right">
          {sceneSupported && internalScene === 'earth' && (
            <button type="button" className="fa-button fa-button--primary" onClick={exitEarth}>
              返回太阳系
            </button>
          )}

          {sceneSupported && internalScene === 'solar_system' && (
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
              <button type="button" className="fa-button" onClick={backToOverview}>
                回到总览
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
