import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { FOUR_D_ART } from '../config/universe-layout'
import { createStarDotTexture } from '../lib/canvas-textures'

const NO_RAYCAST = (): void => {}
const UP = new THREE.Vector3(0, 1, 0)
const scratchStart = new THREE.Vector3()
const scratchEnd = new THREE.Vector3()
const scratchMid = new THREE.Vector3()
const scratchDir = new THREE.Vector3()
const scratchQuat = new THREE.Quaternion()
const scratchScale = new THREE.Vector3()
const scratchMatrix = new THREE.Matrix4()

const VERTICES_4D: readonly [number, number, number, number][] = Array.from(
  { length: 16 },
  (_, index) => [index & 1 ? 1 : -1, index & 2 ? 1 : -1, index & 4 ? 1 : -1, index & 8 ? 1 : -1]
)

interface Edge {
  from: number
  to: number
  axis: number
}

const EDGES: Edge[] = []
for (let vertex = 0; vertex < 16; vertex += 1) {
  for (let axis = 0; axis < 4; axis += 1) {
    if ((vertex & (1 << axis)) === 0) {
      EDGES.push({ from: vertex, to: vertex | (1 << axis), axis })
    }
  }
}

const W_EDGES = EDGES.filter((edge) => edge.axis === 3)
const XYZ_EDGES = EDGES.filter((edge) => edge.axis !== 3)

/**
 * 四维超立方体（tesseract）投影：
 * 16 个顶点 / 32 条棱在 4D 空间持续旋转（XW、YZ、ZW、XY 平面）并做 4D→3D 透视投影；
 * W 方向棱为发光金色圆柱管，XYZ 棱为象牙银白细管，顶点为金/象牙光点，形成清晰可读的四维骨架。
 */
export function FourDTesseract(): React.JSX.Element {
  const groupRef = useRef<THREE.Group>(null)
  const wEdgesRef = useRef<THREE.InstancedMesh>(null)
  const xyzEdgesRef = useRef<THREE.InstancedMesh>(null)
  const pointsRef = useRef<THREE.Points>(null)
  const dotTexture = useMemo(() => createStarDotTexture(), [])
  const projectedRef = useRef(new Float32Array(VERTICES_4D.length * 3))

  const resources = useMemo(() => {
    const cylinder = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true)
    const wMaterial = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#FFD596').multiplyScalar(1.38),
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false
    })
    const xyzMaterial = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#E9EFF7').multiplyScalar(0.86),
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false
    })
    const pointPositions = new Float32Array(VERTICES_4D.length * 3)
    const pointColors = new Float32Array(VERTICES_4D.length * 3)
    VERTICES_4D.forEach((vertex, vertexIndex) => {
      const bright = vertex[3] > 0 ? 1.3 : 0.94
      const color = new THREE.Color(vertex[3] > 0 ? '#FFDDA2' : '#F3ECDD').multiplyScalar(bright)
      const offset = vertexIndex * 3
      pointColors[offset] = color.r
      pointColors[offset + 1] = color.g
      pointColors[offset + 2] = color.b
    })
    const pointGeometry = new THREE.BufferGeometry()
    pointGeometry.setAttribute(
      'position',
      new THREE.BufferAttribute(pointPositions, 3).setUsage(THREE.DynamicDrawUsage)
    )
    pointGeometry.setAttribute('color', new THREE.BufferAttribute(pointColors, 3))
    return { cylinder, wMaterial, xyzMaterial, pointGeometry }
  }, [])

  const pointMaterial = useMemo(
    () =>
      new THREE.PointsMaterial({
        size: 0.09,
        map: dotTexture,
        vertexColors: true,
        sizeAttenuation: true,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false
      }),
    [dotTexture]
  )

  useEffect(() => {
    const wMesh = wEdgesRef.current
    const xyzMesh = xyzEdgesRef.current
    if (wMesh) wMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    if (xyzMesh) xyzMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    return () => {
      dotTexture.dispose()
      resources.cylinder.dispose()
      resources.wMaterial.dispose()
      resources.xyzMaterial.dispose()
      resources.pointGeometry.dispose()
      pointMaterial.dispose()
    }
  }, [dotTexture, pointMaterial, resources])

  useFrame((state) => {
    const time = state.clock.elapsedTime
    const axw = time * 0.24 + 0.3
    const ayz = time * 0.18
    const azw = time * 0.13 + 0.6
    const axy = time * 0.085
    const cXw = Math.cos(axw)
    const sXw = Math.sin(axw)
    const cYz = Math.cos(ayz)
    const sYz = Math.sin(ayz)
    const cZw = Math.cos(azw)
    const sZw = Math.sin(azw)
    const cXy = Math.cos(axy)
    const sXy = Math.sin(axy)
    const scale = FOUR_D_ART.tesseractRadius * 2.12
    const projected = projectedRef.current

    for (let index = 0; index < VERTICES_4D.length; index += 1) {
      const vertex = VERTICES_4D[index]
      if (!vertex) continue
      const x = vertex[0]
      const y = vertex[1]
      const z = vertex[2]
      const w = vertex[3]

      const x1 = x * cXw - w * sXw
      const w1 = x * sXw + w * cXw
      const y1 = y * cYz - z * sYz
      const z1 = y * sYz + z * cYz
      const z2 = z1 * cZw - w1 * sZw
      const w2 = z1 * sZw + w1 * cZw
      const x2 = x1 * cXy - y1 * sXy
      const y2 = x1 * sXy + y1 * cXy

      const perspective = 1 / Math.max(0.9, 3.15 - w2 * 0.58)
      const factor = perspective * scale
      projected[index * 3] = x2 * factor
      projected[index * 3 + 1] = y2 * factor
      projected[index * 3 + 2] = z2 * factor
    }

    const writeInstances = (
      mesh: THREE.InstancedMesh | null,
      edgeList: readonly Edge[],
      thickness: number
    ): void => {
      if (!mesh) return
      edgeList.forEach((edge, edgeIndex) => {
        const a = edge.from * 3
        const b = edge.to * 3
        scratchStart.set(projected[a] ?? 0, projected[a + 1] ?? 0, projected[a + 2] ?? 0)
        scratchEnd.set(projected[b] ?? 0, projected[b + 1] ?? 0, projected[b + 2] ?? 0)
        scratchMid.addVectors(scratchStart, scratchEnd).multiplyScalar(0.5)
        scratchDir.subVectors(scratchEnd, scratchStart)
        const length = Math.max(0.001, scratchDir.length())
        scratchDir.multiplyScalar(1 / length)
        scratchQuat.setFromUnitVectors(UP, scratchDir)
        scratchScale.set(thickness, length, thickness)
        scratchMatrix.compose(scratchMid, scratchQuat, scratchScale)
        mesh.setMatrixAt(edgeIndex, scratchMatrix)
      })
      mesh.instanceMatrix.needsUpdate = true
    }

    writeInstances(wEdgesRef.current, W_EDGES, 0.0115)
    writeInstances(xyzEdgesRef.current, XYZ_EDGES, 0.0062)

    const pointObject = pointsRef.current
    if (pointObject) {
      const attribute = pointObject.geometry.getAttribute('position') as THREE.BufferAttribute
      const array = attribute.array as Float32Array
      array.set(projected)
      attribute.needsUpdate = true
    }

    if (groupRef.current) {
      groupRef.current.rotation.y = time * 0.05 + 0.2
      groupRef.current.rotation.z = Math.sin(time * 0.16) * 0.06
      groupRef.current.rotation.x = -0.12 + Math.sin(time * 0.12) * 0.045
    }
  })

  return (
    <group ref={groupRef}>
      <instancedMesh
        ref={xyzEdgesRef}
        args={[resources.cylinder, resources.xyzMaterial, XYZ_EDGES.length]}
        raycast={NO_RAYCAST}
        renderOrder={-8}
        frustumCulled={false}
      />
      <instancedMesh
        ref={wEdgesRef}
        args={[resources.cylinder, resources.wMaterial, W_EDGES.length]}
        raycast={NO_RAYCAST}
        renderOrder={-7}
        frustumCulled={false}
      />
      <points
        ref={pointsRef}
        geometry={resources.pointGeometry}
        material={pointMaterial}
        raycast={NO_RAYCAST}
        renderOrder={-7}
        frustumCulled={false}
      />
    </group>
  )
}
