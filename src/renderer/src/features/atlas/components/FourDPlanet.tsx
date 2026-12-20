import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import type { AtlasMarker, PlacementPick } from '../../atlas-stage/atlas-stage-contract'
import { mixHexColor, type AtlasTheme } from '../config/atlas-theme'
import { FOUR_D_ART } from '../config/universe-layout'
import type { FourDPlanetModel } from '../lib/atlas-data'
import { usePointerCursor } from '../hooks/use-pointer-cursor'
import { latLonToVector3, vector3ToLatLon } from '../lib/canvas-textures'
import { LabelSprite, MarkerSprite } from './SceneSprites'

const NO_RAYCAST = (): void => {}
const DRAG_CLICK_THRESHOLD = 6

const PLANET_VERTEX_SHADER = `
  varying vec3 vObj;
  varying vec3 vNormalW;
  varying vec3 vWorld;

  void main() {
    vObj = normalize( position );
    vec4 world = modelMatrix * vec4( position, 1.0 );
    vWorld = world.xyz;
    vNormalW = normalize( mat3( modelMatrix ) * normal );
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`

const PLANET_FRAGMENT_SHADER = `
  precision highp float;

  varying vec3 vObj;
  varying vec3 vNormalW;
  varying vec3 vWorld;

  uniform float uTime;
  uniform float uSeed;
  uniform float uSelected;
  uniform float uHover;
  uniform vec3 uBase;
  uniform vec3 uIvory;
  uniform vec3 uGold;
  uniform vec3 uAccent;

  float hash31( vec3 p ) {
    p = fract( p * vec3( 0.1031, 0.1030, 0.0973 ) );
    p += dot( p, p.yxz + 33.33 );
    return fract( ( p.x + p.y ) * p.z );
  }

  float noise3( vec3 p ) {
    vec3 i = floor( p );
    vec3 f = fract( p );
    f = f * f * ( 3.0 - 2.0 * f );
    float n000 = hash31( i );
    float n100 = hash31( i + vec3( 1.0, 0.0, 0.0 ) );
    float n010 = hash31( i + vec3( 0.0, 1.0, 0.0 ) );
    float n110 = hash31( i + vec3( 1.0, 1.0, 0.0 ) );
    float n001 = hash31( i + vec3( 0.0, 0.0, 1.0 ) );
    float n101 = hash31( i + vec3( 1.0, 0.0, 1.0 ) );
    float n011 = hash31( i + vec3( 0.0, 1.0, 1.0 ) );
    float n111 = hash31( i + vec3( 1.0, 1.0, 1.0 ) );
    float nx00 = mix( n000, n100, f.x );
    float nx10 = mix( n010, n110, f.x );
    float nx01 = mix( n001, n101, f.x );
    float nx11 = mix( n011, n111, f.x );
    return mix( mix( nx00, nx10, f.y ), mix( nx01, nx11, f.y ), f.z );
  }

  float fbm( vec3 p ) {
    float value = 0.0;
    float amp = 0.5;
    for ( int i = 0; i < 4; i++ ) {
      value += amp * noise3( p );
      p = p * 2.07 + vec3( 7.1, 3.3, 5.9 );
      amp *= 0.5;
    }
    return value;
  }

  void main() {
    vec3 p = normalize( vObj );
    float time = uTime * 0.026;
    vec3 seedShift = vec3( uSeed * 1.73, uSeed * 0.91, uSeed * 1.27 );
    vec3 q = p * 1.9 + seedShift;
    float warp = fbm( q * 1.32 + vec3( 0.0, time, 0.0 ) );
    float n1 = fbm( q + warp * 1.15 );
    float n2 = fbm( p * 4.4 + vec3( uSeed * 2.1, warp * 2.4, -time * 1.3 ) );
    float n3 = fbm( p * 9.2 + vec3( n2 * 2.6 + uSeed, n1 * 2.1, time * 1.1 ) );

    float band = smoothstep( 0.36, 0.68, n1 * 0.72 + n2 * 0.28 );
    vec3 col = mix( uBase * 0.26, uBase * 1.22, band );
    col = mix( col, uIvory, smoothstep( 0.52, 0.92, n1 ) * 0.4 );
    col = mix( col, uAccent, smoothstep( 0.4, 0.8, n2 ) * 0.42 );

    float angles = ( p.x * 1.42 + p.y * 0.78 + p.z * 0.62 );
    float vein = pow( 1.0 - abs( sin( angles * 3.4 + n1 * 4.6 + n2 * 2.6 ) ), 5.5 );
    col = mix( col, uGold, vein * 0.74 );
    col += uIvory * pow( n3, 2.6 ) * 0.3;

    vec3 n = normalize( vNormalW );
    vec3 lightDir = normalize( vec3( 0.55, 0.82, 0.52 ) );
    vec3 viewDir = normalize( cameraPosition - vWorld );
    float diffuse = 0.3 + 0.76 * max( dot( n, lightDir ), 0.0 );
    vec3 halfDir = normalize( lightDir + viewDir );
    float spec = pow( max( dot( n, halfDir ), 0.0 ), 44.0 ) * 0.44;
    float rim = pow( 1.0 - max( dot( n, viewDir ), 0.0 ), 2.5 );

    vec3 shaded = col * diffuse + uGold * spec;
    shaded += mix( uAccent, uGold, 0.55 ) * rim * ( 0.48 + uSelected * 0.92 + uHover * 0.24 );
    shaded += uGold * uSelected * 0.12;
    shaded += uIvory * uHover * 0.04;
    gl_FragColor = vec4( max( shaded, vec3( 0.0 ) ), 1.0 );
  }
`

const ATMOSPHERE_VERTEX_SHADER = `
  varying vec3 vNormalW;
  varying vec3 vWorld;

  void main() {
    vec4 world = modelMatrix * vec4( position, 1.0 );
    vWorld = world.xyz;
    vNormalW = normalize( mat3( modelMatrix ) * normal );
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`

const ATMOSPHERE_FRAGMENT_SHADER = `
  precision highp float;

  varying vec3 vNormalW;
  varying vec3 vWorld;

  uniform vec3 uColor;
  uniform vec3 uRim;
  uniform float uSelected;

  void main() {
    vec3 n = normalize( vNormalW );
    vec3 viewDir = normalize( cameraPosition - vWorld );
    float fresnel = pow( 1.0 - max( dot( n, viewDir ), 0.0 ), 2.5 );
    vec3 col = mix( uColor, uRim, fresnel );
    float alpha = fresnel * ( 0.34 + uSelected * 0.28 );
    gl_FragColor = vec4( col, alpha );
  }
`

const ACCENT_PALETTE = [
  '#9FD7D2',
  '#C7B7E6',
  '#E7C88B',
  '#E7A18D',
  '#A9C6E8',
  '#D8B4D8',
  '#B8D4C4',
  '#F0D4A8',
  '#C2C8F0',
  '#E8B8A6',
  '#A8D0E0',
  '#D9C2B8'
] as const

const IVORY = new THREE.Color('#F6EEDD')
const GOLD = new THREE.Color('#F0CD92')

function hashSeed(value: string): number {
  let hash = 2166136261
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return ((hash >>> 0) % 10000) / 10000
}

interface FourDPlanetProps {
  planet: FourDPlanetModel
  index: number
  theme: AtlasTheme
  selected: boolean
  selectedCharacterId: string | null
  totalPlanets: number
  sphereGeometry: THREE.BufferGeometry
  selectionRingTexture: THREE.Texture
  placementMode?: boolean
  onPickPlacement?: (pick: PlacementPick) => void
  onSelectPlanet: (planet: FourDPlanetModel) => void
  onSelectCharacter: (characterId: AtlasMarker['characterId']) => void
}

export function FourDPlanet({
  planet,
  index,
  theme,
  selected,
  selectedCharacterId,
  totalPlanets,
  sphereGeometry,
  selectionRingTexture,
  placementMode = false,
  onPickPlacement,
  onSelectPlanet,
  onSelectCharacter
}: FourDPlanetProps): React.JSX.Element {
  const cursor = usePointerCursor()
  const planetGroupRef = useRef<THREE.Group>(null)
  const bodyRef = useRef<THREE.Mesh>(null)
  const surfaceMarkersRef = useRef<THREE.Group>(null)
  const atmosphereRef = useRef<THREE.Mesh>(null)
  const haloRef = useRef<THREE.Sprite>(null)
  const moonOrbitARef = useRef<THREE.Group>(null)
  const moonOrbitBRef = useRef<THREE.Group>(null)
  const selectedRef = useRef(selected)
  const hoveredRef = useRef(false)
  const [hovered, setHovered] = useState(false)

  useEffect(() => {
    selectedRef.current = selected
  }, [selected])

  const countScale = Math.min(1, Math.sqrt(6 / Math.max(totalPlanets, 1)))
  const radius = FOUR_D_ART.planetBaseRadius * countScale * (0.86 + (index % 3) * 0.13)
  const markerOrbitRadius = Math.max(FOUR_D_ART.markerOrbitRadius, radius * 2.75)
  const hitRadius = Math.max(radius * 1.5, 0.58)
  const labelHeight = totalPlanets > 6 ? 0.39 : 0.44
  const markerHeight = totalPlanets > 6 ? 0.34 : 0.36
  const surfaceMarkerHeight = Math.min(markerHeight, Math.max(0.24, radius * 0.72))
  const planetRotation: [number, number, number] = [0.14, index * 1.27 + 0.4, 0.08]
  const surfaceMarkers = planet.markers.filter(
    (marker) => marker.latitude !== null && marker.longitude !== null
  )
  const orbitingMarkers = planet.markers.filter(
    (marker) => marker.latitude === null || marker.longitude === null
  )
  const seed = hashSeed(planet.placeCode)
  const accentColor = ACCENT_PALETTE[index % ACCENT_PALETTE.length] ?? '#C7B7E6'

  const baseColor = useMemo(() => new THREE.Color(planet.color), [planet.color])
  const accent = useMemo(() => new THREE.Color(accentColor), [accentColor])

  const planetMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: PLANET_VERTEX_SHADER,
        fragmentShader: PLANET_FRAGMENT_SHADER,
        uniforms: {
          uTime: { value: 0 },
          uSeed: { value: seed * 17.0 + 1.3 },
          uSelected: { value: 0 },
          uHover: { value: 0 },
          uBase: { value: baseColor },
          uIvory: { value: IVORY },
          uGold: { value: GOLD },
          uAccent: { value: accent }
        },
        toneMapped: true
      }),
    [accent, baseColor, seed]
  )

  const atmosphereMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: ATMOSPHERE_VERTEX_SHADER,
        fragmentShader: ATMOSPHERE_FRAGMENT_SHADER,
        uniforms: {
          uColor: { value: accent },
          uRim: { value: GOLD },
          uSelected: { value: 0 }
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false
      }),
    [accent]
  )

  useEffect(
    () => () => {
      planetMaterial.dispose()
      atmosphereMaterial.dispose()
    },
    [atmosphereMaterial, planetMaterial]
  )

  const labelColor = selected ? theme.accentWarm : mixHexColor(planet.color, '#FFF3DF', 0.38)

  const handleSelect = (event: ThreeEvent<MouseEvent>): void => {
    event.stopPropagation()
    onSelectPlanet(planet)
  }
  const handlePlacementPick = (event: ThreeEvent<MouseEvent>): void => {
    if (!placementMode || !onPickPlacement) return
    if (event.delta > DRAG_CLICK_THRESHOLD) return
    const body = bodyRef.current
    if (!body) return
    event.stopPropagation()
    const localPoint = body.worldToLocal(event.point.clone())
    const { latitude, longitude } = vector3ToLatLon(localPoint)
    onPickPlacement({
      placeCode: planet.placeCode,
      coordinate: {
        kind: 'surface_latlon',
        latitude,
        longitude,
        altitudeKm: 0
      }
    })
  }
  const handleOver = (event: ThreeEvent<PointerEvent>): void => {
    event.stopPropagation()
    hoveredRef.current = true
    setHovered(true)
    cursor.onPointerOver()
  }
  const handleOut = (event: ThreeEvent<PointerEvent>): void => {
    event.stopPropagation()
    hoveredRef.current = false
    setHovered(false)
    cursor.onPointerOut()
  }

  useFrame((state, delta) => {
    const time = state.clock.elapsedTime
    const body = bodyRef.current
    if (body) {
      body.rotation.y += delta * (0.075 + (index % 3) * 0.028)
      const material = body.material as THREE.ShaderMaterial
      material.uniforms.uTime.value = time
      material.uniforms.uSelected.value = selectedRef.current ? 1 : 0
      material.uniforms.uHover.value = hoveredRef.current ? 1 : 0
    }
    if (surfaceMarkersRef.current && body) {
      surfaceMarkersRef.current.rotation.copy(body.rotation)
    }
    const atmosphere = atmosphereRef.current
    if (atmosphere) {
      const material = atmosphere.material as THREE.ShaderMaterial
      material.uniforms.uSelected.value = selectedRef.current ? 1 : 0
    }
    const halo = haloRef.current
    if (halo) {
      const material = halo.material as THREE.SpriteMaterial
      const active = selectedRef.current || hoveredRef.current
      material.opacity = active ? (selectedRef.current ? 0.76 : 0.42) : 0
      const pulse = 1 + Math.sin(time * 1.8 + index) * 0.025
      halo.scale.setScalar(radius * 4.1 * pulse)
    }
    if (moonOrbitARef.current) moonOrbitARef.current.rotation.y += delta * 0.22
    if (moonOrbitBRef.current) moonOrbitBRef.current.rotation.y -= delta * 0.16
  })

  return (
    <group ref={planetGroupRef} position={planet.position}>
      <mesh
        ref={bodyRef}
        geometry={sphereGeometry}
        material={planetMaterial}
        scale={radius}
        rotation={planetRotation}
        onClick={placementMode ? handlePlacementPick : undefined}
      />

      <mesh
        ref={atmosphereRef}
        geometry={sphereGeometry}
        material={atmosphereMaterial}
        scale={radius * 1.045}
        raycast={NO_RAYCAST}
        renderOrder={-2}
      />

      {!placementMode && (
        <mesh
          onClick={handleSelect}
          onPointerOver={handleOver}
          onPointerOut={handleOut}
          scale={hitRadius}
        >
          <sphereGeometry args={[1, 20, 14]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
        </mesh>
      )}

      <sprite
        ref={haloRef}
        scale={[radius * 4.1, radius * 4.1, 1]}
        raycast={NO_RAYCAST}
        renderOrder={-1}
      >
        <spriteMaterial
          map={selectionRingTexture}
          color={theme.accentWarm}
          transparent
          opacity={0}
          depthWrite={false}
          depthTest={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </sprite>

      <group rotation={[0.34, 0.2, -0.28]}>
        <group ref={moonOrbitARef}>
          <mesh position={[radius * 1.45, 0, 0]} raycast={NO_RAYCAST}>
            <sphereGeometry args={[radius * 0.075, 12, 10]} />
            <meshBasicMaterial color="#F6E6C4" toneMapped={false} />
          </mesh>
        </group>
      </group>
      <group rotation={[-0.46, -0.35, 0.32]}>
        <group ref={moonOrbitBRef}>
          <mesh position={[radius * 1.86, 0, 0]} raycast={NO_RAYCAST}>
            <sphereGeometry args={[radius * 0.055, 10, 8]} />
            <meshBasicMaterial color="#E9C88F" toneMapped={false} />
          </mesh>
        </group>
      </group>

      <LabelSprite
        text={planet.name}
        color={labelColor}
        position={[0, radius + 0.52, 0]}
        height={labelHeight}
        onClick={placementMode ? undefined : () => onSelectPlanet(planet)}
      />

      {surfaceMarkers.length > 0 && (
        <group ref={surfaceMarkersRef} rotation={planetRotation}>
          {surfaceMarkers.map((marker) => {
            if (marker.latitude === null || marker.longitude === null) return null
            const point = latLonToVector3(marker.latitude, marker.longitude, radius * 1.02)
            return (
              <MarkerSprite
                key={marker.characterId}
                marker={marker}
                selected={marker.characterId === selectedCharacterId}
                onSelect={onSelectCharacter}
                position={[point.x, point.y, point.z]}
                height={surfaceMarkerHeight}
                occluderCenterRef={planetGroupRef}
              />
            )
          })}
        </group>
      )}

      {orbitingMarkers.map((marker, markerIndex) => {
        const angle = (markerIndex / Math.max(orbitingMarkers.length, 1)) * Math.PI * 2 + 0.4
        const orbitRadius = markerOrbitRadius + (markerIndex % 2) * 0.18
        const offsetX = Math.cos(angle) * orbitRadius
        const offsetZ = Math.sin(angle) * orbitRadius
        const offsetY = (markerIndex % 2) * 0.16 - 0.04
        return (
          <MarkerSprite
            key={marker.characterId}
            marker={marker}
            selected={marker.characterId === selectedCharacterId}
            onSelect={onSelectCharacter}
            position={[offsetX, offsetY, offsetZ]}
            height={hovered ? markerHeight + 0.03 : markerHeight}
          />
        )
      })}
    </group>
  )
}
