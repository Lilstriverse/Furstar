import { useEffect, useMemo } from 'react'
import * as THREE from 'three'

interface StarfieldProps {
  count: number
  radius: number
  seed?: number
  opacity?: number
}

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

/**
 * 星点使用单个 Points + 单份材质，不为每颗星创建独立网格。
 * 所有几何与材质在卸载时显式释放。
 */
export function Starfield({
  count,
  radius,
  seed = 7,
  opacity = 0.9
}: StarfieldProps): React.JSX.Element {
  const geometry = useMemo(() => {
    const random = seededRandom(seed)
    const positions = new Float32Array(count * 3)
    const colors = new Float32Array(count * 3)
    const color = new THREE.Color()

    for (let index = 0; index < count; index += 1) {
      const vertical = random() * 2 - 1
      const angle = random() * Math.PI * 2
      const distance = radius * (0.72 + random() * 0.28)
      const ring = Math.sqrt(1 - vertical * vertical)

      positions[index * 3] = Math.cos(angle) * ring * distance
      positions[index * 3 + 1] = vertical * distance
      positions[index * 3 + 2] = Math.sin(angle) * ring * distance

      const warmth = random()
      const brightness = 0.48 + random() * 0.52
      color.setRGB(
        (0.72 + warmth * 0.28) * brightness,
        (0.8 + warmth * 0.16) * brightness,
        (0.94 + warmth * 0.06) * brightness
      )
      colors[index * 3] = color.r
      colors[index * 3 + 1] = color.g
      colors[index * 3 + 2] = color.b
    }

    const buffer = new THREE.BufferGeometry()
    buffer.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    buffer.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    return buffer
  }, [count, radius, seed])

  const material = useMemo(
    () =>
      new THREE.PointsMaterial({
        size: 2,
        sizeAttenuation: false,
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

  return <points geometry={geometry} material={material} frustumCulled={false} />
}
