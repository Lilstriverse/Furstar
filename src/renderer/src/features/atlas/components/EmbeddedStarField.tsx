import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import type { AtlasTheme } from '../config/atlas-theme'
import { PLACE_CODES } from '@shared/contracts'
import { TOTAL_UNIVERSE_SLOTS } from '../config/universe-layout'
import { createStarDotTexture } from '../lib/canvas-textures'
import { seededRandom } from '../lib/procedural-noise'

const NO_RAYCAST = (): void => {}

type Vec3 = [number, number, number]

interface StarLayerBuffer {
  positions: number[]
  colors: number[]
}

function getPlaceAnchor(placeCode: string): Vec3 {
  const slot = TOTAL_UNIVERSE_SLOTS.find((item) => item.placeCode === placeCode)
  return slot ? slot.position : [0, 0, 0]
}

function getChildAnchor(parentCode: string, childCode: string): Vec3 {
  const parent = TOTAL_UNIVERSE_SLOTS.find((item) => item.placeCode === parentCode)
  const child = parent?.children?.find((item) => item.placeCode === childCode)
  if (!parent || !child) return getPlaceAnchor(childCode)
  return [
    parent.position[0] + child.offset[0] * parent.radius,
    parent.position[1] + child.offset[1] * parent.radius,
    parent.position[2] + child.offset[2] * parent.radius
  ]
}

function pickStarColor(
  palette: readonly THREE.Color[],
  random: () => number,
  brightness: number
): [number, number, number] {
  const base = palette[Math.floor(random() * palette.length)] ?? palette[0]
  if (!base) return [brightness, brightness, brightness]
  return [base.r * brightness, base.g * brightness, base.b * brightness]
}

/**
 * 总宇宙 3D 嵌入式星点场：
 * 星点只分布在中心黑洞、太阳系、J0040+41、麒麟座与玫瑰星云附近；
 * 空旷区域保持纯黑虚空，不使用满屏平面背景星空图。
 */
export function EmbeddedStarField({ theme }: { theme: AtlasTheme }): React.JSX.Element {
  const dotTexture = useMemo(() => createStarDotTexture(), [])
  useEffect(() => () => dotTexture.dispose(), [dotTexture])

  const layers = useMemo(() => {
    const random = seededRandom(theme.key === 'dark' ? 821 : 733)
    const countScale = theme.key === 'dark' ? 0.88 : 1
    const layerBuffers: StarLayerBuffer[] = [
      { positions: [], colors: [] },
      { positions: [], colors: [] },
      { positions: [], colors: [] }
    ]

    const palettes =
      theme.key === 'dark'
        ? [
            new THREE.Color('#e9dcff'),
            new THREE.Color('#cbb7ff'),
            new THREE.Color('#f0d3e7'),
            new THREE.Color('#b9c6ff')
          ]
        : [
            new THREE.Color('#ffffff'),
            new THREE.Color('#dbe9ff'),
            new THREE.Color('#c9d8ff'),
            new THREE.Color('#fff0da'),
            new THREE.Color('#ffe0c2')
          ]

    const pushStar = (x: number, y: number, z: number, brightnessScale = 1): void => {
      const layerRoll = random()
      const layerIndex = layerRoll < 0.66 ? 0 : layerRoll < 0.93 ? 1 : 2
      const buffer = layerBuffers[layerIndex]
      if (!buffer) return
      const brightness =
        (0.14 + Math.pow(random(), 2.0) * 0.68) * brightnessScale * (layerIndex === 2 ? 1.08 : 1)
      const [r, g, b] = pickStarColor(palettes, random, brightness)
      buffer.positions.push(x, y, z)
      buffer.colors.push(r, g, b)
    }

    const addSphericalCluster = (
      center: Vec3,
      radius: Vec3,
      count: number,
      brightnessScale = 1
    ): void => {
      const total = Math.max(1, Math.round(count * countScale))
      for (let index = 0; index < total; index += 1) {
        const vertical = random() * 2 - 1
        const angle = random() * Math.PI * 2
        const ring = Math.sqrt(1 - vertical * vertical)
        const radial = Math.pow(random(), 1.7)
        pushStar(
          center[0] + Math.cos(angle) * ring * radius[0] * radial,
          center[1] + vertical * radius[1] * radial,
          center[2] + Math.sin(angle) * ring * radius[2] * radial,
          brightnessScale
        )
      }
    }

    const addEllipticalCluster = (
      center: Vec3,
      radiusX: number,
      radiusY: number,
      depth: number,
      count: number,
      rotation: number,
      brightnessScale = 1
    ): void => {
      const total = Math.max(1, Math.round(count * countScale))
      const cosR = Math.cos(rotation)
      const sinR = Math.sin(rotation)
      for (let index = 0; index < total; index += 1) {
        const angle = random() * Math.PI * 2
        const radial = Math.pow(random(), 0.72)
        const localX = Math.cos(angle) * radiusX * radial
        const localY = Math.sin(angle) * radiusY * radial
        pushStar(
          center[0] + localX * cosR - localY * sinR,
          center[1] + localX * sinR + localY * cosR,
          center[2] + (random() - 0.5) * depth,
          brightnessScale
        )
      }
    }

    // 1) 中央超大质量黑洞周围：加密加亮的环状微星群，避开中心阴影并保持深空摄影质感。
    {
      const total = Math.round(2150 * countScale)
      for (let index = 0; index < total; index += 1) {
        const angle = random() * Math.PI * 2
        const radius = 1.95 + Math.pow(random(), 0.66) * 7.4
        pushStar(
          Math.cos(angle) * radius,
          (random() - 0.5) * 1.9 + Math.sin(angle * 2) * 0.42,
          Math.sin(angle) * radius * 0.66,
          1.12
        )
      }
      // 黑洞内环微星：让中心区域不再显得偏暗稀疏，但仍让位于黑洞阴影与吸积盘。
      const innerTotal = Math.round(560 * countScale)
      for (let index = 0; index < innerTotal; index += 1) {
        const angle = random() * Math.PI * 2
        const radius = 1.25 + Math.pow(random(), 0.85) * 1.65
        pushStar(
          Math.cos(angle) * radius,
          (random() - 0.5) * 1.15,
          Math.sin(angle) * radius * 0.72,
          1.28
        )
      }
    }

    // 2) 太阳系节点与 J0040+41 热点的局部 3D 星群。
    addSphericalCluster(getPlaceAnchor(PLACE_CODES.solarSystem), [0.95, 0.72, 0.95], 135, 0.86)
    addEllipticalCluster(
      getPlaceAnchor(PLACE_CODES.andromedaBlackHole),
      1.65,
      0.55,
      0.9,
      330,
      0.24,
      0.9
    )

    // 3) 麒麟座区域星群与嵌入其中的玫瑰星云局部星尘。
    const monocerosAnchor = getPlaceAnchor(PLACE_CODES.monoceros)
    addSphericalCluster(monocerosAnchor, [2.35, 1.7, 1.9], 560, 0.82)
    const rosetteAnchor = getChildAnchor(PLACE_CODES.monoceros, PLACE_CODES.rosetteNebula)
    addSphericalCluster(rosetteAnchor, [1.18, 0.96, 1.08], 760, 0.96)

    return layerBuffers.map((buffer) => {
      const geometry = new THREE.BufferGeometry()
      geometry.setAttribute(
        'position',
        new THREE.BufferAttribute(Float32Array.from(buffer.positions), 3)
      )
      geometry.setAttribute('color', new THREE.BufferAttribute(Float32Array.from(buffer.colors), 3))
      return geometry
    })
  }, [theme.key])

  const materials = useMemo(
    () => [
      new THREE.PointsMaterial({
        size: 0.85,
        map: dotTexture,
        sizeAttenuation: false,
        vertexColors: true,
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false
      }),
      new THREE.PointsMaterial({
        size: 1.2,
        map: dotTexture,
        sizeAttenuation: false,
        vertexColors: true,
        transparent: true,
        opacity: 0.76,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false
      }),
      new THREE.PointsMaterial({
        size: 1.75,
        map: dotTexture,
        sizeAttenuation: false,
        vertexColors: true,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false
      })
    ],
    [dotTexture]
  )

  useEffect(
    () => () => {
      layers.forEach((geometry) => geometry.dispose())
    },
    [layers]
  )
  useEffect(
    () => () => {
      materials.forEach((material) => material.dispose())
    },
    [materials]
  )

  return (
    <group>
      {layers.map((geometry, index) => (
        <points
          key={`embedded-stars-${index}`}
          geometry={geometry}
          material={materials[index]}
          raycast={NO_RAYCAST}
          renderOrder={-3}
          frustumCulled={false}
        />
      ))}
    </group>
  )
}
