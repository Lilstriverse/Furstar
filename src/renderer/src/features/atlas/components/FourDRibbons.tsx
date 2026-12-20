import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { seededRandom } from '../lib/procedural-noise'

const NO_RAYCAST = (): void => {}

const COLORS = {
  ivory: '#F2E8D8',
  warmIvory: '#F8E9CE',
  silver: '#D7E1EE',
  blueGrey: '#9CB6D4',
  cyan: '#9ADDE6',
  lilac: '#C4B0E4',
  gold: '#EECF96',
  warmGold: '#E5B972'
} as const

type ColorKey = keyof typeof COLORS

function colorFrom(key: ColorKey, bright = 1): THREE.Color {
  return new THREE.Color(COLORS[key]).multiplyScalar(bright)
}

interface RibbonSpec {
  points: [number, number, number][]
  width: number
  twist: number
  phase: number
  colors: [ColorKey, ColorKey, ColorKey]
  brightness: number
  opacity: number
  closed?: boolean
  segments?: number
}

function buildRibbonGeometry(spec: RibbonSpec): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(
    spec.points.map((point) => new THREE.Vector3(...point)),
    spec.closed ?? false,
    'centripetal'
  )
  const segments = spec.segments ?? 200
  const frames = curve.computeFrenetFrames(segments, spec.closed ?? false)
  const across = 3
  const positions: number[] = []
  const colors: number[] = []
  const indices: number[] = []
  const cA = colorFrom(spec.colors[0], 1)
  const cB = colorFrom(spec.colors[1], 1)
  const cC = colorFrom(spec.colors[2], 1)
  const point = new THREE.Vector3()
  const normal = new THREE.Vector3()
  const binormal = new THREE.Vector3()
  const direction = new THREE.Vector3()
  const shade = new THREE.Color()

  for (let index = 0; index <= segments; index += 1) {
    const t = Math.min(1, index / segments)
    curve.getPointAt(t, point)
    const frameIndex = Math.min(index, segments - 1)
    const N = frames.normals[frameIndex] ?? new THREE.Vector3(0, 1, 0)
    const B = frames.binormals[frameIndex] ?? new THREE.Vector3(1, 0, 0)
    const twist = spec.twist * t * Math.PI * 2 + spec.phase
    normal.copy(N).multiplyScalar(Math.cos(twist)).addScaledVector(B, Math.sin(twist))
    binormal.copy(N).multiplyScalar(-Math.sin(twist)).addScaledVector(B, Math.cos(twist))
    direction.copy(normal).sub(binormal)
    const profile = 0.72 + 0.28 * Math.sin(t * Math.PI * 2 * 1.15 + spec.phase)
    const halfWidth = spec.width * profile * 0.5

    if (t < 0.34) shade.copy(cA).lerp(cB, t / 0.34)
    else shade.copy(cB).lerp(cC, (t - 0.34) / 0.66)
    shade.multiplyScalar(spec.brightness)

    for (let slice = 0; slice < across; slice += 1) {
      const offset = (slice / (across - 1) - 0.5) * 2 * halfWidth
      positions.push(
        point.x + normal.x * offset,
        point.y + normal.y * offset,
        point.z + normal.z * offset
      )
      const edgeShade = slice === 1 ? 1.16 : 0.62
      colors.push(shade.r * edgeShade, shade.g * edgeShade, shade.b * edgeShade)
    }

    if (index < segments) {
      const base = index * across
      const next = (index + 1) * across
      for (let slice = 0; slice < across - 1; slice += 1) {
        const a = base + slice
        const b = base + slice + 1
        const c = next + slice
        const d = next + slice + 1
        indices.push(a, c, b, b, c, d)
      }
    }
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  geometry.computeBoundingSphere()
  return geometry
}

const RIBBON_SPECS: readonly RibbonSpec[] = [
  {
    points: [
      [-8.8, 0.7, -1.8],
      [-6.6, 2.8, -4.1],
      [-2.8, 3.7, -5.3],
      [1.8, 3.4, -5.1],
      [5.6, 2.1, -3.4],
      [8.1, 0.1, -1.0]
    ],
    width: 0.2,
    twist: 0.42,
    phase: 0.3,
    colors: ['ivory', 'silver', 'gold'],
    brightness: 0.78,
    opacity: 0.13,
    segments: 240
  },
  {
    points: [
      [-7.6, -2.7, 2.2],
      [-4.3, -3.45, 4.4],
      [0.4, -3.25, 5.7],
      [4.9, -2.45, 4.7],
      [7.5, -1.2, 2.3]
    ],
    width: 0.25,
    twist: 0.3,
    phase: 1.4,
    colors: ['blueGrey', 'ivory', 'lilac'],
    brightness: 0.78,
    opacity: 0.17,
    segments: 220
  },
  {
    points: [
      [6.3, 4.3, -1.6],
      [7.8, 1.4, -0.5],
      [7.3, -1.6, 1.4],
      [5.5, -3.7, 3.1],
      [3.7, -2.1, 4.2]
    ],
    width: 0.21,
    twist: 0.55,
    phase: 2.2,
    colors: ['gold', 'warmIvory', 'cyan'],
    brightness: 0.82,
    opacity: 0.16,
    segments: 200
  },
  {
    points: [
      [-6.2, 3.2, 2.6],
      [-2.4, 4.6, 3.3],
      [2.8, 4.1, 2.8],
      [6.4, 2.5, 1.6],
      [7.1, 0.1, -0.4],
      [4.8, -2.4, -2.4],
      [0.2, -3.6, -2.9],
      [-4.4, -2.5, -1.8],
      [-7.2, -0.2, 0.4],
      [-7.0, 2.0, 2.4]
    ],
    width: 0.17,
    twist: 1.45,
    phase: 0.8,
    colors: ['silver', 'ivory', 'cyan'],
    brightness: 0.74,
    opacity: 0.12,
    segments: 280,
    closed: true
  }
]

function RibbonMesh({ spec, index }: { spec: RibbonSpec; index: number }): React.JSX.Element {
  const meshRef = useRef<THREE.Mesh>(null)
  const geometry = useMemo(() => buildRibbonGeometry(spec), [spec])
  const material = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: spec.opacity,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false
      }),
    [spec.opacity]
  )

  useEffect(
    () => () => {
      geometry.dispose()
      material.dispose()
    },
    [geometry, material]
  )

  useFrame((state) => {
    const mesh = meshRef.current
    if (!mesh) return
    const time = state.clock.elapsedTime
    mesh.rotation.y = Math.sin(time * 0.055 + index * 1.7) * 0.08 + index * 0.12
    mesh.rotation.z = Math.sin(time * 0.045 + index * 0.9) * 0.035
    mesh.position.y = Math.sin(time * 0.07 + index * 1.3) * 0.12
  })

  return (
    <mesh
      ref={meshRef}
      geometry={geometry}
      material={material}
      raycast={NO_RAYCAST}
      renderOrder={-18}
      frustumCulled={false}
    />
  )
}

/** 四维扭结：三叶结曲线管，象征高维流形 / 折叠空间。 */
function FourDKnot(): React.JSX.Element {
  const knotRef = useRef<THREE.Mesh>(null)

  const { geometry, material } = useMemo(() => {
    const points: THREE.Vector3[] = []
    const samples = 180
    for (let index = 0; index < samples; index += 1) {
      const t = (index / samples) * Math.PI * 2
      const radius = 2.05 + 0.42 * Math.cos(t * 3)
      points.push(
        new THREE.Vector3(Math.cos(t) * radius, Math.sin(t * 3) * 0.58, Math.sin(t) * radius)
      )
    }
    const curve = new THREE.CatmullRomCurve3(points, true, 'centripetal')
    return {
      geometry: new THREE.TubeGeometry(curve, 220, 0.022, 6, true),
      material: new THREE.MeshBasicMaterial({
        color: new THREE.Color(COLORS.gold).multiplyScalar(0.95),
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false
      })
    }
  }, [])

  useEffect(
    () => () => {
      geometry.dispose()
      material.dispose()
    },
    [geometry, material]
  )

  useFrame((state) => {
    const mesh = knotRef.current
    if (!mesh) return
    const time = state.clock.elapsedTime
    mesh.rotation.y = time * 0.04 + 0.7
    mesh.rotation.x = 0.48 + Math.sin(time * 0.08) * 0.06
  })

  return (
    <mesh
      ref={knotRef}
      geometry={geometry}
      material={material}
      raycast={NO_RAYCAST}
      renderOrder={-17}
      frustumCulled={false}
    />
  )
}

/** 流动引力线场：银白/青灰/暗金/淡紫的旋涡流线，像四维涡旋展开。 */
function GravityFlowField(): React.JSX.Element {
  const groupRef = useRef<THREE.Group>(null)

  const geometry = useMemo(() => {
    const random = seededRandom(20261220)
    const positions: number[] = []
    const colors: number[] = []
    const palette = [
      colorFrom('silver', 1),
      colorFrom('ivory', 1),
      colorFrom('cyan', 1),
      colorFrom('blueGrey', 1),
      colorFrom('lilac', 0.95),
      colorFrom('warmGold', 0.9)
    ]
    const current = new THREE.Color()
    const next = new THREE.Color()
    const pointA = new THREE.Vector3()
    const pointB = new THREE.Vector3()
    const lineCount = 58

    for (let line = 0; line < lineCount; line += 1) {
      const baseRadius = 3.05 + Math.pow(random(), 0.8) * 5.35
      const startAngle = random() * Math.PI * 2
      const turns = 0.65 + random() * 1.35
      const yBase = (random() - 0.5) * 3.2
      const yAmp = 0.25 + random() * 1.15
      const yPhase = random() * Math.PI * 2
      const radiusWobble = 0.2 + random() * 0.55
      const segments = 62
      const colorA = palette[Math.floor(random() * palette.length)] ?? palette[0]!
      const colorB = palette[Math.floor(random() * palette.length)] ?? palette[1]!
      const brightness = 0.38 + random() * 0.48

      const sample = (t: number, target: THREE.Vector3): void => {
        const angle =
          startAngle + turns * t * Math.PI * 2 + Math.sin(t * Math.PI * 2 + yPhase) * 0.22
        const radius = baseRadius + Math.sin(t * Math.PI * 2.2 + yPhase) * radiusWobble
        const y = yBase + Math.sin(t * Math.PI * 2 * 1.35 + yPhase) * yAmp
        target.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius)
      }

      let previousT = 0
      sample(0, pointA)
      for (let step = 1; step <= segments; step += 1) {
        const t = step / segments
        sample(t, pointB)
        current.copy(colorA).lerp(colorB, previousT).multiplyScalar(brightness)
        next.copy(colorA).lerp(colorB, t).multiplyScalar(brightness)
        positions.push(pointA.x, pointA.y, pointA.z, pointB.x, pointB.y, pointB.z)
        colors.push(current.r, current.g, current.b, next.r, next.g, next.b)
        pointA.copy(pointB)
        previousT = t
      }
    }

    const buffer = new THREE.BufferGeometry()
    buffer.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    buffer.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    return buffer
  }, [])

  const material = useMemo(
    () =>
      new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.26,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false
      }),
    []
  )

  useEffect(
    () => () => {
      geometry.dispose()
      material.dispose()
    },
    [geometry, material]
  )

  useFrame((_, delta) => {
    if (groupRef.current) groupRef.current.rotation.y -= delta * 0.012
  })

  return (
    <group ref={groupRef} rotation={[0.06, 0, 0.05]}>
      <lineSegments
        geometry={geometry}
        material={material}
        raycast={NO_RAYCAST}
        renderOrder={-20}
        frustumCulled={false}
      />
    </group>
  )
}

/** 时空弯曲网格：在中心下陷的引力井/网格曲面。 */
function SpacetimeLattice(): React.JSX.Element {
  const groupRef = useRef<THREE.Group>(null)

  const geometry = useMemo(() => {
    const positions: number[] = []
    const colors: number[] = []
    const ringColor = colorFrom('blueGrey', 0.75)
    const spokeColor = colorFrom('cyan', 0.62)
    const goldColor = colorFrom('gold', 0.84)
    const push = (a: THREE.Vector3, b: THREE.Vector3, ca: THREE.Color, cb: THREE.Color): void => {
      positions.push(a.x, a.y, a.z, b.x, b.y, b.z)
      colors.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b)
    }
    const warp = (radius: number, angle: number): THREE.Vector3 => {
      const y =
        -1.25 -
        1.2 * Math.exp(-radius / 1.85) +
        0.07 * Math.sin(radius * 1.7 + angle * 3) * (radius / 7)
      return new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius)
    }

    const radii = [1.28, 1.7, 2.2, 2.8, 3.5, 4.28, 5.12, 6.0, 6.9]
    const samples = 112
    radii.forEach((radius, index) => {
      const color = index % 4 === 0 ? goldColor : ringColor
      for (let step = 0; step < samples; step += 1) {
        const a0 = (step / samples) * Math.PI * 2
        const a1 = ((step + 1) / samples) * Math.PI * 2
        push(warp(radius, a0), warp(radius, a1), color, color)
      }
    })

    const spokes = 24
    for (let spoke = 0; spoke < spokes; spoke += 1) {
      const angle = (spoke / spokes) * Math.PI * 2 + 0.07
      const color = spoke % 5 === 0 ? goldColor : spokeColor
      const steps = 36
      let previous = warp(1.26, angle)
      for (let step = 1; step <= steps; step += 1) {
        const radius = 1.26 + (step / steps) * (7.0 - 1.26)
        const point = warp(radius, angle)
        push(previous, point, color, color)
        previous = point
      }
    }

    const buffer = new THREE.BufferGeometry()
    buffer.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    buffer.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    return buffer
  }, [])

  const material = useMemo(
    () =>
      new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false
      }),
    []
  )

  useEffect(
    () => () => {
      geometry.dispose()
      material.dispose()
    },
    [geometry, material]
  )

  useFrame((_, delta) => {
    if (groupRef.current) groupRef.current.rotation.y += delta * 0.01
  })

  return (
    <group ref={groupRef} position={[0, -0.2, 0]}>
      <lineSegments
        geometry={geometry}
        material={material}
        raycast={NO_RAYCAST}
        renderOrder={-19}
        frustumCulled={false}
      />
    </group>
  )
}

export function FourDRibbons(): React.JSX.Element {
  return (
    <>
      <GravityFlowField />
      <SpacetimeLattice />
      <FourDKnot />
      {RIBBON_SPECS.map((spec, index) => (
        <RibbonMesh key={`four-d-ribbon-${index}`} spec={spec} index={index} />
      ))}
    </>
  )
}
