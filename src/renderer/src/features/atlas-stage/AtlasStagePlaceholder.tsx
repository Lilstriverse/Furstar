import { useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { MOUSE, type Mesh } from 'three'
import { ATLAS_STAGE_MOUNT_ID, type AtlasStageProps } from './atlas-stage-contract'

function RotatingCube({ highlighted }: { highlighted: boolean }): React.JSX.Element {
  const meshRef = useRef<Mesh>(null)

  useFrame((_, delta) => {
    if (!meshRef.current) return
    meshRef.current.rotation.x += delta * 0.4
    meshRef.current.rotation.y += delta * 0.6
  })

  return (
    <mesh ref={meshRef}>
      <boxGeometry args={[1.5, 1.5, 1.5]} />
      <meshStandardMaterial
        color={highlighted ? '#f0b86e' : '#8fa6c8'}
        roughness={0.35}
        metalness={0.3}
      />
    </mesh>
  )
}

/**
 * Wave 1 临时星图占位：保留原有的旋转方块，不在这里实现完整 3D 场景。
 * A3：用真实星图替换本组件，挂载点 id 与事件接口见 atlas-stage-contract.ts。
 */
export function AtlasStagePlaceholder({
  sceneCode,
  realmMode,
  viewMode,
  selectedCharacterId
}: AtlasStageProps): React.JSX.Element {
  return (
    <div
      className="atlas-stage"
      id={ATLAS_STAGE_MOUNT_ID}
      data-atlas-mount="placeholder"
      data-scene={sceneCode}
      data-realm={realmMode}
      data-view-mode={viewMode}
    >
      <Canvas
        className="atlas-stage__canvas"
        camera={{ position: [3, 3, 3], fov: 50 }}
        dpr={[1, 1.5]}
      >
        <color attach="background" args={['#05070D']} />
        <ambientLight intensity={0.6} />
        <directionalLight position={[5, 8, 5]} intensity={2.5} />
        <RotatingCube highlighted={selectedCharacterId !== null} />
        <OrbitControls
          enableDamping
          enablePan={false}
          minDistance={2.2}
          maxDistance={9}
          mouseButtons={{ LEFT: MOUSE.ROTATE, MIDDLE: MOUSE.DOLLY, RIGHT: MOUSE.PAN }}
        />
      </Canvas>

      <div className="atlas-stage__badge">
        <span>占位场景 · 旋转方块</span>
        <span className="atlas-stage__badge-sep" />
        <span>A3 星图接入点</span>
        <span className="atlas-stage__badge-sep" />
        <span>{viewMode === '3d' ? '3D' : '2D'} 视角</span>
        <span className="atlas-stage__badge-sep" />
        <span>{realmMode === 'real' ? '现实' : realmMode === 'dark' ? '暗宇宙' : '四维宇宙'}</span>
      </div>
    </div>
  )
}
