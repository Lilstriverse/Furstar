import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { FOUR_D_ART } from '../config/universe-layout'
import { createStarDotTexture } from '../lib/canvas-textures'
import { seededRandom } from '../lib/procedural-noise'

const NO_RAYCAST = (): void => {}

const PALETTE = {
  gold: '#F2D29B',
  warmGold: '#E7B870',
  ivory: '#F3E9D7',
  silver: '#D6E0EC',
  blueGrey: '#A2B8D4',
  cyan: '#9BE0E8',
  lilac: '#C7B4E4',
  coral: '#E7A18D'
} as const

type PaletteKey = keyof typeof PALETTE

interface SegmentBuilder {
  positions: number[]
  colors: number[]
}

interface BeadBuilder {
  positions: number[]
  colors: number[]
}

interface CurveSpec {
  radius: number
  ratio: number
  tiltX: number
  tiltZ: number
  tiltY: number
  start: number
  sweep: number
  color: PaletteKey
  brightness: number
  segments: number
}

function pushSegment(
  builder: SegmentBuilder,
  from: THREE.Vector3,
  to: THREE.Vector3,
  colorA: THREE.Color,
  colorB: THREE.Color
): void {
  builder.positions.push(from.x, from.y, from.z, to.x, to.y, to.z)
  builder.colors.push(colorA.r, colorA.g, colorA.b, colorB.r, colorB.g, colorB.b)
}

function pushBead(builder: BeadBuilder, point: THREE.Vector3, color: THREE.Color): void {
  builder.positions.push(point.x, point.y, point.z)
  builder.colors.push(color.r, color.g, color.b)
}

function ellipsePoint(
  radius: number,
  ratio: number,
  tiltX: number,
  tiltZ: number,
  tiltY: number,
  angle: number,
  target: THREE.Vector3
): THREE.Vector3 {
  const x0 = Math.cos(angle) * radius
  const z0 = Math.sin(angle) * radius * ratio
  const cx = Math.cos(tiltX)
  const sx = Math.sin(tiltX)
  const y1 = -z0 * sx
  const z1 = z0 * cx
  const cz = Math.cos(tiltZ)
  const sz = Math.sin(tiltZ)
  const x2 = x0 * cz - y1 * sz
  const y2 = x0 * sz + y1 * cz
  const cy = Math.cos(tiltY)
  const sy = Math.sin(tiltY)
  target.set(x2 * cy + z1 * sy, y2, -x2 * sy + z1 * cy)
  return target
}

function tint(key: PaletteKey, brightness: number): THREE.Color {
  return new THREE.Color(PALETTE[key]).multiplyScalar(brightness)
}

function buildLineCurve(builder: SegmentBuilder, spec: CurveSpec, randomPhase: number): void {
  const point = new THREE.Vector3()
  const next = new THREE.Vector3()
  const previous = new THREE.Vector3()
  ellipsePoint(spec.radius, spec.ratio, spec.tiltX, spec.tiltZ, spec.tiltY, spec.start, previous)
  for (let index = 1; index <= spec.segments; index += 1) {
    const t = index / spec.segments
    const angle = spec.start + spec.sweep * t
    ellipsePoint(spec.radius, spec.ratio, spec.tiltX, spec.tiltZ, spec.tiltY, angle, next)
    const shimmer = 0.86 + 0.14 * Math.sin(t * Math.PI * 2 + randomPhase)
    const color = tint(spec.color, spec.brightness * shimmer)
    point.copy(previous)
    pushSegment(builder, point, next, color, color)
    previous.copy(next)
  }
}

function buildBeadCurve(
  builder: BeadBuilder,
  spec: CurveSpec,
  beads: number,
  randomPhase: number
): void {
  const point = new THREE.Vector3()
  for (let index = 0; index < beads; index += 1) {
    const t = index / beads
    const angle = spec.start + spec.sweep * t
    ellipsePoint(spec.radius, spec.ratio, spec.tiltX, spec.tiltZ, spec.tiltY, angle, point)
    const shimmer = 0.7 + 0.3 * Math.sin(t * Math.PI * 2 + randomPhase)
    pushBead(builder, point, tint(spec.color, spec.brightness * shimmer))
  }
}

function buildTickRing(builder: SegmentBuilder): void {
  const inner = new THREE.Vector3()
  const outer = new THREE.Vector3()
  for (let index = 0; index < 72; index += 1) {
    const angle = (index / 72) * Math.PI * 2
    const major = index % 6 === 0
    const innerRadius = major ? 6.48 : 6.58
    const outerRadius = major ? 6.76 : 6.68
    inner.set(Math.cos(angle) * innerRadius, 0, Math.sin(angle) * innerRadius)
    outer.set(Math.cos(angle) * outerRadius, 0, Math.sin(angle) * outerRadius)
    const color = tint('gold', major ? 0.82 : 0.48)
    pushSegment(builder, inner, outer, color, color)
  }
}

function buildHeroTubes(): { geometry: THREE.BufferGeometry; color: string; opacity: number }[] {
  const specs: {
    radius: number
    ratio: number
    tiltX: number
    tiltZ: number
    tiltY: number
    color: string
    opacity: number
  }[] = [
    {
      radius: 4.18,
      ratio: 0.99,
      tiltX: 0.2,
      tiltZ: -0.08,
      tiltY: 0.15,
      color: PALETTE.gold,
      opacity: 0.62
    },
    {
      radius: 5.68,
      ratio: 0.95,
      tiltX: -0.19,
      tiltZ: 0.16,
      tiltY: -0.2,
      color: PALETTE.ivory,
      opacity: 0.46
    },
    {
      radius: 3.02,
      ratio: 1.02,
      tiltX: 0.32,
      tiltZ: 0.24,
      tiltY: 0.32,
      color: PALETTE.blueGrey,
      opacity: 0.4
    },
    {
      radius: 6.72,
      ratio: 0.94,
      tiltX: 0.12,
      tiltZ: -0.22,
      tiltY: 0.08,
      color: PALETTE.warmGold,
      opacity: 0.44
    }
  ]
  const point = new THREE.Vector3()
  return specs.map((spec) => {
    const points: THREE.Vector3[] = []
    const samples = 180
    for (let index = 0; index < samples; index += 1) {
      const angle = (index / samples) * Math.PI * 2
      ellipsePoint(spec.radius, spec.ratio, spec.tiltX, spec.tiltZ, spec.tiltY, angle, point)
      points.push(point.clone())
    }
    const curve = new THREE.CatmullRomCurve3(points, true, 'centripetal')
    return {
      geometry: new THREE.TubeGeometry(curve, 180, 0.014, 6, true),
      color: spec.color,
      opacity: spec.opacity
    }
  })
}

export function FourDOrbitalField(): React.JSX.Element {
  const groupRef = useRef<THREE.Group>(null)
  const dotTexture = useMemo(() => createStarDotTexture(), [])

  const data = useMemo(() => {
    const random = seededRandom(20261220)
    const fine: SegmentBuilder = { positions: [], colors: [] }
    const bright: SegmentBuilder = { positions: [], colors: [] }
    const beads: BeadBuilder = { positions: [], colors: [] }

    const ringRadii = [
      0.98, 1.14, 1.32, 1.52, 1.74, 1.98, 2.25, 2.56, 2.9, 3.3, 3.74, 4.24, 4.82, 5.46, 6.18, 6.95
    ]
    const ringColors: PaletteKey[] = [
      'gold',
      'ivory',
      'silver',
      'blueGrey',
      'gold',
      'cyan',
      'ivory',
      'warmGold',
      'lilac',
      'gold',
      'silver',
      'blueGrey',
      'ivory',
      'gold',
      'silver',
      'warmGold'
    ]

    ringRadii.forEach((radius, index) => {
      const spec: CurveSpec = {
        radius,
        ratio: 0.985 + (index % 3) * 0.012,
        tiltX: (random() - 0.5) * 0.12,
        tiltZ: (random() - 0.5) * 0.12,
        tiltY: (random() - 0.5) * 0.16,
        start: 0,
        sweep: Math.PI * 2,
        color: ringColors[index % ringColors.length] ?? 'gold',
        brightness: 0.7 + (index % 4) * 0.07,
        segments: 168
      }
      if (index % 5 === 2 || index % 7 === 3) {
        buildBeadCurve(
          beads,
          { ...spec, brightness: 0.72 + (index % 3) * 0.1 },
          100 + index * 5,
          index * 1.7
        )
      } else if (index === 2 || index === 5 || index === 8) {
        buildLineCurve(bright, { ...spec, brightness: 1.16 + (index % 3) * 0.08 }, index * 1.3)
      } else {
        buildLineCurve(fine, spec, index * 1.1)
      }
    })

    const tiltedColors: PaletteKey[] = [
      'ivory',
      'silver',
      'blueGrey',
      'cyan',
      'lilac',
      'gold',
      'warmGold',
      'silver'
    ]
    const tiltedRadii = [2.24, 2.72, 3.28, 3.92, 4.64, 5.46, 6.32, 6.98, 5.2, 4.0]
    tiltedRadii.forEach((radius, index) => {
      const full = index % 3 === 0
      const sweep = full ? Math.PI * 2 : Math.PI * (0.55 + random() * 0.75)
      const spec: CurveSpec = {
        radius,
        ratio: 0.64 + random() * 0.4,
        tiltX: (random() - 0.5) * 2.2,
        tiltZ: (random() - 0.5) * 1.5,
        tiltY: random() * Math.PI,
        start: random() * Math.PI * 2,
        sweep,
        color: tiltedColors[index % tiltedColors.length] ?? 'silver',
        brightness: 0.4 + (index % 4) * 0.08,
        segments: 150
      }
      buildLineCurve(fine, spec, index * 2.3)
      if (index % 4 === 0) {
        buildBeadCurve(
          beads,
          {
            ...spec,
            radius: radius * 1.045,
            ratio: spec.ratio * 0.96,
            brightness: 0.48,
            color: index % 8 === 0 ? 'cyan' : 'ivory'
          },
          86,
          index * 0.9
        )
      }
    })

    const heroSpecs: CurveSpec[] = [
      {
        radius: 5.1,
        ratio: 0.58,
        tiltX: 0.86,
        tiltZ: 0.38,
        tiltY: 0.44,
        start: 0.3,
        sweep: Math.PI * 1.34,
        color: 'gold',
        brightness: 1.28,
        segments: 200
      },
      {
        radius: 6.34,
        ratio: 0.72,
        tiltX: -0.62,
        tiltZ: 0.52,
        tiltY: 1.12,
        start: 2.4,
        sweep: Math.PI * 1.16,
        color: 'ivory',
        brightness: 1.18,
        segments: 200
      },
      {
        radius: 3.56,
        ratio: 0.82,
        tiltX: 1.1,
        tiltZ: -0.44,
        tiltY: 0.2,
        start: 4.2,
        sweep: Math.PI * 0.92,
        color: 'cyan',
        brightness: 1.04,
        segments: 160
      }
    ]
    heroSpecs.forEach((spec, index) => buildLineCurve(bright, spec, index * 1.5))
    buildTickRing(fine)

    return {
      fineGeometry: new THREE.BufferGeometry()
        .setAttribute('position', new THREE.Float32BufferAttribute(fine.positions, 3))
        .setAttribute('color', new THREE.Float32BufferAttribute(fine.colors, 3)),
      brightGeometry: new THREE.BufferGeometry()
        .setAttribute('position', new THREE.Float32BufferAttribute(bright.positions, 3))
        .setAttribute('color', new THREE.Float32BufferAttribute(bright.colors, 3)),
      beadGeometry: new THREE.BufferGeometry()
        .setAttribute('position', new THREE.Float32BufferAttribute(beads.positions, 3))
        .setAttribute('color', new THREE.Float32BufferAttribute(beads.colors, 3)),
      tubes: buildHeroTubes()
    }
  }, [])

  const materials = useMemo(
    () => ({
      fine: new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false
      }),
      bright: new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.8,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false
      }),
      beads: new THREE.PointsMaterial({
        size: 0.055,
        map: dotTexture,
        vertexColors: true,
        sizeAttenuation: true,
        transparent: true,
        opacity: 0.82,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false
      })
    }),
    [dotTexture]
  )

  const tubeMaterials = useMemo(
    () =>
      data.tubes.map(
        (tube) =>
          new THREE.MeshBasicMaterial({
            color: tube.color,
            transparent: true,
            opacity: tube.opacity,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            toneMapped: false
          })
      ),
    [data.tubes]
  )

  useEffect(
    () => () => {
      dotTexture.dispose()
      data.fineGeometry.dispose()
      data.brightGeometry.dispose()
      data.beadGeometry.dispose()
      data.tubes.forEach((tube) => tube.geometry.dispose())
      materials.fine.dispose()
      materials.bright.dispose()
      materials.beads.dispose()
      tubeMaterials.forEach((material) => material.dispose())
    },
    [data, dotTexture, materials, tubeMaterials]
  )

  useFrame((_, delta) => {
    if (groupRef.current) groupRef.current.rotation.y += delta * 0.015
  })

  return (
    <group
      ref={groupRef}
      rotation={[0.04, 0, -0.03]}
      scale={Math.min(1, FOUR_D_ART.orbitMaxRadius / 7.1)}
    >
      <lineSegments
        geometry={data.fineGeometry}
        material={materials.fine}
        raycast={NO_RAYCAST}
        renderOrder={-14}
        frustumCulled={false}
      />
      <lineSegments
        geometry={data.brightGeometry}
        material={materials.bright}
        raycast={NO_RAYCAST}
        renderOrder={-13}
        frustumCulled={false}
      />
      <points
        geometry={data.beadGeometry}
        material={materials.beads}
        raycast={NO_RAYCAST}
        renderOrder={-12}
        frustumCulled={false}
      />
      {data.tubes.map((tube, index) => (
        <mesh
          key={`four-d-hero-tube-${index}`}
          geometry={tube.geometry}
          material={tubeMaterials[index]}
          raycast={NO_RAYCAST}
          renderOrder={-11}
          frustumCulled={false}
        />
      ))}
    </group>
  )
}
