import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, type ThreeEvent } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import { PLACE_CODES, type PlaceId, type RealmCode, type SceneCode } from '@shared/contracts'
import { useArchiveSnapshot } from '@renderer/data/use-archive-data'
import type { AtlasMarker } from '../../atlas-stage/atlas-stage-contract'
import { GargantuaRaymarch } from '../components/GargantuaRaymarch'
import { EmbeddedStarField } from '../components/EmbeddedStarField'
import { MonocerosConstellationVisual } from '../components/MonocerosConstellationVisual'
import { CinematicPostFx } from '../components/PostFx'
import { LabelSprite } from '../components/SceneSprites'
import { useDocumentVisible } from '../hooks/use-document-visible'
import { usePointerCursor } from '../hooks/use-pointer-cursor'
import {
  useBlackHoleSpriteTexture,
  useRosetteSpriteTexture,
  useSunTexture
} from '../lib/atlas-assets'
import { createGlowTexture } from '../lib/canvas-textures'
import { seededRandom } from '../lib/procedural-noise'
import { resolveAtlasTheme, type AtlasTheme } from '../config/atlas-theme'
import { TOTAL_UNIVERSE_ART, TOTAL_UNIVERSE_CAMERA } from '../config/universe-layout'
import {
  resolveTotalUniverseModel,
  type ConstellationHighlightModel,
  type TotalUniverseChildModel,
  type TotalUniverseNodeBase,
  type TotalUniversePlaceModel
} from '../lib/atlas-data'

interface TotalUniverseSceneProps {
  markers: AtlasMarker[]
  realmMode: RealmCode
  onNavigate: (sceneCode: SceneCode, placeId: PlaceId | null) => void
}

const GL_OPTIONS = {
  antialias: true,
  alpha: false,
  powerPreference: 'high-performance'
} as const

const NO_RAYCAST = (): void => {}
const TOTAL_VOID_COLOR = '#010207'
const TOTAL_VOID_COLOR_DARK = '#020108'
const ROSETTE_SPRITE_ASPECT = 3417 / 2278

function CentralBlackHoleBackground({ theme }: { theme: AtlasTheme }): React.JSX.Element {
  // 中心超大质量黑洞仅作视觉背景：3D ray-march shader 与粒子全部禁用 raycast，不绑定任何指针事件。
  return (
    <GargantuaRaymarch
      theme={theme}
      radius={TOTAL_UNIVERSE_ART.blackHoleRadius}
      intensity={theme.key === 'dark' ? 0.58 : 0.62}
      dustCount={160}
      surroundingStarCount={2200}
    />
  )
}

function constellationAnchor(index: number): [number, number, number] {
  const angle = (index / 5) * Math.PI * 2 + 0.75
  return [
    Math.cos(angle) * TOTAL_UNIVERSE_ART.constellationScale * 1.45,
    1.6 + Math.sin(index * 1.4 + 0.4) * 1.5,
    Math.sin(angle) * TOTAL_UNIVERSE_ART.constellationScale * 1.45
  ]
}

const CONSTELLATION_TEMPLATE: readonly [number, number, number][] = [
  [0, 0, 0],
  [0.62, 0.24, 0.06],
  [-0.52, 0.42, -0.08],
  [-0.68, -0.2, 0.1],
  [0.12, -0.58, -0.05],
  [0.82, -0.34, 0.12],
  [-0.16, 0.82, 0.02]
]

const CONSTELLATION_SEGMENTS: readonly [number, number][] = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
  [4, 5],
  [5, 6],
  [6, 0],
  [0, 3],
  [0, 5]
]

function buildConstellationGeometry(index: number): {
  points: THREE.BufferGeometry
  lines: THREE.BufferGeometry
} {
  const anchor = constellationAnchor(index)
  const scale = 1 + (index % 3) * 0.14
  const rotation = index * 0.55
  const cr = Math.cos(rotation)
  const sr = Math.sin(rotation)

  const stars = CONSTELLATION_TEMPLATE.map(([x, y, z]) => {
    const rx = x * cr - y * sr
    const ry = x * sr + y * cr
    return [anchor[0] + rx * scale, anchor[1] + ry * scale, anchor[2] + z * scale] as [
      number,
      number,
      number
    ]
  })

  const starPositions = new Float32Array(stars.length * 3)
  stars.forEach((position, starIndex) => {
    starPositions[starIndex * 3] = position[0]
    starPositions[starIndex * 3 + 1] = position[1]
    starPositions[starIndex * 3 + 2] = position[2]
  })

  const linePositions = new Float32Array(CONSTELLATION_SEGMENTS.length * 2 * 3)
  CONSTELLATION_SEGMENTS.forEach(([from, to], segmentIndex) => {
    const start = stars[from]
    const end = stars[to]
    if (!start || !end) return
    const offset = segmentIndex * 6
    linePositions[offset] = start[0]
    linePositions[offset + 1] = start[1]
    linePositions[offset + 2] = start[2]
    linePositions[offset + 3] = end[0]
    linePositions[offset + 4] = end[1]
    linePositions[offset + 5] = end[2]
  })

  const points = new THREE.BufferGeometry()
  points.setAttribute('position', new THREE.BufferAttribute(starPositions, 3))
  const lines = new THREE.BufferGeometry()
  lines.setAttribute('position', new THREE.BufferAttribute(linePositions, 3))
  return { points, lines }
}

function ConstellationHighlight({
  highlight,
  index
}: {
  highlight: ConstellationHighlightModel
  index: number
}): React.JSX.Element {
  const { points, lines } = useMemo(() => buildConstellationGeometry(index), [index])
  const anchor = constellationAnchor(index)

  const pointsMaterial = useMemo(
    () =>
      new THREE.PointsMaterial({
        color: highlight.color,
        size: highlight.highlighted ? 9 : 6.5,
        sizeAttenuation: false,
        transparent: true,
        opacity: highlight.highlighted ? 0.98 : 0.7,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false
      }),
    [highlight.color, highlight.highlighted]
  )

  const lineMaterial = useMemo(
    () =>
      new THREE.LineBasicMaterial({
        color: highlight.color,
        transparent: true,
        opacity: highlight.highlighted ? 0.58 : 0.26,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false
      }),
    [highlight.color, highlight.highlighted]
  )

  useEffect(() => () => points.dispose(), [points])
  useEffect(() => () => lines.dispose(), [lines])
  useEffect(() => () => pointsMaterial.dispose(), [pointsMaterial])
  useEffect(() => () => lineMaterial.dispose(), [lineMaterial])

  return (
    <group>
      <points geometry={points} material={pointsMaterial} frustumCulled={false} />
      <lineSegments geometry={lines} material={lineMaterial} frustumCulled={false} />
      <LabelSprite
        text={highlight.name}
        color={highlight.color}
        position={[anchor[0], anchor[1] + 1.25, anchor[2]]}
        height={highlight.highlighted ? 0.56 : 0.44}
      />
    </group>
  )
}

function PlaceHalo({
  color,
  scale,
  opacity
}: {
  color: string
  scale: number
  opacity: number
}): React.JSX.Element {
  const glow = useMemo(() => createGlowTexture(color), [color])
  useEffect(() => () => glow.dispose(), [glow])
  return (
    <sprite raycast={NO_RAYCAST} scale={[scale, scale, 1]}>
      <spriteMaterial
        map={glow}
        color={color}
        transparent
        opacity={opacity}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </sprite>
  )
}

interface PlaceVisualProps {
  place: TotalUniverseNodeBase & { children?: readonly TotalUniverseChildModel[] }
  theme: AtlasTheme
  hovered: boolean
}

function SolarNodeDust({
  theme,
  radius
}: {
  theme: AtlasTheme
  radius: number
}): React.JSX.Element {
  const geometry = useMemo(() => {
    const count = 64
    const random = seededRandom(313)
    const positions = new Float32Array(count * 3)
    for (let index = 0; index < count; index += 1) {
      const angle = random() * Math.PI * 2
      const orbitRadius = radius * (0.42 + random() * 0.62)
      positions[index * 3] = Math.cos(angle) * orbitRadius
      positions[index * 3 + 1] = (random() - 0.5) * radius * 0.12
      positions[index * 3 + 2] = Math.sin(angle) * orbitRadius
    }
    const buffer = new THREE.BufferGeometry()
    buffer.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    return buffer
  }, [radius])

  const material = useMemo(
    () =>
      new THREE.PointsMaterial({
        color: theme.solar.orbitColor,
        size: Math.max(0.012, radius * 0.035),
        sizeAttenuation: true,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false
      }),
    [radius, theme.solar.orbitColor]
  )

  useEffect(() => () => geometry.dispose(), [geometry])
  useEffect(() => () => material.dispose(), [material])

  return (
    <points geometry={geometry} material={material} raycast={NO_RAYCAST} frustumCulled={false} />
  )
}

function SolarSystemPlaceVisual({ place, theme, hovered }: PlaceVisualProps): React.JSX.Element {
  const sunTexture = useSunTexture()
  const orbitRef = useRef<THREE.Group>(null)
  const sunRadius = place.radius * 0.34
  const ringWidth = Math.max(0.005, place.radius * 0.02)
  const earth =
    (place.children ?? []).find((child) => child.placeCode === PLACE_CODES.earth) ?? null
  const earthLocal: [number, number, number] = earth
    ? [
        earth.position[0] - place.position[0],
        earth.position[1] - place.position[1],
        earth.position[2] - place.position[2]
      ]
    : [place.radius * 0.58, place.radius * 0.05, place.radius * 0.34]
  const earthRadius = earth?.radius ?? place.radius * 0.05

  useFrame((_, delta) => {
    if (orbitRef.current) orbitRef.current.rotation.y += delta * 0.07
  })

  return (
    <>
      <PlaceHalo
        color={theme.solar.sunGlowColor}
        scale={sunRadius * 6}
        opacity={hovered ? 0.68 : 0.46}
      />
      <mesh raycast={NO_RAYCAST}>
        <sphereGeometry args={[sunRadius, 24, 18]} />
        <meshBasicMaterial
          map={sunTexture}
          color={theme.key === 'dark' ? '#ecd4ff' : '#fff0d2'}
          toneMapped={false}
        />
      </mesh>

      <group rotation={[0.18, 0.15, -0.14]}>
        <group ref={orbitRef}>
          {[0.46, 0.68, 0.9].map((scale) => (
            <mesh key={scale} raycast={NO_RAYCAST} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry
                args={[place.radius * scale - ringWidth, place.radius * scale + ringWidth, 72]}
              />
              <meshBasicMaterial
                color={scale === 0.68 ? theme.solar.orbitHighlightColor : theme.solar.orbitColor}
                transparent
                opacity={hovered ? 0.66 : scale === 0.68 ? 0.44 : 0.34}
                side={THREE.DoubleSide}
                depthWrite={false}
                blending={THREE.AdditiveBlending}
                toneMapped={false}
              />
            </mesh>
          ))}

          <SolarNodeDust theme={theme} radius={place.radius} />

          <group position={earthLocal}>
            <mesh raycast={NO_RAYCAST}>
              <sphereGeometry args={[earthRadius, 12, 10]} />
              <meshBasicMaterial
                color={theme.key === 'dark' ? '#efe6ff' : '#e2f4ff'}
                toneMapped={false}
              />
            </mesh>
            <PlaceHalo
              color={theme.key === 'dark' ? '#b48cff' : '#63b8ff'}
              scale={earthRadius * 10}
              opacity={hovered ? 0.95 : 0.78}
            />
            {hovered && (
              <LabelSprite
                text={earth?.name ?? '地球'}
                color={earth?.color ?? '#6FA8DC'}
                position={[0, earthRadius + 0.28, 0]}
                height={0.3}
              />
            )}
          </group>
        </group>
      </group>

      <PlaceHalo color={place.color} scale={place.radius * 4.8} opacity={hovered ? 0.46 : 0.24} />
    </>
  )
}

function BlackHolePlaceVisual({ place, theme, hovered }: PlaceVisualProps): React.JSX.Element {
  const sprite = useBlackHoleSpriteTexture()

  if (!sprite.ready) {
    return (
      <>
        <mesh raycast={NO_RAYCAST}>
          <sphereGeometry args={[place.radius * 0.44, 24, 18]} />
          <meshBasicMaterial color={theme.blackHole.coreColor} />
        </mesh>
        <group rotation={[0.42, 0, -0.26]}>
          <mesh raycast={NO_RAYCAST} rotation={[-Math.PI / 2, 0, 0]}>
            <torusGeometry args={[place.radius * 1.08, place.radius * 0.075, 12, 80]} />
            <meshBasicMaterial
              color={theme.blackHole.diskColor}
              transparent
              opacity={hovered ? 0.95 : 0.78}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
              toneMapped={false}
            />
          </mesh>
          <mesh raycast={NO_RAYCAST} rotation={[-Math.PI / 2, 0, 0]}>
            <torusGeometry args={[place.radius * 1.3, place.radius * 0.04, 10, 72]} />
            <meshBasicMaterial
              color={theme.blackHole.diskSecondary}
              transparent
              opacity={hovered ? 0.7 : 0.48}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
              toneMapped={false}
            />
          </mesh>
        </group>
        <PlaceHalo
          color={theme.blackHole.glowColor}
          scale={place.radius * 5.6}
          opacity={hovered ? 0.55 : 0.3}
        />
      </>
    )
  }

  const width = place.radius * 4.4
  return (
    <>
      <mesh raycast={NO_RAYCAST} position={[0, -place.radius * 0.11, 0]}>
        <sphereGeometry args={[place.radius * 0.42, 20, 16]} />
        <meshBasicMaterial color="#000000" toneMapped={false} />
      </mesh>
      <sprite raycast={NO_RAYCAST} scale={[width, width / (16 / 9), 1]}>
        <spriteMaterial
          map={sprite.texture}
          color={theme.key === 'dark' ? '#e8dcff' : '#fff9f0'}
          transparent
          opacity={hovered ? 1 : 0.94}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </sprite>
      <PlaceHalo color={place.color} scale={place.radius * 4.8} opacity={hovered ? 0.5 : 0.26} />
    </>
  )
}

function RosettePlaceVisual({ place, theme, hovered }: PlaceVisualProps): React.JSX.Element {
  const sprite = useRosetteSpriteTexture()

  if (!sprite.ready) {
    return (
      <>
        <PlaceHalo color={place.color} scale={place.radius * 5.6} opacity={hovered ? 0.6 : 0.4} />
        <mesh raycast={NO_RAYCAST}>
          <sphereGeometry args={[place.radius * 0.5, 24, 18]} />
          <meshBasicMaterial color={theme.nebula.starColor} toneMapped={false} />
        </mesh>
      </>
    )
  }

  const width = place.radius * 5.2
  return (
    <>
      <sprite raycast={NO_RAYCAST} scale={[width, width / ROSETTE_SPRITE_ASPECT, 1]}>
        <spriteMaterial
          map={sprite.texture}
          color={theme.key === 'dark' ? '#dcc9ff' : '#ffffff'}
          transparent
          opacity={hovered ? 1 : 0.92}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </sprite>
      <PlaceHalo color={place.color} scale={place.radius * 4.8} opacity={hovered ? 0.42 : 0.22} />
    </>
  )
}

function GenericPlaceVisual({ place, theme, hovered }: PlaceVisualProps): React.JSX.Element {
  return (
    <>
      <mesh raycast={NO_RAYCAST}>
        <sphereGeometry args={[place.radius, 24, 18]} />
        <meshStandardMaterial
          color={place.color}
          emissive={place.color}
          emissiveIntensity={theme.key === 'dark' ? 0.45 : 0.22}
          roughness={0.42}
          metalness={0.18}
        />
      </mesh>
      <PlaceHalo color={place.color} scale={place.radius * 5.4} opacity={hovered ? 0.55 : 0.32} />
    </>
  )
}

function PlaceVisual(props: PlaceVisualProps): React.JSX.Element {
  switch (props.place.placeCode) {
    case PLACE_CODES.solarSystem:
      return <SolarSystemPlaceVisual {...props} />
    case PLACE_CODES.andromedaBlackHole:
      return <BlackHolePlaceVisual {...props} />
    case PLACE_CODES.rosetteNebula:
      return <RosettePlaceVisual {...props} />
    case PLACE_CODES.monoceros:
      return <MonocerosConstellationVisual place={props.place} theme={props.theme} />
    default:
      return <GenericPlaceVisual {...props} />
  }
}

function InteractiveChild({
  child,
  offset,
  theme,
  onSelect
}: {
  child: TotalUniverseChildModel
  offset: [number, number, number]
  theme: AtlasTheme
  onSelect: (node: TotalUniverseNodeBase) => void
}): React.JSX.Element {
  const cursor = usePointerCursor()
  const [hovered, setHovered] = useState(false)
  const visualRef = useRef<THREE.Group>(null)

  useFrame((_, delta) => {
    const group = visualRef.current
    if (!group) return
    const target = hovered ? 1.12 : 1
    group.scale.setScalar(THREE.MathUtils.lerp(group.scale.x, target, Math.min(1, delta * 10)))
  })

  const handleClick = (event: ThreeEvent<MouseEvent>): void => {
    event.stopPropagation()
    onSelect(child)
  }
  const handleOver = (event: ThreeEvent<PointerEvent>): void => {
    event.stopPropagation()
    setHovered(true)
    cursor.onPointerOver()
  }
  const handleOut = (event: ThreeEvent<PointerEvent>): void => {
    event.stopPropagation()
    setHovered(false)
    cursor.onPointerOut()
  }

  return (
    <group position={offset}>
      <group ref={visualRef}>
        <PlaceVisual place={child} theme={theme} hovered={hovered} />
      </group>
      <mesh onClick={handleClick} onPointerOver={handleOver} onPointerOut={handleOut}>
        <sphereGeometry args={[Math.max(child.radius * 2.2, 0.56), 20, 14]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
      </mesh>
      <LabelSprite
        text={child.name}
        color={child.color}
        position={[0, child.radius + (hovered ? 0.6 : 0.48), 0]}
        height={hovered ? 0.58 : 0.5}
        onClick={() => onSelect(child)}
      />
    </group>
  )
}

function InteractivePlace({
  place,
  theme,
  onSelect
}: {
  place: TotalUniversePlaceModel
  theme: AtlasTheme
  onSelect: (node: TotalUniverseNodeBase) => void
}): React.JSX.Element {
  const cursor = usePointerCursor()
  const [hovered, setHovered] = useState(false)
  const visualRef = useRef<THREE.Group>(null)
  const interactive = place.targetScene !== null

  useFrame((_, delta) => {
    const group = visualRef.current
    if (!group) return
    const target = hovered ? 1.14 : 1
    group.scale.setScalar(THREE.MathUtils.lerp(group.scale.x, target, Math.min(1, delta * 10)))
  })

  const handleClick = (event: ThreeEvent<MouseEvent>): void => {
    if (!interactive) return
    event.stopPropagation()
    onSelect(place)
  }
  const handleOver = (event: ThreeEvent<PointerEvent>): void => {
    if (!interactive) return
    event.stopPropagation()
    setHovered(true)
    cursor.onPointerOver()
  }
  const handleOut = (event: ThreeEvent<PointerEvent>): void => {
    if (!interactive) return
    event.stopPropagation()
    setHovered(false)
    cursor.onPointerOut()
  }

  const labelHeight = interactive ? (hovered ? 0.8 : 0.72) : 0.46
  const labelY = interactive ? place.radius + (hovered ? 0.86 : 0.72) : place.radius + 0.38
  // 容器型星座（如麒麟座）的名称靠左上角，避免与内部子项（玫瑰星云）标签重叠。
  const labelX = interactive ? 0 : -place.radius * 0.55

  return (
    <group position={place.position}>
      <group ref={visualRef}>
        <PlaceVisual place={place} theme={theme} hovered={hovered} />
      </group>
      {interactive && (
        <mesh onClick={handleClick} onPointerOver={handleOver} onPointerOut={handleOut}>
          <sphereGeometry args={[place.radius * 2.2, 20, 14]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
        </mesh>
      )}
      {!interactive &&
        place.children
          .filter((child) => child.targetScene !== null)
          .map((child) => (
            <InteractiveChild
              key={child.placeCode}
              child={child}
              offset={[
                child.position[0] - place.position[0],
                child.position[1] - place.position[1],
                child.position[2] - place.position[2]
              ]}
              theme={theme}
              onSelect={onSelect}
            />
          ))}
      <LabelSprite
        text={place.name}
        color={place.color}
        position={[labelX, labelY, 0]}
        height={labelHeight}
        onClick={interactive ? () => onSelect(place) : undefined}
      />
    </group>
  )
}

function TotalUniverseContent({
  markers,
  realmMode,
  onNavigate
}: TotalUniverseSceneProps): React.JSX.Element {
  const snapshot = useArchiveSnapshot()
  const theme = resolveAtlasTheme(realmMode)
  const model = useMemo(() => resolveTotalUniverseModel(snapshot, markers), [markers, snapshot])

  const handleSelect = (node: TotalUniverseNodeBase): void => {
    if (!node.targetScene) return
    onNavigate(node.targetScene, node.placeId)
  }

  return (
    <>
      <color
        attach="background"
        args={[theme.key === 'dark' ? TOTAL_VOID_COLOR_DARK : TOTAL_VOID_COLOR]}
      />
      <ambientLight intensity={theme.solar.ambient} />
      <directionalLight
        position={[6, 8, 10]}
        intensity={theme.key === 'dark' ? 0.45 : 0.75}
        color={theme.accentSecondary}
      />
      <EmbeddedStarField theme={theme} />
      <CentralBlackHoleBackground theme={theme} />

      {model.constellations.map((highlight, index) => (
        <ConstellationHighlight
          key={`${highlight.code}-${index}`}
          highlight={highlight}
          index={index}
        />
      ))}

      {model.places.map((place) => (
        <InteractivePlace
          key={place.placeCode}
          place={place}
          theme={theme}
          onSelect={handleSelect}
        />
      ))}

      <CinematicPostFx
        bloomThreshold={0.82}
        bloomSmoothing={0.24}
        bloomIntensity={theme.key === 'dark' ? 0.34 : 0.3}
        bloomRadius={0.5}
        bloomLevels={4}
        resolutionScale={1}
      />

      <OrbitControls
        makeDefault
        enableDamping
        dampingFactor={0.08}
        enablePan={false}
        minDistance={TOTAL_UNIVERSE_CAMERA.minDistance}
        maxDistance={TOTAL_UNIVERSE_CAMERA.maxDistance}
        minPolarAngle={TOTAL_UNIVERSE_CAMERA.minPolarAngle}
        maxPolarAngle={TOTAL_UNIVERSE_CAMERA.maxPolarAngle}
        minAzimuthAngle={TOTAL_UNIVERSE_CAMERA.minAzimuthAngle}
        maxAzimuthAngle={TOTAL_UNIVERSE_CAMERA.maxAzimuthAngle}
        rotateSpeed={0.32}
        zoomSpeed={0.55}
      />
    </>
  )
}

function TotalUniversePlaceEntry({
  place,
  onNavigate
}: {
  place: TotalUniversePlaceModel
  onNavigate: (sceneCode: SceneCode, placeId: PlaceId | null) => void
}): React.JSX.Element {
  const childPlaces = place.children.filter((child) => child.targetScene !== null)

  if (!place.targetScene && childPlaces.length > 0) {
    return (
      <div className="fa-total__place-group" data-place-code={place.placeCode}>
        <div
          className="fa-total__place fa-total__place--parent"
          data-place-code={place.placeCode}
          data-color={place.color}
          style={{ borderColor: place.color }}
          aria-label={place.name}
        >
          <span
            className="fa-total__dot"
            style={{ backgroundColor: place.color }}
            aria-hidden="true"
          />
          <span className="fa-total__place-name">{place.name}</span>
          {place.markerCount > 0 && (
            <span className="fa-total__count" aria-hidden="true">
              {place.markerCount}
            </span>
          )}
        </div>
        {childPlaces.map((child) => (
          <button
            key={child.placeCode}
            type="button"
            className="fa-total__place fa-total__place--child"
            aria-label={child.name}
            data-place-code={child.placeCode}
            data-color={child.color}
            data-target-scene={child.targetScene ?? undefined}
            style={{ borderColor: child.color }}
            onClick={() => {
              if (child.targetScene) onNavigate(child.targetScene, child.placeId)
            }}
          >
            <span
              className="fa-total__dot"
              style={{ backgroundColor: child.color }}
              aria-hidden="true"
            />
            <span className="fa-total__place-name">{child.name}</span>
            {child.markerCount > 0 && (
              <span className="fa-total__count" aria-hidden="true">
                {child.markerCount}
              </span>
            )}
          </button>
        ))}
      </div>
    )
  }

  if (!place.targetScene) {
    return (
      <div
        className="fa-total__place fa-total__place--parent"
        data-place-code={place.placeCode}
        data-color={place.color}
        style={{ borderColor: place.color }}
        aria-label={place.name}
      >
        <span
          className="fa-total__dot"
          style={{ backgroundColor: place.color }}
          aria-hidden="true"
        />
        <span className="fa-total__place-name">{place.name}</span>
        {place.markerCount > 0 && (
          <span className="fa-total__count" aria-hidden="true">
            {place.markerCount}
          </span>
        )}
      </div>
    )
  }

  return (
    <button
      type="button"
      className="fa-total__place"
      aria-label={place.name}
      data-place-code={place.placeCode}
      data-color={place.color}
      data-target-scene={place.targetScene}
      style={{ borderColor: place.color }}
      onClick={() => {
        if (place.targetScene) onNavigate(place.targetScene, place.placeId)
      }}
    >
      <span className="fa-total__dot" style={{ backgroundColor: place.color }} aria-hidden="true" />
      <span className="fa-total__place-name">{place.name}</span>
      {place.markerCount > 0 && (
        <span className="fa-total__count" aria-hidden="true">
          {place.markerCount}
        </span>
      )}
    </button>
  )
}

export function TotalUniverseScene({
  markers,
  realmMode,
  onNavigate
}: TotalUniverseSceneProps): React.JSX.Element {
  const visible = useDocumentVisible()
  const snapshot = useArchiveSnapshot()
  const theme = resolveAtlasTheme(realmMode)
  const model = useMemo(() => resolveTotalUniverseModel(snapshot, markers), [markers, snapshot])

  return (
    <div
      className={`fa-scene fa-scene--${theme.key} fa-total`}
      data-theme={theme.key}
      data-realm={realmMode}
    >
      <Canvas
        className="furstar-atlas__canvas"
        dpr={[1, 1.5]}
        frameloop={visible ? 'always' : 'never'}
        gl={GL_OPTIONS}
        camera={{
          position: TOTAL_UNIVERSE_CAMERA.position,
          fov: TOTAL_UNIVERSE_CAMERA.fov,
          near: 0.1,
          far: 420
        }}
      >
        <TotalUniverseContent markers={markers} realmMode={realmMode} onNavigate={onNavigate} />
      </Canvas>

      <div className="fa-total__overlay">
        <section className="fa-panel fa-total__places" aria-label="总宇宙关键地点">
          <h2 className="fa-panel__title">关键地点</h2>
          <div className="fa-total__place-list">
            {model.places.map((place) => (
              <TotalUniversePlaceEntry
                key={place.placeCode}
                place={place}
                onNavigate={onNavigate}
              />
            ))}
          </div>
        </section>

        <section className="fa-panel fa-total__constellations" aria-label="星座高亮">
          <h2 className="fa-panel__title">星座高亮</h2>
          {model.constellations.length > 0 ? (
            <ul className="fa-total__constellation-list">
              {model.constellations.map((highlight) => (
                <li
                  key={highlight.code}
                  className={
                    highlight.highlighted
                      ? 'fa-total__constellation fa-total__constellation--highlighted'
                      : 'fa-total__constellation'
                  }
                  data-color={highlight.color}
                  data-highlighted={highlight.highlighted ? 'true' : 'false'}
                  style={{ color: highlight.color }}
                >
                  <span
                    className="fa-total__dot"
                    style={{ backgroundColor: highlight.color }}
                    aria-hidden="true"
                  />
                  <span>{highlight.name}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="fa-panel__empty">暂无星座高亮配置。</p>
          )}
        </section>

        <div className="fa-total__core-label" data-clickable="false">
          <span className="fa-total__core-dot" aria-hidden="true" />
          <span>中心超大质量黑洞 · 视觉背景</span>
        </div>
      </div>
    </div>
  )
}
