import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, type ThreeEvent } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import type { AtlasMarker } from '../../atlas-stage/atlas-stage-contract'
import { MarkerSprite } from '../components/SceneSprites'
import { Starfield } from '../components/Starfield'
import { useDocumentVisible } from '../hooks/use-document-visible'
import { createEarthTexture, createGlowTexture, latLonToVector3 } from '../lib/canvas-textures'
import { EARTH_CAMERA, EARTH_GLOBE_RADIUS, SOLAR_SYSTEM_ART } from '../config/solar-system-layout'

interface EarthSceneProps {
  markers: AtlasMarker[]
  selectedCharacterId: string | null
  onSelectCharacter: (characterId: AtlasMarker['characterId']) => void
}

const GL_OPTIONS = {
  antialias: true,
  alpha: false,
  powerPreference: 'high-performance'
} as const

const MARKER_RADIUS = EARTH_GLOBE_RADIUS * 1.015

/** 初始把非洲、欧洲与西亚朝向相机，保留可辨认的大洲轮廓。 */
const EARTH_INITIAL_ROTATION_Y = Math.PI * (200 / 180)

interface EarthGlobeProps extends EarthSceneProps {
  onDraggingChange: (dragging: boolean) => void
}

function EarthGlobe({
  markers,
  selectedCharacterId,
  onSelectCharacter,
  onDraggingChange
}: EarthGlobeProps): React.JSX.Element {
  const globeRef = useRef<THREE.Group>(null)
  const dragRef = useRef<{ pointerId: number; x: number; y: number } | null>(null)
  const texture = useMemo(() => createEarthTexture(), [])
  const atmosphereGlow = useMemo(() => createGlowTexture('#80bfef'), [])

  useEffect(() => () => texture.dispose(), [texture])
  useEffect(() => () => atmosphereGlow.dispose(), [atmosphereGlow])

  useEffect(() => {
    const globe = globeRef.current
    if (globe) globe.rotation.order = 'YXZ'
  }, [])

  useEffect(() => {
    const handleMove = (event: PointerEvent): void => {
      const drag = dragRef.current
      const globe = globeRef.current
      if (!drag || !globe || event.pointerId !== drag.pointerId) return

      const deltaX = event.clientX - drag.x
      const deltaY = event.clientY - drag.y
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
    dragRef.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY }
    onDraggingChange(true)
  }

  return (
    <group ref={globeRef} rotation={[0, EARTH_INITIAL_ROTATION_Y, 0]}>
      <mesh onPointerDown={handlePointerDown}>
        <sphereGeometry args={[EARTH_GLOBE_RADIUS, 64, 48]} />
        <meshStandardMaterial map={texture} roughness={0.88} metalness={0.04} />
      </mesh>

      <sprite scale={[2.75, 2.75, 1]} renderOrder={-1}>
        <spriteMaterial
          map={atmosphereGlow}
          color="#80bfef"
          transparent
          opacity={0.22}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </sprite>

      <mesh scale={1.025}>
        <sphereGeometry args={[EARTH_GLOBE_RADIUS, 48, 32]} />
        <meshBasicMaterial
          color="#7fc4ff"
          transparent
          opacity={0.2}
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
          />
        )
      })}
    </group>
  )
}

export function EarthScene({
  markers,
  selectedCharacterId,
  onSelectCharacter
}: EarthSceneProps): React.JSX.Element {
  const visible = useDocumentVisible()
  const [dragging, setDragging] = useState(false)

  return (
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
      <color attach="background" args={['#05070D']} />
      <ambientLight intensity={0.5} />
      <directionalLight position={[4.2, 2.4, 4]} intensity={1.9} color="#fff3e0" />
      <directionalLight position={[-4, 1.2, -2]} intensity={0.45} color="#80bfef" />
      <Starfield count={SOLAR_SYSTEM_ART.earthStarCount} radius={42} seed={31} opacity={0.8} />
      <EarthGlobe
        markers={markers}
        selectedCharacterId={selectedCharacterId}
        onSelectCharacter={onSelectCharacter}
        onDraggingChange={setDragging}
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
  )
}
