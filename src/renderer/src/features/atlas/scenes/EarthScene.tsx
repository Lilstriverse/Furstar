import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, type ThreeEvent } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import type { WebGLProgramParametersWithUniforms } from 'three'
import * as THREE from 'three'
import { PLACE_CODES, type RealmCode } from '@shared/contracts'
import type { AtlasMarker, PlacementPick } from '../../atlas-stage/atlas-stage-contract'
import { MarkerSprite } from '../components/SceneSprites'
import { CinematicPostFx } from '../components/PostFx'
import { RimGlow } from '../components/RimGlow'
import { SpaceBackdrop } from '../components/SpaceBackdrop'
import { useDocumentVisible } from '../hooks/use-document-visible'
import { useEarthSurfaceTextures } from '../lib/atlas-assets'
import { createGlowTexture, latLonToVector3, vector3ToLatLon } from '../lib/canvas-textures'
import { EARTH_CAMERA, EARTH_GLOBE_RADIUS, SOLAR_SYSTEM_ART } from '../config/solar-system-layout'
import { resolveAtlasTheme, type AtlasTheme } from '../config/atlas-theme'

interface EarthSceneProps {
  markers: AtlasMarker[]
  realmMode: RealmCode
  selectedCharacterId: string | null
  onSelectCharacter: (characterId: AtlasMarker['characterId']) => void
  placementMode?: boolean
  onPickPlacement?: (pick: PlacementPick) => void
}

const GL_OPTIONS = {
  antialias: true,
  alpha: false,
  powerPreference: 'high-performance'
} as const

const MARKER_RADIUS = EARTH_GLOBE_RADIUS * 1.023
const DRAG_CLICK_THRESHOLD = 6

/** 初始把非洲、欧洲与西亚朝向相机，保留可辨认的大洲轮廓。 */
const EARTH_INITIAL_ROTATION_Y = Math.PI * (200 / 180)

/** 主光从左前方照来，让非洲/欧洲受光、东亚进入夜半球并显示城市灯光。 */
const EARTH_SUN_POSITION: [number, number, number] = [-4.6, 2.5, 4.2]
const EARTH_SUN_DIRECTION = new THREE.Vector3(...EARTH_SUN_POSITION).normalize()
const EARTH_NORMAL_SCALE = new THREE.Vector2(0.45, 0.45)
const EARTH_SKY_ROTATION: [number, number, number] = [0.9, 2.0, -0.9]

function patchEarthDayNightShader(parameters: WebGLProgramParametersWithUniforms): void {
  parameters.uniforms.uSunDirection = { value: EARTH_SUN_DIRECTION }
  parameters.fragmentShader = parameters.fragmentShader
    .replace(
      '#include <common>',
      `#include <common>
uniform vec3 uSunDirection;`
    )
    .replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
vec3 earthWorldNormal = transformDirectionByInverseViewMatrix( normal, viewMatrix );
float earthSunFacing = dot( normalize( earthWorldNormal ), normalize( uSunDirection ) );
float earthNightMask = smoothstep( 0.18, -0.26, earthSunFacing );
totalEmissiveRadiance *= earthNightMask;`
    )
}

function earthProgramCacheKey(): string {
  return 'furstar-earth-day-night-v1'
}

interface EarthGlobeProps extends EarthSceneProps {
  theme: AtlasTheme
  onDraggingChange: (dragging: boolean) => void
}

function EarthGlobe({
  markers,
  selectedCharacterId,
  onSelectCharacter,
  placementMode = false,
  onPickPlacement,
  theme,
  onDraggingChange
}: EarthGlobeProps): React.JSX.Element {
  const globeRef = useRef<THREE.Group>(null)
  const cloudRef = useRef<THREE.Mesh>(null)
  const dragRef = useRef<{
    pointerId: number
    x: number
    y: number
    startX: number
    startY: number
  } | null>(null)
  const suppressClickRef = useRef(false)

  const textures = useEarthSurfaceTextures()
  const atmosphereGlow = useMemo(
    () => createGlowTexture(theme.earth.glowColor),
    [theme.earth.glowColor]
  )
  useEffect(() => () => atmosphereGlow.dispose(), [atmosphereGlow])

  useEffect(() => {
    const globe = globeRef.current
    if (globe) globe.rotation.order = 'YXZ'
  }, [])

  useFrame((_, delta) => {
    if (cloudRef.current) cloudRef.current.rotation.y += delta * 0.006
  })

  useEffect(() => {
    const handleMove = (event: PointerEvent): void => {
      const drag = dragRef.current
      const globe = globeRef.current
      if (!drag || !globe || event.pointerId !== drag.pointerId) return

      const deltaX = event.clientX - drag.x
      const deltaY = event.clientY - drag.y
      const movedX = event.clientX - drag.startX
      const movedY = event.clientY - drag.startY
      if (Math.hypot(movedX, movedY) > DRAG_CLICK_THRESHOLD) {
        suppressClickRef.current = true
      }
      drag.x = event.clientX
      drag.y = event.clientY

      globe.rotation.y += deltaX * 0.0055
      globe.rotation.x = THREE.MathUtils.clamp(globe.rotation.x + deltaY * 0.0032, -1.1, 1.1)
    }

    const handleUp = (event: PointerEvent): void => {
      if (dragRef.current?.pointerId !== event.pointerId) return
      dragRef.current = null
      onDraggingChange(false)
    }

    window.addEventListener('pointermove', handleMove)
    window.addEventListener('pointerup', handleUp)
    window.addEventListener('pointercancel', handleUp)
    return () => {
      window.removeEventListener('pointermove', handleMove)
      window.removeEventListener('pointerup', handleUp)
      window.removeEventListener('pointercancel', handleUp)
    }
  }, [onDraggingChange])

  const handlePointerDown = (event: ThreeEvent<PointerEvent>): void => {
    if (event.button !== 0) return
    event.stopPropagation()
    suppressClickRef.current = false
    dragRef.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      startX: event.clientX,
      startY: event.clientY
    }
    onDraggingChange(true)
  }

  const handleSurfaceClick = (event: ThreeEvent<MouseEvent>): void => {
    if (!placementMode || !onPickPlacement) return
    if (event.delta > DRAG_CLICK_THRESHOLD || suppressClickRef.current) {
      suppressClickRef.current = false
      return
    }
    const globe = globeRef.current
    if (!globe) return
    event.stopPropagation()
    const localPoint = globe.worldToLocal(event.point.clone())
    const { latitude, longitude } = vector3ToLatLon(localPoint)
    onPickPlacement({
      placeCode: PLACE_CODES.earth,
      coordinate: {
        kind: 'surface_latlon',
        latitude,
        longitude,
        altitudeKm: 0
      }
    })
  }

  return (
    <group ref={globeRef} rotation={[0, EARTH_INITIAL_ROTATION_Y, 0]}>
      <mesh
        onPointerDown={handlePointerDown}
        onClick={placementMode ? handleSurfaceClick : undefined}
      >
        <sphereGeometry args={[EARTH_GLOBE_RADIUS, 72, 54]} />
        <meshStandardMaterial
          map={textures.day}
          normalMap={textures.normal}
          normalScale={EARTH_NORMAL_SCALE}
          roughnessMap={textures.roughness}
          roughness={1}
          metalness={theme.key === 'dark' ? 0.12 : 0.04}
          emissiveMap={textures.night}
          emissive={theme.key === 'dark' ? '#c9b0ff' : '#ffd9a8'}
          emissiveIntensity={theme.key === 'dark' ? 0.95 : 1.55}
          color={theme.earth.globeTint ?? '#ffffff'}
          onBeforeCompile={patchEarthDayNightShader}
          customProgramCacheKey={earthProgramCacheKey}
        />
      </mesh>

      <mesh ref={cloudRef}>
        <sphereGeometry args={[EARTH_GLOBE_RADIUS * 1.006, 64, 48]} />
        <meshStandardMaterial
          map={textures.clouds}
          color={theme.key === 'dark' ? '#cdb8f0' : '#ffffff'}
          transparent
          opacity={theme.key === 'dark' ? 0.34 : 0.86}
          depthWrite={false}
          roughness={1}
          metalness={0}
        />
      </mesh>

      <sprite scale={[2.9, 2.9, 1]} renderOrder={-1}>
        <spriteMaterial
          map={atmosphereGlow}
          color={theme.earth.glowColor}
          transparent
          opacity={0.18}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </sprite>

      <RimGlow
        radius={EARTH_GLOBE_RADIUS * 1.045}
        color={theme.earth.atmosphereColor}
        opacity={Math.min(1, theme.earth.atmosphereOpacity * 2.3)}
        power={2.6}
        intensity={theme.key === 'dark' ? 1.6 : 1.35}
        segments={48}
      />

      <mesh scale={1.028}>
        <sphereGeometry args={[EARTH_GLOBE_RADIUS, 48, 32]} />
        <meshBasicMaterial
          color={theme.earth.atmosphereColor}
          transparent
          opacity={theme.earth.atmosphereOpacity * 0.65}
          side={THREE.BackSide}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {markers.map((marker) => {
        if (marker.latitude === null || marker.longitude === null) return null
        const point = latLonToVector3(marker.latitude, marker.longitude, MARKER_RADIUS)
        return (
          <MarkerSprite
            key={marker.characterId}
            marker={marker}
            selected={marker.characterId === selectedCharacterId}
            onSelect={onSelectCharacter}
            position={[point.x, point.y, point.z]}
            height={0.17}
            hideOnBackface
            occluderCenterRef={globeRef}
          />
        )
      })}
    </group>
  )
}

export function EarthScene({
  markers,
  realmMode,
  selectedCharacterId,
  onSelectCharacter,
  placementMode,
  onPickPlacement
}: EarthSceneProps): React.JSX.Element {
  const visible = useDocumentVisible()
  const [dragging, setDragging] = useState(false)
  const theme = resolveAtlasTheme(realmMode)

  return (
    <div className={`fa-scene fa-scene--${theme.key}`} data-theme={theme.key}>
      <Canvas
        className={
          dragging
            ? 'furstar-atlas__canvas furstar-atlas__canvas--globe is-dragging'
            : 'furstar-atlas__canvas furstar-atlas__canvas--globe'
        }
        dpr={[1, 1.5]}
        frameloop={visible ? 'always' : 'never'}
        gl={GL_OPTIONS}
        camera={{
          position: EARTH_CAMERA.position,
          fov: EARTH_CAMERA.fov,
          near: 0.05,
          far: 200
        }}
      >
        <color attach="background" args={[theme.background]} />
        <ambientLight intensity={theme.earth.ambient} />
        <directionalLight
          position={EARTH_SUN_POSITION}
          intensity={theme.earth.keyIntensity}
          color={theme.earth.keyColor}
        />
        <directionalLight
          position={[4.2, 1.4, -2.2]}
          intensity={theme.earth.fillIntensity}
          color={theme.earth.fillColor}
        />
        <SpaceBackdrop
          theme={theme}
          starCount={SOLAR_SYSTEM_ART.earthStarCount}
          seed={theme.key === 'dark' ? 37 : 31}
          opacity={theme.key === 'real' ? 0.72 : theme.starOpacity}
          skyRadius={135}
          skyRotation={EARTH_SKY_ROTATION}
        />
        <EarthGlobe
          markers={markers}
          realmMode={realmMode}
          selectedCharacterId={selectedCharacterId}
          onSelectCharacter={onSelectCharacter}
          placementMode={placementMode}
          onPickPlacement={onPickPlacement}
          theme={theme}
          onDraggingChange={setDragging}
        />
        <CinematicPostFx
          bloomThreshold={theme.key === 'dark' ? 0.8 : 0.84}
          bloomSmoothing={0.22}
          bloomIntensity={theme.key === 'dark' ? 0.22 : 0.18}
          bloomRadius={0.4}
          bloomLevels={4}
          resolutionScale={1}
        />
        <OrbitControls
          makeDefault
          enableDamping
          dampingFactor={0.08}
          enableRotate={false}
          enablePan={false}
          enableZoom
          zoomSpeed={0.5}
          minDistance={EARTH_CAMERA.minDistance}
          maxDistance={EARTH_CAMERA.maxDistance}
        />
      </Canvas>
    </div>
  )
}
