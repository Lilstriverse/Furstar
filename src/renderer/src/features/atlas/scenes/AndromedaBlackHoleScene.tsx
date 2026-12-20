import { useMemo, useState } from 'react'
import { Canvas, type ThreeEvent } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import {
  ANDROMEDA_BLACK_HOLE_DISPLAY_NAME,
  PLACE_CODES,
  REALM_CODES,
  SCENE_CODES,
  type RealmCode
} from '@shared/contracts'
import { countActivePlacementsAt, getPlaceCapacity } from '@shared/domain'
import { useArchiveSnapshot } from '@renderer/data/use-archive-data'
import { useAppUiStore } from '@renderer/ui/app-ui-store'
import type { AtlasMarker } from '../../atlas-stage/atlas-stage-contract'
import { GargantuaRaymarch } from '../components/GargantuaRaymarch'
import { CinematicPostFx } from '../components/PostFx'
import { SpaceBackdrop } from '../components/SpaceBackdrop'
import { MarkerSprite } from '../components/SceneSprites'
import { PlaceCapacity, PlaceMarkerList } from '../components/PlaceOverlays'
import { useDocumentVisible } from '../hooks/use-document-visible'
import { usePointerCursor } from '../hooks/use-pointer-cursor'
import { resolveAtlasTheme, type AtlasTheme } from '../config/atlas-theme'
import { ANDROMEDA_ART, ANDROMEDA_CAMERA } from '../config/universe-layout'
import { findPlaceByCode, findSceneByCode, placeDisplayName } from '../lib/atlas-data'

interface AndromedaBlackHoleSceneProps {
  markers: AtlasMarker[]
  realmMode: RealmCode
  realmId: string
  selectedCharacterId: string | null
  onSelectCharacter: (characterId: AtlasMarker['characterId']) => void
  onEnterFourD: () => void
}

const GL_OPTIONS = {
  antialias: true,
  alpha: false,
  powerPreference: 'high-performance'
} as const

const ANDROMEDA_SKY_ROTATION: [number, number, number] = [0.6, 2.0, -0.9]

function markerPosition(
  marker: AtlasMarker,
  index: number,
  total: number
): [number, number, number] {
  const rawPosition: [number, number, number] =
    marker.positionX !== null && marker.positionY !== null && marker.positionZ !== null
      ? [
          marker.positionX * ANDROMEDA_ART.markerOrbitRadius,
          marker.positionY * ANDROMEDA_ART.markerOrbitRadius,
          marker.positionZ * ANDROMEDA_ART.markerOrbitRadius
        ]
      : (() => {
          const angle = (index / Math.max(total, 1)) * Math.PI * 2 + 0.5
          return [
            Math.cos(angle) * ANDROMEDA_ART.markerOrbitRadius,
            0.4 + (index % 2) * 0.35,
            Math.sin(angle) * ANDROMEDA_ART.markerOrbitRadius
          ] as [number, number, number]
        })()

  const [x, y, z] = rawPosition
  // 保证角色标记与黑洞传送命中区分离，不重叠。
  const distance = Math.sqrt(x * x + y * y + z * z)
  const minRadius = ANDROMEDA_ART.portalHitRadius + 0.9
  if (distance < minRadius) {
    if (distance < 0.001) return [minRadius, 0.4, 0]
    const scale = minRadius / distance
    return [x * scale, y * scale, z * scale]
  }
  return rawPosition
}

function BlackHolePortal({
  theme,
  portalAllowed,
  onPortalClick
}: {
  theme: AtlasTheme
  portalAllowed: boolean
  onPortalClick: () => void
}): React.JSX.Element {
  const cursor = usePointerCursor()

  const handleClick = (event: ThreeEvent<MouseEvent>): void => {
    event.stopPropagation()
    if (!portalAllowed) return
    onPortalClick()
  }

  return (
    <group>
      <GargantuaRaymarch
        theme={theme}
        radius={ANDROMEDA_ART.blackHoleRadius}
        intensity={theme.key === 'dark' ? 1.02 : 1}
        dustCount={420}
      />

      {portalAllowed && (
        <mesh
          onClick={handleClick}
          onPointerOver={cursor.onPointerOver}
          onPointerOut={cursor.onPointerOut}
        >
          <sphereGeometry args={[ANDROMEDA_ART.portalHitRadius, 24, 18]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
        </mesh>
      )}
    </group>
  )
}

function AndromedaContent({
  markers,
  showMarkers,
  realmMode,
  portalAllowed,
  selectedCharacterId,
  onSelectCharacter,
  onPortalClick
}: {
  markers: AtlasMarker[]
  showMarkers: boolean
  realmMode: RealmCode
  portalAllowed: boolean
  selectedCharacterId: string | null
  onSelectCharacter: (characterId: AtlasMarker['characterId']) => void
  onPortalClick: () => void
}): React.JSX.Element {
  const theme = resolveAtlasTheme(realmMode)
  const markerPositions = useMemo(
    () => markers.map((marker, index) => markerPosition(marker, index, markers.length)),
    [markers]
  )

  return (
    <>
      <color attach="background" args={[theme.background]} />
      <SpaceBackdrop
        theme={theme}
        starCount={ANDROMEDA_ART.starCount}
        seed={theme.key === 'dark' ? 53 : 29}
        opacity={theme.key === 'real' ? 0.82 : 0.94}
        skyRadius={150}
        skyRotation={ANDROMEDA_SKY_ROTATION}
        skyOpacity={theme.key === 'real' ? 0.18 : 0.14}
      />
      <BlackHolePortal theme={theme} portalAllowed={portalAllowed} onPortalClick={onPortalClick} />

      {showMarkers &&
        markers.map((marker, index) => (
          <MarkerSprite
            key={marker.characterId}
            marker={marker}
            selected={marker.characterId === selectedCharacterId}
            onSelect={onSelectCharacter}
            position={markerPositions[index] ?? [ANDROMEDA_ART.markerOrbitRadius, 0.4, 0]}
            height={ANDROMEDA_ART.markerScale}
          />
        ))}

      <CinematicPostFx
        bloomThreshold={0.8}
        bloomSmoothing={0.26}
        bloomIntensity={theme.key === 'dark' ? 0.62 : 0.66}
        bloomRadius={0.55}
        bloomLevels={5}
        resolutionScale={1}
      />

      <OrbitControls
        makeDefault
        enableDamping
        dampingFactor={0.08}
        enablePan={false}
        minDistance={ANDROMEDA_CAMERA.minDistance}
        maxDistance={ANDROMEDA_CAMERA.maxDistance}
        minPolarAngle={ANDROMEDA_CAMERA.minPolarAngle}
        maxPolarAngle={ANDROMEDA_CAMERA.maxPolarAngle}
        minAzimuthAngle={ANDROMEDA_CAMERA.minAzimuthAngle}
        maxAzimuthAngle={ANDROMEDA_CAMERA.maxAzimuthAngle}
        rotateSpeed={0.3}
        zoomSpeed={0.5}
      />
    </>
  )
}

export function AndromedaBlackHoleScene({
  markers,
  realmMode,
  realmId,
  selectedCharacterId,
  onSelectCharacter,
  onEnterFourD
}: AndromedaBlackHoleSceneProps): React.JSX.Element {
  const visible = useDocumentVisible()
  const snapshot = useArchiveSnapshot()
  const theme = resolveAtlasTheme(realmMode)
  const atlasImmersive = useAppUiStore((state) => state.atlasImmersive)
  const [confirmOpen, setConfirmOpen] = useState(false)

  const portalAllowed = realmMode === REALM_CODES.real
  const showConfirm = portalAllowed && confirmOpen

  const place = findPlaceByCode(snapshot, PLACE_CODES.andromedaBlackHole)
  const displayName = placeDisplayName(place, ANDROMEDA_BLACK_HOLE_DISPLAY_NAME)
  const capacity = getPlaceCapacity(
    place?.code ?? PLACE_CODES.andromedaBlackHole,
    place?.maxActiveCharacters ?? null
  )
  const snapshotCount =
    snapshot && place && realmId
      ? countActivePlacementsAt(snapshot.placements, realmId, place.id)
      : 0
  const activeCount = Math.max(markers.length, snapshotCount)
  const full = capacity !== null && activeCount >= capacity
  const allowCreate = place ? place.allowCharacterCreation : true
  const createDisabled = full || !allowCreate

  const handleCreate = (): void => {
    if (!place || !realmId) {
      useAppUiStore.getState().pushToast('当前地点信息缺失，无法创建角色', 'warning')
      return
    }
    const scene = findSceneByCode(snapshot, SCENE_CODES.realAndromedaBlackHole3D)
    useAppUiStore.getState().openCreateWithTarget({
      realmId,
      realmCode: realmMode,
      placeId: place.id,
      placeCode: place.code,
      placeName: place.name,
      coordinate: { kind: 'anchor', sceneId: scene?.id ?? null },
      sceneCode: SCENE_CODES.realAndromedaBlackHole3D
    })
  }

  return (
    <div
      className={`fa-scene fa-scene--${theme.key} fa-place`}
      data-theme={theme.key}
      data-realm={realmMode}
      data-place-code={PLACE_CODES.andromedaBlackHole}
    >
      <Canvas
        className="furstar-atlas__canvas"
        dpr={[1.5, 2]}
        frameloop={visible ? 'always' : 'never'}
        gl={GL_OPTIONS}
        camera={{
          position: ANDROMEDA_CAMERA.position,
          fov: ANDROMEDA_CAMERA.fov,
          near: 0.1,
          far: 320
        }}
      >
        <AndromedaContent
          markers={markers}
          showMarkers={!atlasImmersive}
          realmMode={realmMode}
          portalAllowed={portalAllowed}
          selectedCharacterId={selectedCharacterId}
          onSelectCharacter={onSelectCharacter}
          onPortalClick={() => {
            if (portalAllowed) setConfirmOpen(true)
          }}
        />
      </Canvas>

      <div className="fa-place__overlay">
        <section className="fa-panel fa-place__panel" aria-label={`${displayName} 场景信息`}>
          <div className="fa-panel__head">
            <span
              className="fa-total__dot"
              style={{ backgroundColor: place?.displayColor ?? theme.accent }}
              aria-hidden="true"
            />
            <h2 className="fa-panel__title">角色与入口</h2>
          </div>
          <PlaceCapacity activeCount={activeCount} capacity={capacity} />
          <button
            type="button"
            className="fa-button fa-button--primary"
            disabled={createDisabled}
            title={createDisabled ? '该地点已达容量上限，无法创建角色。' : '在该地点创造角色'}
            onClick={handleCreate}
          >
            创造角色
          </button>
          {!atlasImmersive && (
            <PlaceMarkerList
              markers={markers}
              selectedCharacterId={selectedCharacterId}
              onSelectCharacter={onSelectCharacter}
              label="J0040+41 角色标记"
            />
          )}
        </section>

        {portalAllowed && !showConfirm && (
          <>
            <button
              type="button"
              className="fa-place__black-hole-hit"
              aria-label={`${displayName} 黑洞`}
              title={`点击 ${displayName} 黑洞进入平行宇宙`}
              onClick={() => setConfirmOpen(true)}
            />
            <div className="fa-portal">
              <button
                type="button"
                className="fa-portal__button"
                onClick={() => setConfirmOpen(true)}
              >
                进入平行宇宙
              </button>
              <p className="fa-portal__hint">点击黑洞或此处进入四维平行宇宙</p>
            </div>
          </>
        )}

        {!portalAllowed && (
          <p className="fa-place__portal-note">暗宇宙中黑洞仅作为视觉背景，不可点击。</p>
        )}

        <div className="fa-scene-corner-label" aria-label={displayName}>
          <span
            className="fa-scene-corner-label__dot"
            style={{ backgroundColor: place?.displayColor ?? theme.accent }}
            aria-hidden="true"
          />
          <span>{displayName}</span>
        </div>
      </div>

      {showConfirm && (
        <div className="fa-modal" role="presentation">
          <div
            className="fa-modal__panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="andromeda-portal-title"
          >
            <h2 className="fa-modal__title" id="andromeda-portal-title">
              进入平行宇宙
            </h2>
            <p className="fa-modal__copy">
              确认从 {displayName} 的黑洞进入四维平行宇宙吗？进入后可以随时返回现实宇宙。
            </p>
            <div className="fa-modal__actions">
              <button type="button" className="fa-button" onClick={() => setConfirmOpen(false)}>
                取消
              </button>
              <button
                type="button"
                className="fa-button fa-button--primary"
                onClick={() => {
                  setConfirmOpen(false)
                  onEnterFourD()
                }}
              >
                确认进入
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
