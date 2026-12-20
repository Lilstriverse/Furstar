import { useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import { PLACE_CODES, SCENE_CODES, type RealmCode } from '@shared/contracts'
import { countActivePlacementsAt, getPlaceCapacity } from '@shared/domain'
import { useArchiveSnapshot } from '@renderer/data/use-archive-data'
import { useAppUiStore } from '@renderer/ui/app-ui-store'
import type { AtlasMarker } from '../../atlas-stage/atlas-stage-contract'
import { CinematicPostFx } from '../components/PostFx'
import { SpaceBackdrop } from '../components/SpaceBackdrop'
import { MarkerSprite } from '../components/SceneSprites'
import { Starfield } from '../components/Starfield'
import { PlaceCapacity, PlaceMarkerList } from '../components/PlaceOverlays'
import { useDocumentVisible } from '../hooks/use-document-visible'
import { useRosetteFullscreenTexture } from '../lib/atlas-assets'
import { createGlowTexture } from '../lib/canvas-textures'
import { resolveAtlasTheme, type AtlasTheme } from '../config/atlas-theme'
import { ROSETTE_ART, ROSETTE_CAMERA } from '../config/universe-layout'
import { findPlaceByCode, findSceneByCode, placeDisplayName } from '../lib/atlas-data'

interface RosetteNebulaSceneProps {
  markers: AtlasMarker[]
  realmMode: RealmCode
  realmId: string
  selectedCharacterId: string | null
  onSelectCharacter: (characterId: AtlasMarker['characterId']) => void
}

const GL_OPTIONS = {
  antialias: true,
  alpha: false,
  powerPreference: 'high-performance'
} as const

const ROSETTE_FALLBACK_NAME = '玫瑰星云'
const ROSETTE_SKY_ROTATION: [number, number, number] = [0.3, 2.15, -0.6]
const NO_RAYCAST = (): void => {}
const ROSETTE_FULLSCREEN_ASPECT = 16 / 9

function seededRandom(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function NebulaClouds({ theme }: { theme: AtlasTheme }): React.JSX.Element {
  const textures = useMemo(
    () => theme.nebula.cloudColors.map((color) => createGlowTexture(color)),
    [theme.nebula.cloudColors]
  )
  useEffect(() => () => textures.forEach((texture) => texture.dispose()), [textures])

  const cloudLayout = [
    { position: [1.7, 0.35, -0.4] as [number, number, number], scale: 4.8, opacity: 0.5 },
    { position: [-1.8, -0.35, 0.2] as [number, number, number], scale: 4.5, opacity: 0.46 },
    { position: [0.15, 1.45, -0.8] as [number, number, number], scale: 4.1, opacity: 0.4 },
    { position: [-0.2, -1.5, 0.6] as [number, number, number], scale: 4.3, opacity: 0.38 }
  ]

  return (
    <group>
      {cloudLayout.map((cloud, index) => {
        const texture = textures[index % Math.max(textures.length, 1)]
        if (!texture) return null
        return (
          <sprite
            key={`nebula-cloud-${index}`}
            position={cloud.position}
            scale={[cloud.scale, cloud.scale, 1]}
          >
            <spriteMaterial
              map={texture}
              transparent
              opacity={cloud.opacity}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </sprite>
        )
      })}
    </group>
  )
}

function NebulaParticles({
  theme,
  countScale = 1,
  opacity = 0.82
}: {
  theme: AtlasTheme
  countScale?: number
  opacity?: number
}): React.JSX.Element {
  const pointsRef = useRef<THREE.Points>(null)

  const geometry = useMemo(() => {
    const count = Math.max(1, Math.round(theme.nebula.particleCount * countScale))
    const random = seededRandom(theme.key === 'dark' ? 73 : 47)
    const positions = new Float32Array(count * 3)
    const colors = new Float32Array(count * 3)
    const palette = theme.nebula.cloudColors.map((color) => new THREE.Color(color))
    const center = new THREE.Color(theme.nebula.starColor)

    for (let index = 0; index < count; index += 1) {
      const angle = random() * Math.PI * 2
      const elevation = (random() - 0.5) * 1.4
      const petal = 0.55 + Math.sin(angle * 5) * 0.12
      const radius = (0.5 + random() * 2.9) * petal
      positions[index * 3] = Math.cos(angle) * radius
      positions[index * 3 + 1] = elevation * radius * 0.55
      positions[index * 3 + 2] = Math.sin(angle) * radius

      const base = palette[Math.floor(random() * palette.length)] ?? center
      const mix = random() * 0.45
      colors[index * 3] = base.r * (1 - mix) + center.r * mix
      colors[index * 3 + 1] = base.g * (1 - mix) + center.g * mix
      colors[index * 3 + 2] = base.b * (1 - mix) + center.b * mix
    }

    const buffer = new THREE.BufferGeometry()
    buffer.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    buffer.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    return buffer
  }, [theme, countScale])

  const material = useMemo(
    () =>
      new THREE.PointsMaterial({
        size: 0.075,
        vertexColors: true,
        transparent: true,
        opacity,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      }),
    [opacity]
  )

  useEffect(() => () => geometry.dispose(), [geometry])
  useEffect(() => () => material.dispose(), [material])

  useFrame((_, delta) => {
    if (pointsRef.current) pointsRef.current.rotation.y += delta * 0.014
  })

  return (
    <points
      ref={pointsRef}
      geometry={geometry}
      material={material}
      renderOrder={-6}
      frustumCulled={false}
    />
  )
}

/** 全屏玫瑰星云背景：16:9 cover 裁切（不拉伸），随相机保持铺满整个画布。 */
function RosetteFullscreenBackground({
  theme,
  texture
}: {
  theme: AtlasTheme
  texture: THREE.Texture
}): React.JSX.Element {
  const meshRef = useRef<THREE.Mesh>(null)
  const { camera, size } = useThree()
  const forward = useMemo(() => new THREE.Vector3(), [])
  const target = useMemo(() => new THREE.Vector3(), [])

  useFrame(() => {
    const mesh = meshRef.current
    if (!mesh) return
    const perspective = camera as THREE.PerspectiveCamera
    const fov = Number.isFinite(perspective.fov) ? perspective.fov : ROSETTE_CAMERA.fov
    camera.getWorldDirection(forward)
    target.copy(camera.position).addScaledVector(forward, 1)
    mesh.position.copy(target)
    mesh.quaternion.copy(camera.quaternion)

    const aspect = size.width / Math.max(size.height, 1)
    const viewHeight = 2 * Math.tan(THREE.MathUtils.degToRad(fov * 0.5))
    const viewWidth = viewHeight * aspect
    if (aspect > ROSETTE_FULLSCREEN_ASPECT) {
      const width = viewWidth * 1.004
      mesh.scale.set(width, width / ROSETTE_FULLSCREEN_ASPECT, 1)
    } else {
      const height = viewHeight * 1.004
      mesh.scale.set(height * ROSETTE_FULLSCREEN_ASPECT, height, 1)
    }
  })

  return (
    <mesh ref={meshRef} renderOrder={-100} frustumCulled={false} raycast={NO_RAYCAST}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial
        map={texture}
        color={theme.key === 'dark' ? '#cbb6ff' : '#ffffff'}
        depthTest={false}
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  )
}

function RosettePetals({ theme }: { theme: AtlasTheme }): React.JSX.Element {
  return (
    <group>
      {[0, 1, 2, 3, 4].map((index) => {
        const angle = (index / 5) * Math.PI * 2
        return (
          <mesh
            key={`petal-${index}`}
            position={[Math.cos(angle) * 1.35, Math.sin(angle) * 1.1, 0]}
            rotation={[0, 0, angle]}
          >
            <ringGeometry args={[1.1, 1.55, 32]} />
            <meshBasicMaterial
              color={
                theme.nebula.cloudColors[index % Math.max(theme.nebula.cloudColors.length, 1)] ??
                theme.accent
              }
              transparent
              opacity={theme.key === 'dark' ? 0.12 : 0.16}
              side={THREE.DoubleSide}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
        )
      })}
    </group>
  )
}

function RosetteContent({
  markers,
  showMarkers,
  realmMode,
  selectedCharacterId,
  onSelectCharacter
}: {
  markers: AtlasMarker[]
  showMarkers: boolean
  realmMode: RealmCode
  selectedCharacterId: string | null
  onSelectCharacter: (characterId: AtlasMarker['characterId']) => void
}): React.JSX.Element {
  const theme = resolveAtlasTheme(realmMode)
  const rosette = useRosetteFullscreenTexture()
  const markerPositions = useMemo(
    () =>
      markers.map((marker, index) => {
        if (marker.positionX !== null && marker.positionY !== null && marker.positionZ !== null) {
          return [marker.positionX * 3.4, marker.positionY * 3.4, marker.positionZ * 3.4] as [
            number,
            number,
            number
          ]
        }
        const angle = (index / Math.max(markers.length, 1)) * Math.PI * 2 + 0.7
        return [Math.cos(angle) * 3.1, 0.5 + (index % 2) * 0.4, Math.sin(angle) * 3.1] as [
          number,
          number,
          number
        ]
      }),
    [markers]
  )

  return (
    <>
      {!rosette.ready && <color attach="background" args={[theme.background]} />}
      <ambientLight intensity={theme.key === 'dark' ? 0.34 : 0.55} />
      <directionalLight
        position={[4, 5, 7]}
        intensity={theme.key === 'dark' ? 0.6 : 0.9}
        color={theme.key === 'dark' ? theme.accentSecondary : theme.earth.keyColor}
      />
      <pointLight
        position={[0, 0, 1.2]}
        intensity={theme.key === 'dark' ? 14 : 18}
        distance={0}
        decay={2}
        color={theme.nebula.cloudColors[0] ?? theme.accent}
      />
      {rosette.ready ? (
        <>
          <RosetteFullscreenBackground theme={theme} texture={rosette.texture} />
          <Starfield
            count={700}
            radius={62}
            seed={theme.key === 'dark' ? 71 : 47}
            opacity={theme.key === 'dark' ? 0.5 : 0.42}
            palette={theme.starPalette}
            size={0.9}
            renderOrder={-8}
          />
          <NebulaParticles theme={theme} countScale={0.18} opacity={0.26} />
        </>
      ) : (
        <>
          <SpaceBackdrop
            theme={theme}
            starCount={ROSETTE_ART.seedStarCount}
            seed={theme.key === 'dark' ? 61 : 43}
            opacity={theme.key === 'real' ? 0.78 : theme.starOpacity}
            skyRadius={130}
            skyRotation={ROSETTE_SKY_ROTATION}
            skyOpacity={theme.key === 'real' ? 0.34 : 0.27}
          />
          <NebulaClouds theme={theme} />
          <NebulaParticles theme={theme} />
          <RosettePetals theme={theme} />
          <mesh>
            <sphereGeometry args={[0.34, 24, 18]} />
            <meshBasicMaterial color={theme.nebula.starColor} />
          </mesh>
        </>
      )}

      {showMarkers &&
        markers.map((marker, index) => (
          <MarkerSprite
            key={marker.characterId}
            marker={marker}
            selected={marker.characterId === selectedCharacterId}
            onSelect={onSelectCharacter}
            position={markerPositions[index] ?? [3.1, 0.5, 0]}
            height={ROSETTE_ART.markerScale}
          />
        ))}

      <CinematicPostFx
        bloomThreshold={0.84}
        bloomSmoothing={0.24}
        bloomIntensity={theme.key === 'dark' ? 0.22 : 0.18}
        bloomRadius={0.45}
        bloomLevels={4}
        resolutionScale={1}
      />

      <OrbitControls
        makeDefault
        enableDamping
        dampingFactor={0.08}
        enablePan={false}
        minDistance={ROSETTE_CAMERA.minDistance}
        maxDistance={ROSETTE_CAMERA.maxDistance}
        minPolarAngle={ROSETTE_CAMERA.minPolarAngle}
        maxPolarAngle={ROSETTE_CAMERA.maxPolarAngle}
        minAzimuthAngle={ROSETTE_CAMERA.minAzimuthAngle}
        maxAzimuthAngle={ROSETTE_CAMERA.maxAzimuthAngle}
        rotateSpeed={0.3}
        zoomSpeed={0.5}
      />
    </>
  )
}

export function RosetteNebulaScene({
  markers,
  realmMode,
  realmId,
  selectedCharacterId,
  onSelectCharacter
}: RosetteNebulaSceneProps): React.JSX.Element {
  const visible = useDocumentVisible()
  const snapshot = useArchiveSnapshot()
  const theme = resolveAtlasTheme(realmMode)
  const atlasImmersive = useAppUiStore((state) => state.atlasImmersive)

  const place = findPlaceByCode(snapshot, PLACE_CODES.rosetteNebula)
  const displayName = placeDisplayName(place, ROSETTE_FALLBACK_NAME)
  const capacity = getPlaceCapacity(
    place?.code ?? PLACE_CODES.rosetteNebula,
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
    const scene = findSceneByCode(snapshot, SCENE_CODES.realRosetteNebula3D)
    useAppUiStore.getState().openCreateWithTarget({
      realmId,
      realmCode: realmMode,
      placeId: place.id,
      placeCode: place.code,
      placeName: place.name,
      coordinate: { kind: 'anchor', sceneId: scene?.id ?? null },
      sceneCode: SCENE_CODES.realRosetteNebula3D
    })
  }

  return (
    <div
      className={`fa-scene fa-scene--${theme.key} fa-place fa-rosette`}
      data-theme={theme.key}
      data-realm={realmMode}
      data-place-code={PLACE_CODES.rosetteNebula}
    >
      <Canvas
        className="furstar-atlas__canvas"
        dpr={[1.5, 2]}
        frameloop={visible ? 'always' : 'never'}
        gl={GL_OPTIONS}
        camera={{
          position: ROSETTE_CAMERA.position,
          fov: ROSETTE_CAMERA.fov,
          near: 0.1,
          far: 300
        }}
      >
        <RosetteContent
          markers={markers}
          showMarkers={!atlasImmersive}
          realmMode={realmMode}
          selectedCharacterId={selectedCharacterId}
          onSelectCharacter={onSelectCharacter}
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
            <h2 className="fa-panel__title">角色与容量</h2>
          </div>
          <p className="fa-panel__copy">独立 3D 艺术场景 · 每次最多 1 个活动角色</p>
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
              label="玫瑰星云角色标记"
            />
          )}
        </section>

        <div className="fa-scene-corner-label" aria-label={displayName}>
          <span
            className="fa-scene-corner-label__dot"
            style={{ backgroundColor: place?.displayColor ?? theme.accent }}
            aria-hidden="true"
          />
          <span>{displayName}</span>
        </div>
      </div>
    </div>
  )
}
