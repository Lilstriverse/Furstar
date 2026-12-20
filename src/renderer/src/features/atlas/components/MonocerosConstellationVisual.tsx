import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { PLACE_CODES } from '@shared/contracts'
import type { AtlasTheme } from '../config/atlas-theme'
import {
  MONOCEROS_MAIN_LINES,
  MONOCEROS_SECONDARY_LINES,
  MONOCEROS_STARS,
  MONOCEROS_REFERENCE_RA,
  MONOCEROS_X_SCALE,
  MONOCEROS_Y_SCALE,
  MONOCEROS_Z_SCALE,
  type MonocerosStar
} from '../config/monoceros-constellation'
import { createGlowTexture, createStarDotTexture } from '../lib/canvas-textures'
import { seededRandom } from '../lib/procedural-noise'
import type { TotalUniverseChildModel, TotalUniverseNodeBase } from '../lib/atlas-data'

const NO_RAYCAST = (): void => {}
type Vec3 = [number, number, number]

const TONE_COLORS: Record<MonocerosStar['tone'], string> = {
  blue: '#d5e4ff',
  white: '#f6f1e4',
  warm: '#ffe1b5',
  gold: '#f4cd8d'
}

function starLocalPosition(star: MonocerosStar, index: number): Vec3 {
  const x = -(star.ra - MONOCEROS_REFERENCE_RA) * MONOCEROS_X_SCALE
  const y = star.dec * MONOCEROS_Y_SCALE
  const z = Math.sin(star.ra * 1.7 + star.dec * 0.35 + index * 0.4) * MONOCEROS_Z_SCALE
  return [x, y, z]
}

function MonocerosGlow({
  position,
  color,
  scale,
  opacity
}: {
  position: Vec3
  color: string
  scale: number
  opacity: number
}): React.JSX.Element {
  const texture = useMemo(() => createGlowTexture(color), [color])
  const material = useMemo(
    () =>
      new THREE.SpriteMaterial({
        map: texture,
        color,
        transparent: true,
        opacity,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false
      }),
    [color, opacity, texture]
  )
  useEffect(() => () => texture.dispose(), [texture])
  useEffect(() => () => material.dispose(), [material])

  return (
    <sprite
      position={position}
      scale={[scale, scale, 1]}
      material={material}
      raycast={NO_RAYCAST}
      renderOrder={-1}
    />
  )
}

interface MonocerosConstellationVisualProps {
  place: TotalUniverseNodeBase & { children?: readonly TotalUniverseChildModel[] }
  theme: AtlasTheme
}

/**
 * 真实麒麟座结构的 3D 嵌入式星座视觉：
 * 使用近似公开星表的 27 颗亮/暗恒星与主次连线，叠加背景微星、亮星光晕与
 * 玫瑰星云周围的淡粉/冷蓝星尘辉光；不使用平面星座图，也不复制带版权星图。
 */
export function MonocerosConstellationVisual({
  place,
  theme
}: MonocerosConstellationVisualProps): React.JSX.Element {
  const dotTexture = useMemo(() => createStarDotTexture(), [])
  useEffect(() => () => dotTexture.dispose(), [dotTexture])

  const rosetteChild = place.children?.find(
    (child) => child.placeCode === PLACE_CODES.rosetteNebula
  )
  const rosetteLocal: Vec3 = rosetteChild
    ? [
        rosetteChild.position[0] - place.position[0],
        rosetteChild.position[1] - place.position[1],
        rosetteChild.position[2] - place.position[2]
      ]
    : [0.78, 0.55, 0.12]

  const data = useMemo(() => {
    const starPositions = new Map<string, Vec3>()
    const localStars = MONOCEROS_STARS.map((star, index) => {
      const position = starLocalPosition(star, index)
      starPositions.set(star.id, position)
      const base = new THREE.Color(TONE_COLORS[star.tone])
      const tone = theme.key === 'dark' ? 0.92 : 1
      const brightness = THREE.MathUtils.clamp(1.2 - (star.magnitude - 3.7) * 0.16, 0.44, 1) * tone
      return { star, position, color: base.clone().multiplyScalar(brightness) }
    })

    const brightPositions: number[] = []
    const brightColors: number[] = []
    const midPositions: number[] = []
    const midColors: number[] = []
    const faintPositions: number[] = []
    const faintColors: number[] = []

    localStars.forEach(({ star, position, color }) => {
      const isBright = star.magnitude <= 4.45
      const isMid = star.magnitude <= 5.15
      const targetPositions = isBright ? brightPositions : isMid ? midPositions : faintPositions
      const targetColors = isBright ? brightColors : isMid ? midColors : faintColors
      targetPositions.push(position[0], position[1], position[2])
      targetColors.push(color.r, color.g, color.b)
    })

    const build = (positions: number[], colors: number[]): THREE.BufferGeometry => {
      const buffer = new THREE.BufferGeometry()
      buffer.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(positions), 3))
      buffer.setAttribute('color', new THREE.BufferAttribute(Float32Array.from(colors), 3))
      return buffer
    }

    // 星座区域内淡星尘与背景微星：让麒麟座像真实星空区域，而不是孤立连线。
    const random = seededRandom(theme.key === 'dark' ? 9041 : 9013)
    const fieldPositions: number[] = []
    const fieldColors: number[] = []
    const fieldPalette = [
      new THREE.Color('#e6efff'),
      new THREE.Color('#cfdcff'),
      new THREE.Color('#fff3e2'),
      new THREE.Color('#f4e6d2'),
      new THREE.Color('#dce8ff')
    ]
    const fieldTotal = 190
    for (let index = 0; index < fieldTotal; index += 1) {
      const angle = random() * Math.PI * 2
      const radial = Math.pow(random(), 0.55)
      const x = Math.cos(angle) * 2.05 * radial
      const y = Math.sin(angle) * 1.38 * radial
      const z = (random() - 0.5) * 0.5
      const base = fieldPalette[Math.floor(random() * fieldPalette.length)] ?? fieldPalette[0]!
      const brightness = 0.13 + Math.pow(random(), 2.2) * 0.34
      fieldPositions.push(x, y, z)
      fieldColors.push(base.r * brightness, base.g * brightness, base.b * brightness)
    }

    const segmentGeometry = (segments: readonly [string, string][]): THREE.BufferGeometry => {
      const positions: number[] = []
      for (const [fromId, toId] of segments) {
        const from = starPositions.get(fromId)
        const to = starPositions.get(toId)
        if (!from || !to) continue
        positions.push(from[0], from[1], from[2], to[0], to[1], to[2])
      }
      const buffer = new THREE.BufferGeometry()
      buffer.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(positions), 3))
      return buffer
    }

    return {
      bright: build(brightPositions, brightColors),
      mid: build(midPositions, midColors),
      faint: build(faintPositions, faintColors),
      field: build(fieldPositions, fieldColors),
      mainLines: segmentGeometry(MONOCEROS_MAIN_LINES),
      secondaryLines: segmentGeometry(MONOCEROS_SECONDARY_LINES),
      brightStars: localStars.filter(({ star }) => star.magnitude <= 4.45)
    }
  }, [theme.key])

  const materials = useMemo(() => {
    const points = (size: number, opacity: number): THREE.PointsMaterial =>
      new THREE.PointsMaterial({
        size,
        map: dotTexture,
        sizeAttenuation: false,
        vertexColors: true,
        transparent: true,
        opacity,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false
      })
    const baseColor = new THREE.Color(place.color)
    const white = new THREE.Color('#ffffff')
    const mainLine = new THREE.LineBasicMaterial({
      color: baseColor.clone().lerp(white, 0.34),
      transparent: true,
      opacity: 0.54,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false
    })
    const secondaryLine = new THREE.LineBasicMaterial({
      color: baseColor.clone().multiplyScalar(0.78),
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false
    })
    return {
      points: [points(0.95, 0.58), points(1.35, 0.72), points(2.0, 0.86), points(3.25, 0.98)],
      mainLine,
      secondaryLine
    }
  }, [dotTexture, place.color])

  useEffect(
    () => () => {
      data.bright.dispose()
      data.mid.dispose()
      data.faint.dispose()
      data.field.dispose()
      data.mainLines.dispose()
      data.secondaryLines.dispose()
    },
    [data]
  )
  useEffect(
    () => () => {
      materials.points.forEach((material) => material.dispose())
      materials.mainLine.dispose()
      materials.secondaryLine.dispose()
    },
    [materials]
  )

  const pointsLayers: {
    geometry: THREE.BufferGeometry
    material: THREE.PointsMaterial
    order: number
  }[] = [
    { geometry: data.field, material: materials.points[0]!, order: -4 },
    { geometry: data.faint, material: materials.points[1]!, order: -4 },
    { geometry: data.mid, material: materials.points[2]!, order: -4 },
    { geometry: data.bright, material: materials.points[3]!, order: -3 }
  ]

  return (
    <group rotation={[-0.04, 0.03, 0.015]}>
      {pointsLayers.map((layer, index) => (
        <points
          key={`monoceros-stars-${index}`}
          geometry={layer.geometry}
          material={layer.material}
          raycast={NO_RAYCAST}
          renderOrder={layer.order}
          frustumCulled={false}
        />
      ))}
      <lineSegments
        geometry={data.mainLines}
        material={materials.mainLine}
        raycast={NO_RAYCAST}
        renderOrder={-3}
        frustumCulled={false}
      />
      <lineSegments
        geometry={data.secondaryLines}
        material={materials.secondaryLine}
        raycast={NO_RAYCAST}
        renderOrder={-4}
        frustumCulled={false}
      />

      {data.brightStars.map(({ star, position }) => (
        <MonocerosGlow
          key={`monoceros-glow-${star.id}`}
          position={position}
          color={TONE_COLORS[star.tone]}
          scale={0.34 + (5.2 - star.magnitude) * 0.22}
          opacity={0.24}
        />
      ))}

      {/* 玫瑰星云所在区域：淡粉与冷蓝星云辉光，视觉上明确属于麒麟座星群内部。 */}
      <MonocerosGlow position={rosetteLocal} color="#D55C91" scale={2.9} opacity={0.16} />
      <MonocerosGlow position={rosetteLocal} color="#8EA8E8" scale={4.6} opacity={0.06} />
    </group>
  )
}
