import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { createGlowTexture } from '../lib/canvas-textures'

const NO_RAYCAST = (): void => {}

const RING_SPECS = [
  { radius: 0.58, tube: 0.005, color: '#F2D39D', opacity: 0.64, tilt: [0.4, 0.2, 0.1] },
  { radius: 0.82, tube: 0.005, color: '#F5EBD9', opacity: 0.46, tilt: [-0.5, 0.3, -0.2] },
  { radius: 1.08, tube: 0.004, color: '#E9C58B', opacity: 0.34, tilt: [0.7, -0.4, 0.3] }
] as const

/** 四维宇宙中心：暖金引力核心 + 多层星盘/浑天仪光环，提供古典星图的核心光源。 */
export function FourDCenterCore(): React.JSX.Element {
  const glowRef = useRef<THREE.Sprite>(null)
  const innerGlowRef = useRef<THREE.Sprite>(null)
  const ringGroupRef = useRef<THREE.Group>(null)
  const ringGroupAltRef = useRef<THREE.Group>(null)

  const textures = useMemo(
    () => ({
      gold: createGlowTexture('#F4CF91'),
      ivory: createGlowTexture('#FFF1D6'),
      cyan: createGlowTexture('#9ADCE6')
    }),
    []
  )

  const ringData = useMemo(
    () =>
      RING_SPECS.map((spec) => ({
        spec,
        geometry: new THREE.TorusGeometry(spec.radius, spec.tube, 6, 180),
        material: new THREE.MeshBasicMaterial({
          color: new THREE.Color(spec.color).multiplyScalar(1.08),
          transparent: true,
          opacity: spec.opacity,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          toneMapped: false
        })
      })),
    []
  )

  useEffect(
    () => () => {
      textures.gold.dispose()
      textures.ivory.dispose()
      textures.cyan.dispose()
      ringData.forEach((ring) => {
        ring.geometry.dispose()
        ring.material.dispose()
      })
    },
    [ringData, textures]
  )

  useFrame((state) => {
    const time = state.clock.elapsedTime
    const pulse = 0.86 + 0.14 * Math.sin(time * 0.9)
    if (glowRef.current) {
      const material = glowRef.current.material as THREE.SpriteMaterial
      material.opacity = 0.16 * pulse
      glowRef.current.scale.setScalar(4.6 + Math.sin(time * 0.7) * 0.22)
    }
    if (innerGlowRef.current) {
      const material = innerGlowRef.current.material as THREE.SpriteMaterial
      material.opacity = 0.46 * (0.9 + 0.1 * Math.sin(time * 1.4 + 0.7))
    }
    if (ringGroupRef.current) {
      ringGroupRef.current.rotation.y = time * 0.08
      ringGroupRef.current.rotation.x = Math.sin(time * 0.11) * 0.16
    }
    if (ringGroupAltRef.current) {
      ringGroupAltRef.current.rotation.y = -time * 0.055
      ringGroupAltRef.current.rotation.z = Math.cos(time * 0.09) * 0.14
    }
  })

  return (
    <group>
      <sprite ref={glowRef} scale={[4.6, 4.6, 1]} raycast={NO_RAYCAST} renderOrder={-11}>
        <spriteMaterial
          map={textures.gold}
          color="#F6D49A"
          transparent
          opacity={0.2}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </sprite>
      <sprite scale={[2.1, 2.1, 1]} raycast={NO_RAYCAST} renderOrder={-10}>
        <spriteMaterial
          map={textures.cyan}
          color="#A8DFE8"
          transparent
          opacity={0.16}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </sprite>
      <sprite ref={innerGlowRef} scale={[1.05, 1.05, 1]} raycast={NO_RAYCAST} renderOrder={-9}>
        <spriteMaterial
          map={textures.ivory}
          color="#FFF2D9"
          transparent
          opacity={0.62}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </sprite>
      <mesh raycast={NO_RAYCAST} renderOrder={1}>
        <sphereGeometry args={[0.17, 32, 24]} />
        <meshBasicMaterial color="#FFF6E3" toneMapped={false} />
      </mesh>

      <group ref={ringGroupRef}>
        {ringData.slice(0, 2).map((ring, index) => (
          <mesh
            key={`four-d-core-ring-${index}`}
            geometry={ring.geometry}
            material={ring.material}
            rotation={ring.spec.tilt as unknown as [number, number, number]}
            raycast={NO_RAYCAST}
            renderOrder={-8}
          />
        ))}
      </group>
      <group ref={ringGroupAltRef}>
        {ringData.slice(2).map((ring, index) => (
          <mesh
            key={`four-d-core-ring-alt-${index}`}
            geometry={ring.geometry}
            material={ring.material}
            rotation={ring.spec.tilt as unknown as [number, number, number]}
            raycast={NO_RAYCAST}
            renderOrder={-8}
          />
        ))}
      </group>
    </group>
  )
}
