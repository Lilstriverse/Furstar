import { useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, type ThreeEvent } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import { PLACE_CODES, SCENE_CODES, type RealmCode, type SceneId } from '@shared/contracts'
import type { AtlasMarker, PlacementPick } from '../../atlas-stage/atlas-stage-contract'
import { LabelSprite, MarkerSprite } from '../components/SceneSprites'
import { CinematicPostFx } from '../components/PostFx'
import { RimGlow } from '../components/RimGlow'
import { SpaceBackdrop } from '../components/SpaceBackdrop'
import { useArchiveSnapshot } from '@renderer/data/use-archive-data'
import { useAppUiStore } from '@renderer/ui/app-ui-store'
import { useDocumentVisible } from '../hooks/use-document-visible'
import { usePointerCursor } from '../hooks/use-pointer-cursor'
import { usePlanetTexture, useSaturnRingTexture, useSunTexture } from '../lib/atlas-assets'
import { createGlowTexture } from '../lib/canvas-textures'
import { createCoronaStreamerTexture } from '../lib/planet-textures'
import { seededRandom } from '../lib/procedural-noise'
import { mixHexColor, resolveAtlasTheme, type AtlasTheme } from '../config/atlas-theme'
import {
  SOLAR_BODIES,
  SOLAR_SYSTEM_ART,
  SOLAR_SYSTEM_CAMERA,
  type SolarBodyLayout
} from '../config/solar-system-layout'

interface SolarSystemSceneProps {
  spaceMarkers: AtlasMarker[]
  earthMarkerCount: number
  realmMode: RealmCode
  selectedCharacterId: string | null
  onSelectCharacter: (characterId: AtlasMarker['characterId']) => void
  onEnterEarth: () => void
  placementMode?: boolean
  onPickPlacement?: (pick: PlacementPick) => void
}

const GL_OPTIONS = {
  antialias: true,
  alpha: false,
  powerPreference: 'high-performance'
} as const

const SOLAR_SKY_ROTATION: [number, number, number] = [0, 2.1, -0.7]
const NO_RAYCAST = (): void => {}
const DRAG_CLICK_THRESHOLD = 6
const BLOCKED_PLANET_TOAST = '该星球暂不开放创建'

function showBlockedPlanetToast(): void {
  useAppUiStore.getState().pushToast(BLOCKED_PLANET_TOAST, 'warning')
}

function handleBlockedPlanetClick(event: ThreeEvent<MouseEvent>): void {
  if (event.delta > DRAG_CLICK_THRESHOLD) return
  event.stopPropagation()
  showBlockedPlanetToast()
}

const ASTEROID_PALETTE_REAL = ['#b89b7a', '#9b8a78', '#d4b892', '#7e7468'] as const
const ASTEROID_PALETTE_DARK = ['#9B7CFF', '#C7A2FF', '#E05C9A', '#7A5FAE'] as const
const KUIPER_PALETTE_REAL = ['#bcd8ff', '#ffffff', '#a9c8ff', '#ffe4b8'] as const
const KUIPER_PALETTE_DARK = ['#C7A2FF', '#9B7CFF', '#E8DAFF', '#7FC9E0'] as const

function SolarSun({
  theme,
  placementMode = false
}: {
  theme: AtlasTheme
  placementMode?: boolean
}): React.JSX.Element {
  const surfaceTexture = useSunTexture()
  const coronaTexture = useMemo(() => createCoronaStreamerTexture(), [])
  const glowTexture = useMemo(
    () => createGlowTexture(theme.solar.sunGlowColor),
    [theme.solar.sunGlowColor]
  )
  useEffect(() => () => coronaTexture.dispose(), [coronaTexture])
  useEffect(() => () => glowTexture.dispose(), [glowTexture])

  const sunRef = useRef<THREE.Mesh>(null)
  const glowRef = useRef<THREE.Sprite>(null)
  const coronaRef = useRef<THREE.Sprite>(null)
  const sunColor = useMemo(
    () => new THREE.Color(theme.solar.sunColor).multiplyScalar(theme.key === 'dark' ? 1.5 : 1.42),
    [theme]
  )

  useFrame((state, delta) => {
    if (sunRef.current) sunRef.current.rotation.y += delta * 0.055
    const time = state.clock.elapsedTime
    const glow = glowRef.current
    if (glow) {
      const material = glow.material as THREE.SpriteMaterial
      material.opacity = (theme.key === 'dark' ? 0.44 : 0.5) * (0.88 + 0.12 * Math.sin(time * 0.8))
    }
    const sprite = coronaRef.current
    if (sprite) {
      const material = sprite.material as THREE.SpriteMaterial
      material.rotation = time * 0.018
      const baseOpacity = theme.key === 'dark' ? 0.72 : 0.78
      material.opacity = baseOpacity * (0.9 + 0.1 * Math.sin(time * 1.1))
    }
  })

  return (
    <group>
      <mesh ref={sunRef} onClick={placementMode ? handleBlockedPlanetClick : undefined}>
        <sphereGeometry args={[SOLAR_SYSTEM_ART.sunRadius, 48, 32]} />
        <meshBasicMaterial map={surfaceTexture} color={sunColor} toneMapped={false} />
      </mesh>
      <RimGlow
        radius={SOLAR_SYSTEM_ART.sunRadius * 1.16}
        color={theme.solar.sunGlowColor}
        opacity={0.92}
        power={2.1}
        intensity={1.85}
        pulse
        segments={48}
      />
      <RimGlow
        radius={SOLAR_SYSTEM_ART.sunRadius * 1.36}
        color={theme.solar.sunGlowColor}
        opacity={0.34}
        power={2.6}
        intensity={1.45}
        pulse
        segments={32}
      />
      <sprite
        ref={glowRef}
        scale={[SOLAR_SYSTEM_ART.sunRadius * 9.5, SOLAR_SYSTEM_ART.sunRadius * 9.5, 1]}
      >
        <spriteMaterial
          map={glowTexture}
          color={theme.solar.sunGlowColor}
          transparent
          opacity={0.46}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </sprite>
      <sprite
        ref={coronaRef}
        scale={[SOLAR_SYSTEM_ART.sunRadius * 16, SOLAR_SYSTEM_ART.sunRadius * 16, 1]}
      >
        <spriteMaterial
          map={coronaTexture}
          color={theme.solar.sunGlowColor}
          transparent
          opacity={0.78}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </sprite>
      <pointLight
        color={theme.solar.sunLightColor}
        intensity={theme.solar.sunLightIntensity * 1.18}
        distance={0}
        decay={2}
      />
      <LabelSprite
        text="太阳"
        color={theme.accent}
        position={[0, SOLAR_SYSTEM_ART.sunRadius + 0.95, 0]}
        height={0.95}
        onClick={placementMode ? showBlockedPlanetToast : undefined}
      />
    </group>
  )
}

interface PlanetRingProps {
  planetRadius: number
  ring: NonNullable<SolarBodyLayout['ring']>
  theme: AtlasTheme
}

function PlanetRing({ planetRadius, ring, theme }: PlanetRingProps): React.JSX.Element {
  const innerRatio = ring.innerScale / ring.outerScale
  const texture = useSaturnRingTexture(innerRatio)

  return (
    <group rotation={[0, 0, ring.tilt]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
        <ringGeometry args={[planetRadius * ring.innerScale, planetRadius * ring.outerScale, 96]} />
        <meshBasicMaterial
          map={texture}
          color={theme.key === 'dark' ? '#b8a0e0' : '#ffffff'}
          transparent
          opacity={theme.key === 'dark' ? 0.72 : 0.92}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
    </group>
  )
}

interface PlanetBodyProps {
  body: SolarBodyLayout
  earthMarkerCount: number
  theme: AtlasTheme
  onEnterEarth: () => void
  placementMode?: boolean
}

function PlanetBody({
  body,
  earthMarkerCount,
  theme,
  onEnterEarth,
  placementMode = false
}: PlanetBodyProps): React.JSX.Element {
  const groupRef = useRef<THREE.Group>(null)
  const meshRef = useRef<THREE.Mesh>(null)
  const cursorHandlers = usePointerCursor()
  const texture = usePlanetTexture(body.placeCode)

  useFrame((state, delta) => {
    const group = groupRef.current
    if (!group) return
    const angle = body.orbitPhase + (state.clock.elapsedTime / body.orbitSeconds) * Math.PI * 2
    group.position.set(Math.cos(angle) * body.orbitRadius, 0, Math.sin(angle) * body.orbitRadius)
    if (meshRef.current) {
      meshRef.current.rotation.y += delta * body.spinSpeed
    }
  })

  const enterEarth = (event: { stopPropagation: () => void }): void => {
    event.stopPropagation()
    onEnterEarth()
  }

  const label = body.entersEarth
    ? earthMarkerCount > 0
      ? `地球 · ${earthMarkerCount} 位`
      : '地球 · 进入'
    : body.name
  const segments = body.planetRadius > 0.45 ? 36 : 28
  const rings = body.planetRadius > 0.45 ? 24 : 18

  return (
    <group ref={groupRef}>
      <mesh
        ref={meshRef}
        onClick={placementMode && !body.entersEarth ? handleBlockedPlanetClick : undefined}
      >
        <sphereGeometry args={[body.planetRadius, segments, rings]} />
        <meshStandardMaterial
          map={texture}
          color={mixHexColor('#ffffff', theme.solar.planetTint, theme.solar.planetTintAmount)}
          roughness={body.roughness ?? 0.78}
          metalness={body.metalness ?? 0.05}
          emissive={theme.solar.planetEmissive}
          emissiveIntensity={theme.solar.planetEmissiveIntensity}
        />
      </mesh>

      {body.atmosphere && (
        <RimGlow
          radius={body.planetRadius * 1.14}
          color={body.atmosphere.color}
          opacity={body.atmosphere.opacity ?? 0.3}
          power={body.atmosphere.power ?? 2.6}
          intensity={theme.key === 'dark' ? 1.3 : 1.15}
          segments={32}
        />
      )}

      {body.ring && <PlanetRing planetRadius={body.planetRadius} ring={body.ring} theme={theme} />}

      {body.entersEarth && (
        <>
          <mesh
            onClick={enterEarth}
            onPointerOver={cursorHandlers.onPointerOver}
            onPointerOut={cursorHandlers.onPointerOut}
          >
            <sphereGeometry args={[Math.max(body.planetRadius * 2.3, 0.72), 16, 12]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
          </mesh>
          <LabelSprite
            text={label}
            color={theme.accent}
            position={[0, body.planetRadius + 0.82, 0]}
            height={0.82}
            onClick={onEnterEarth}
          />
        </>
      )}

      {!body.entersEarth && (
        <LabelSprite
          text={label}
          color={theme.labelColor}
          position={[0, body.planetRadius + 0.68, 0]}
          height={0.72}
          onClick={placementMode ? showBlockedPlanetToast : undefined}
        />
      )}
    </group>
  )
}

function OrbitRing({
  radius,
  highlighted,
  theme
}: {
  radius: number
  highlighted: boolean
  theme: AtlasTheme
}): React.JSX.Element {
  const color = highlighted ? theme.solar.orbitHighlightColor : theme.solar.orbitColor
  return (
    <>
      <mesh raycast={NO_RAYCAST} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[radius - 0.011, radius + 0.011, 160]} />
        <meshBasicMaterial
          color={color}
          transparent
          opacity={highlighted ? 0.4 : theme.solar.orbitRingOpacity * 1.55}
          side={THREE.DoubleSide}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </mesh>
      {highlighted && (
        <mesh raycast={NO_RAYCAST} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[radius - 0.036, radius + 0.036, 160]} />
          <meshBasicMaterial
            color={color}
            transparent
            opacity={0.1}
            side={THREE.DoubleSide}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            toneMapped={false}
          />
        </mesh>
      )}
    </>
  )
}

interface OrbitDustBeltProps {
  innerRadius: number
  outerRadius: number
  count: number
  thickness: number
  size: number
  opacity: number
  palette: readonly string[]
  seed: number
  speed: number
}

/** 小行星带/柯伊伯星尘：仅视觉粒子，不参与碰撞与点击。 */
function OrbitDustBelt({
  innerRadius,
  outerRadius,
  count,
  thickness,
  size,
  opacity,
  palette,
  seed,
  speed
}: OrbitDustBeltProps): React.JSX.Element {
  const pointsRef = useRef<THREE.Points>(null)

  const geometry = useMemo(() => {
    const random = seededRandom(seed)
    const positions = new Float32Array(count * 3)
    const colors = new Float32Array(count * 3)
    for (let index = 0; index < count; index += 1) {
      const angle = random() * Math.PI * 2
      const radius = innerRadius + Math.sqrt(random()) * (outerRadius - innerRadius)
      positions[index * 3] = Math.cos(angle) * radius
      positions[index * 3 + 1] = (random() - 0.5) * thickness * (0.45 + random() * 0.75)
      positions[index * 3 + 2] = Math.sin(angle) * radius

      const color = new THREE.Color(palette[Math.floor(random() * palette.length)] ?? palette[0]!)
      const brightness = 0.42 + random() * 0.5
      colors[index * 3] = color.r * brightness
      colors[index * 3 + 1] = color.g * brightness
      colors[index * 3 + 2] = color.b * brightness
    }
    const buffer = new THREE.BufferGeometry()
    buffer.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    buffer.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    return buffer
  }, [count, innerRadius, outerRadius, palette, seed, thickness])

  const material = useMemo(
    () =>
      new THREE.PointsMaterial({
        size,
        sizeAttenuation: true,
        vertexColors: true,
        transparent: true,
        opacity,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false
      }),
    [opacity, size]
  )

  useEffect(() => () => geometry.dispose(), [geometry])
  useEffect(() => () => material.dispose(), [material])

  useFrame((_, delta) => {
    if (pointsRef.current) pointsRef.current.rotation.y += delta * speed
  })

  return (
    <points
      ref={pointsRef}
      geometry={geometry}
      material={material}
      raycast={NO_RAYCAST}
      frustumCulled={false}
    />
  )
}

function SolarPlacementPlane({
  sceneId,
  onPickPlacement
}: {
  sceneId: SceneId | null
  onPickPlacement?: (pick: PlacementPick) => void
}): React.JSX.Element {
  const handleClick = (event: ThreeEvent<MouseEvent>): void => {
    if (event.delta > DRAG_CLICK_THRESHOLD) return
    event.stopPropagation()
    if (!sceneId || !onPickPlacement) {
      useAppUiStore.getState().pushToast('当前太阳系场景信息缺失，无法选择落点', 'warning')
      return
    }
    const x = THREE.MathUtils.clamp(event.point.x / SOLAR_SYSTEM_ART.spaceScale, -1, 1)
    const y = THREE.MathUtils.clamp(event.point.y / SOLAR_SYSTEM_ART.spaceScale, -1, 1)
    const z = THREE.MathUtils.clamp(event.point.z / SOLAR_SYSTEM_ART.spaceScale, -1, 1)
    onPickPlacement({
      placeCode: PLACE_CODES.solarSystemSpace,
      coordinate: {
        kind: 'space_xyz',
        sceneId,
        x,
        y,
        z
      }
    })
  }

  return (
    <mesh
      rotation={[-Math.PI / 2, 0, 0]}
      onClick={handleClick}
      frustumCulled={false}
      renderOrder={-100}
    >
      <planeGeometry args={[400, 400]} />
      <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
    </mesh>
  )
}

function SolarSystemContent({
  spaceMarkers,
  earthMarkerCount,
  realmMode,
  selectedCharacterId,
  onSelectCharacter,
  onEnterEarth,
  placementMode = false,
  onPickPlacement,
  placementSceneId
}: SolarSystemSceneProps & { placementSceneId: SceneId | null }): React.JSX.Element {
  const theme = resolveAtlasTheme(realmMode)
  return (
    <>
      <color attach="background" args={[theme.background]} />
      <ambientLight intensity={theme.solar.ambient} />
      <directionalLight
        position={[8, 12, 15]}
        intensity={theme.key === 'dark' ? 0.4 : 0.6}
        color={theme.key === 'dark' ? '#9d7dff' : '#d9e6ff'}
      />
      <SpaceBackdrop
        theme={theme}
        starCount={SOLAR_SYSTEM_ART.starCount}
        seed={theme.key === 'dark' ? 17 : 11}
        opacity={theme.key === 'real' ? 0.78 : theme.starOpacity}
        skyRotation={SOLAR_SKY_ROTATION}
      />
      <SolarSun theme={theme} placementMode={placementMode} />

      {placementMode && (
        <SolarPlacementPlane sceneId={placementSceneId} onPickPlacement={onPickPlacement} />
      )}

      {SOLAR_BODIES.map((body) => (
        <OrbitRing
          key={`orbit-${body.placeCode}`}
          radius={body.orbitRadius}
          highlighted={body.entersEarth}
          theme={theme}
        />
      ))}

      <OrbitDustBelt
        innerRadius={SOLAR_SYSTEM_ART.asteroidBelt.innerRadius}
        outerRadius={SOLAR_SYSTEM_ART.asteroidBelt.outerRadius}
        count={SOLAR_SYSTEM_ART.asteroidBelt.count}
        thickness={SOLAR_SYSTEM_ART.asteroidBelt.thickness}
        size={SOLAR_SYSTEM_ART.asteroidBelt.size}
        opacity={theme.key === 'dark' ? 0.62 : 0.68}
        palette={theme.key === 'dark' ? ASTEROID_PALETTE_DARK : ASTEROID_PALETTE_REAL}
        seed={307}
        speed={0.012}
      />
      <OrbitDustBelt
        innerRadius={SOLAR_SYSTEM_ART.kuiperDust.innerRadius}
        outerRadius={SOLAR_SYSTEM_ART.kuiperDust.outerRadius}
        count={SOLAR_SYSTEM_ART.kuiperDust.count}
        thickness={SOLAR_SYSTEM_ART.kuiperDust.thickness}
        size={SOLAR_SYSTEM_ART.kuiperDust.size}
        opacity={theme.key === 'dark' ? 0.36 : 0.42}
        palette={theme.key === 'dark' ? KUIPER_PALETTE_DARK : KUIPER_PALETTE_REAL}
        seed={337}
        speed={0.004}
      />

      {SOLAR_BODIES.map((body) => (
        <PlanetBody
          key={body.placeCode}
          body={body}
          earthMarkerCount={earthMarkerCount}
          theme={theme}
          onEnterEarth={onEnterEarth}
          placementMode={placementMode}
        />
      ))}

      {spaceMarkers.map((marker) => (
        <MarkerSprite
          key={marker.characterId}
          marker={marker}
          selected={marker.characterId === selectedCharacterId}
          onSelect={onSelectCharacter}
          position={[
            (marker.positionX ?? 0) * SOLAR_SYSTEM_ART.spaceScale,
            (marker.positionY ?? 0) * SOLAR_SYSTEM_ART.spaceScale,
            (marker.positionZ ?? 0) * SOLAR_SYSTEM_ART.spaceScale
          ]}
        />
      ))}

      <CinematicPostFx
        bloomThreshold={theme.key === 'dark' ? 0.78 : 0.8}
        bloomSmoothing={0.24}
        bloomIntensity={theme.key === 'dark' ? 0.36 : 0.32}
        bloomRadius={0.5}
        bloomLevels={4}
        resolutionScale={1}
      />

      <OrbitControls
        makeDefault
        enableDamping
        dampingFactor={0.08}
        enablePan={false}
        minDistance={SOLAR_SYSTEM_CAMERA.minDistance}
        maxDistance={SOLAR_SYSTEM_CAMERA.maxDistance}
        minPolarAngle={SOLAR_SYSTEM_CAMERA.minPolarAngle}
        maxPolarAngle={SOLAR_SYSTEM_CAMERA.maxPolarAngle}
        minAzimuthAngle={SOLAR_SYSTEM_CAMERA.minAzimuthAngle}
        maxAzimuthAngle={SOLAR_SYSTEM_CAMERA.maxAzimuthAngle}
        rotateSpeed={0.35}
        zoomSpeed={0.6}
      />
    </>
  )
}

export function SolarSystemScene(props: SolarSystemSceneProps): React.JSX.Element {
  const visible = useDocumentVisible()
  const snapshot = useArchiveSnapshot()
  const theme = resolveAtlasTheme(props.realmMode)
  const placementSceneId = useMemo(
    () =>
      snapshot?.scenes.find((scene) => scene.code === SCENE_CODES.realSolarSystem3D)?.id ?? null,
    [snapshot]
  )

  return (
    <div className={`fa-scene fa-scene--${theme.key}`} data-theme={theme.key}>
      <Canvas
        className="furstar-atlas__canvas"
        dpr={[1, 1.5]}
        frameloop={visible ? 'always' : 'never'}
        gl={GL_OPTIONS}
        camera={{
          position: SOLAR_SYSTEM_CAMERA.position,
          fov: SOLAR_SYSTEM_CAMERA.fov,
          near: 0.1,
          far: 400
        }}
      >
        <SolarSystemContent {...props} placementSceneId={placementSceneId} />
      </Canvas>
    </div>
  )
}
