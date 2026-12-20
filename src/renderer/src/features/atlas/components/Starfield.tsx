import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { createStarDotTexture } from '../lib/canvas-textures'

interface StarfieldProps {
  count: number
  radius: number
  seed?: number
  opacity?: number
  palette?: 'real' | 'dark' | 'four_d'
  /** 点尺寸（屏幕像素，非衰减） */
  size?: number
  renderOrder?: number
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
 * 微星点带：大量暗弱细小星点 + 少量略亮星点，避免大光斑与鲜艳色块。
 * 星点使用单个 Points + 单份材质，圆点贴图与几何在卸载时显式释放。
 */
export function Starfield({
  count,
  radius,
  seed = 7,
  opacity = 0.9,
  palette = 'real',
  size = 1.2,
  renderOrder = 0
}: StarfieldProps): React.JSX.Element {
  const dotTexture = useMemo(() => createStarDotTexture(), [])
  useEffect(() => () => dotTexture.dispose(), [dotTexture])

  const geometry = useMemo(() => {
    const random = seededRandom(seed)
    const positions = new Float32Array(count * 3)
    const colors = new Float32Array(count * 3)

    for (let index = 0; index < count; index += 1) {
      const vertical = random() * 2 - 1
      const angle = random() * Math.PI * 2
      const distance = radius * (0.72 + random() * 0.28)
      const ring = Math.sqrt(1 - vertical * vertical)

      positions[index * 3] = Math.cos(angle) * ring * distance
      positions[index * 3 + 1] = vertical * distance
      positions[index * 3 + 2] = Math.sin(angle) * ring * distance

      // 大多数星点非常暗弱，只有极少数略亮，形成安静深邃的星空层次。
      const brightness = 0.16 + Math.pow(random(), 2.1) * 0.74
      const tint = random()

      if (palette === 'dark') {
        // 暗宇宙：冷紫白微星为主，极少数暗金/深紫微尘，保持深黑低调。
        if (tint > 0.91) {
          colors[index * 3] = 0.9 * brightness * 0.86
          colors[index * 3 + 1] = 0.76 * brightness * 0.86
          colors[index * 3 + 2] = 0.5 * brightness * 0.86
        } else if (tint < 0.24) {
          colors[index * 3] = 0.66 * brightness
          colors[index * 3 + 1] = 0.54 * brightness
          colors[index * 3 + 2] = 0.96 * brightness
        } else {
          const cool = 0.7 + tint * 0.14
          colors[index * 3] = cool * 0.92 * brightness
          colors[index * 3 + 1] = (0.64 + tint * 0.1) * 0.92 * brightness
          colors[index * 3 + 2] = (0.84 + (1 - tint) * 0.12) * brightness
        }
      } else if (palette === 'four_d') {
        // 四维宇宙：珍珠白微星，保持安静不抢主体。
        colors[index * 3] = (0.78 + Math.sin(index * 1.7) * 0.08) * brightness
        colors[index * 3 + 1] = (0.8 + Math.cos(index * 1.3) * 0.07) * brightness
        colors[index * 3 + 2] = (0.88 + Math.sin(index * 0.9) * 0.06) * brightness
      } else if (tint < 0.58) {
        // 现实层：蓝白微星
        colors[index * 3] = 0.78 * brightness
        colors[index * 3 + 1] = 0.86 * brightness
        colors[index * 3 + 2] = 1.0 * brightness
      } else if (tint < 0.86) {
        // 纯白微星
        colors[index * 3] = 0.95 * brightness
        colors[index * 3 + 1] = 0.97 * brightness
        colors[index * 3 + 2] = 1.0 * brightness
      } else {
        // 极少数暖白星点
        colors[index * 3] = 1.0 * brightness
        colors[index * 3 + 1] = 0.92 * brightness
        colors[index * 3 + 2] = 0.82 * brightness
      }
    }

    const buffer = new THREE.BufferGeometry()
    buffer.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    buffer.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    return buffer
  }, [count, radius, seed, palette])

  const material = useMemo(
    () =>
      new THREE.PointsMaterial({
        size,
        map: dotTexture,
        sizeAttenuation: false,
        vertexColors: true,
        transparent: true,
        opacity,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      }),
    [dotTexture, opacity, size]
  )

  useEffect(() => () => geometry.dispose(), [geometry])
  useEffect(() => () => material.dispose(), [material])

  return (
    <points
      geometry={geometry}
      material={material}
      renderOrder={renderOrder}
      frustumCulled={false}
    />
  )
}
