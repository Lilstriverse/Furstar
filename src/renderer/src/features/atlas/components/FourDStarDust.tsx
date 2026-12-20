import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { FOUR_D_ART } from '../config/universe-layout'
import { createStarDotTexture } from '../lib/canvas-textures'
import { seededRandom } from '../lib/procedural-noise'

const NO_RAYCAST = (): void => {}

const DUST_COLORS = ['#F7E6C4', '#EFE8D8', '#C7DDEF', '#A9DCE6', '#D8C6EE', '#E8C78E'] as const

function buildPoints(
  count: number,
  seed: number,
  innerRadius: number,
  outerRadius: number,
  flatten: number
): THREE.BufferGeometry {
  const random = seededRandom(seed)
  const positions = new Float32Array(count * 3)
  const colors = new Float32Array(count * 3)
  for (let index = 0; index < count; index += 1) {
    const vertical = random() * 2 - 1
    const angle = random() * Math.PI * 2
    const distance = innerRadius + Math.pow(random(), 0.72) * (outerRadius - innerRadius)
    const ring = Math.sqrt(Math.max(0, 1 - vertical * vertical))
    positions[index * 3] = Math.cos(angle) * ring * distance
    positions[index * 3 + 1] = vertical * distance * flatten
    positions[index * 3 + 2] = Math.sin(angle) * ring * distance
    const color = new THREE.Color(
      DUST_COLORS[Math.floor(random() * DUST_COLORS.length)] ?? DUST_COLORS[0]
    )
    const brightness = 0.2 + Math.pow(random(), 2.1) * 0.75
    colors[index * 3] = color.r * brightness
    colors[index * 3 + 1] = color.g * brightness
    colors[index * 3 + 2] = color.b * brightness
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  return geometry
}

/** 四维宇宙的 3D 嵌入式星尘：细小金/象牙/青白尘点，营造纸面星图与高维星尘层次。 */
export function FourDStarDust(): React.JSX.Element {
  const groupRef = useRef<THREE.Group>(null)
  const dotTexture = useMemo(() => createStarDotTexture(), [])

  const geometries = useMemo(() => {
    const count = Math.max(1200, Math.round(FOUR_D_ART.starCount))
    return {
      far: buildPoints(Math.round(count * 0.68), 20261220, 12, 30, 0.82),
      near: buildPoints(Math.round(count * 0.32), 20261221, 3.6, 17, 0.7)
    }
  }, [])

  const materials = useMemo(
    () => ({
      far: new THREE.PointsMaterial({
        size: 0.085,
        map: dotTexture,
        vertexColors: true,
        sizeAttenuation: true,
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false
      }),
      near: new THREE.PointsMaterial({
        size: 0.055,
        map: dotTexture,
        vertexColors: true,
        sizeAttenuation: true,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false
      })
    }),
    [dotTexture]
  )

  useEffect(
    () => () => {
      dotTexture.dispose()
      geometries.far.dispose()
      geometries.near.dispose()
      materials.far.dispose()
      materials.near.dispose()
    },
    [dotTexture, geometries, materials]
  )

  useFrame((_, delta) => {
    if (groupRef.current) groupRef.current.rotation.y += delta * 0.004
  })

  return (
    <group ref={groupRef}>
      <points
        geometry={geometries.far}
        material={materials.far}
        raycast={NO_RAYCAST}
        renderOrder={-24}
        frustumCulled={false}
      />
      <points
        geometry={geometries.near}
        material={materials.near}
        raycast={NO_RAYCAST}
        renderOrder={-23}
        frustumCulled={false}
      />
    </group>
  )
}
