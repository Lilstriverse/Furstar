import { useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import type { AtlasMarker } from '../../atlas-stage/atlas-stage-contract'
import { Starfield } from '../components/Starfield'
import { LabelSprite, MarkerSprite } from '../components/SceneSprites'
import { useDocumentVisible } from '../hooks/use-document-visible'
import { usePointerCursor } from '../hooks/use-pointer-cursor'
import { createGlowTexture } from '../lib/canvas-textures'
import {
  SOLAR_BODIES,
  SOLAR_SYSTEM_ART,
  SOLAR_SYSTEM_CAMERA,
  type SolarBodyLayout
} from '../config/solar-system-layout'

interface SolarSystemSceneProps {
  spaceMarkers: AtlasMarker[]
  earthMarkerCount: number
  selectedCharacterId: string | null
  onSelectCharacter: (characterId: AtlasMarker['characterId']) => void
  onEnterEarth: () => void
}

const GL_OPTIONS = {
  antialias: true,
  alpha: false,
  powerPreference: 'high-performance'
} as const

function SolarSun(): React.JSX.Element {
  const glow = useMemo(() => createGlowTexture('#ffd9a0'), [])
  useEffect(() => () => glow.dispose(), [glow])

  return (
    <group>
      <mesh>
        <sphereGeometry args={[SOLAR_SYSTEM_ART.sunRadius, 32, 24]} />
        <meshBasicMaterial color={SOLAR_SYSTEM_ART.sunColor} />
      </mesh>
      <sprite scale={[SOLAR_SYSTEM_ART.sunRadius * 9, SOLAR_SYSTEM_ART.sunRadius * 9, 1]}>
        <spriteMaterial
          map={glow}
          color={SOLAR_SYSTEM_ART.sunGlowColor}
          transparent
          opacity={0.55}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </sprite>
      <pointLight color="#ffe6c2" intensity={26} distance={0} decay={2} />
      <LabelSprite
        text="太阳"
        color="#F0B86E"
        position={[0, SOLAR_SYSTEM_ART.sunRadius + 0.9, 0]}
        height={0.9}
      />
    </group>
  )
}

interface PlanetBodyProps {
  body: SolarBodyLayout
  earthMarkerCount: number
  onEnterEarth: () => void
}

function PlanetBody({ body, earthMarkerCount, onEnterEarth }: PlanetBodyProps): React.JSX.Element {
  const groupRef = useRef<THREE.Group>(null)
  const meshRef = useRef<THREE.Mesh>(null)
  const cursorHandlers = usePointerCursor()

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

  return (
    <group ref={groupRef}>
      <mesh ref={meshRef}>
        <sphereGeometry args={[body.planetRadius, 24, 16]} />
        <meshStandardMaterial color={body.color} roughness={0.74} metalness={0.06} />
      </mesh>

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
            color="#F0B86E"
            position={[0, body.planetRadius + 0.78, 0]}
            height={0.78}
            onClick={onEnterEarth}
          />
        </>
      )}

      {!body.entersEarth && (
        <LabelSprite text={label} position={[0, body.planetRadius + 0.66, 0]} height={0.7} />
      )}
    </group>
  )
}

function OrbitRing({
  radius,
  highlighted
}: {
  radius: number
  highlighted: boolean
}): React.JSX.Element {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[radius - 0.006, radius + 0.006, 128]} />
      <meshBasicMaterial
        color={highlighted ? '#f0b86e' : '#80bfef'}
        transparent
        opacity={highlighted ? 0.24 : SOLAR_SYSTEM_ART.orbitRingOpacity}
        side={THREE.DoubleSide}
        depthWrite={false}
      />
    </mesh>
  )
}

function SolarSystemContent({
  spaceMarkers,
  earthMarkerCount,
  selectedCharacterId,
  onSelectCharacter,
  onEnterEarth
}: SolarSystemSceneProps): React.JSX.Element {
  return (
    <>
      <color attach="background" args={['#05070D']} />
      <ambientLight intensity={0.32} />
      <Starfield count={SOLAR_SYSTEM_ART.starCount} radius={90} seed={11} opacity={0.85} />
      <SolarSun />

      {SOLAR_BODIES.map((body) => (
        <OrbitRing
          key={`orbit-${body.placeCode}`}
          radius={body.orbitRadius}
          highlighted={body.entersEarth}
        />
      ))}

      {SOLAR_BODIES.map((body) => (
        <PlanetBody
          key={body.placeCode}
          body={body}
          earthMarkerCount={earthMarkerCount}
          onEnterEarth={onEnterEarth}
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

  return (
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
      <SolarSystemContent {...props} />
    </Canvas>
  )
}
