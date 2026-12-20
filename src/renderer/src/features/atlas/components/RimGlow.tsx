import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

interface RimGlowProps {
  radius: number
  color: string
  opacity?: number
  power?: number
  intensity?: number
  pulse?: boolean
  segments?: number
}

const VERTEX_SHADER = `
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vViewDir = normalize(-viewPosition.xyz);
    gl_Position = projectionMatrix * viewPosition;
  }
`

const FRAGMENT_SHADER = `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uPower;
  uniform float uIntensity;
  uniform float uTime;
  uniform float uPulse;

  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    float facing = clamp(dot(normalize(vNormal), normalize(vViewDir)), 0.0, 1.0);
    float rim = pow(1.0 - facing, uPower);
    float pulse = 1.0 + uPulse * 0.12 * sin(uTime * 1.8);
    vec3 color = uColor * uIntensity * pulse;
    gl_FragColor = vec4(color, rim * uOpacity * pulse);
  }
`

/**
 * 菲涅尔边缘光壳：用于太阳日冕和地球大气边缘光。
 * 材质由 R3F 托管释放；没有额外灯光或后处理依赖。
 */
export function RimGlow({
  radius,
  color,
  opacity = 0.6,
  power = 2.4,
  intensity = 1.4,
  pulse = false,
  segments = 48
}: RimGlowProps): React.JSX.Element {
  const meshRef = useRef<THREE.Mesh>(null)
  const uniforms = useMemo(
    () => ({
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: opacity },
      uPower: { value: power },
      uIntensity: { value: intensity },
      uTime: { value: 0 },
      uPulse: { value: pulse ? 1 : 0 }
    }),
    [color, intensity, opacity, power, pulse]
  )

  useFrame(({ clock }) => {
    if (!pulse) return
    const mesh = meshRef.current
    if (!mesh) return
    const material = mesh.material as THREE.ShaderMaterial
    material.uniforms.uTime.value = clock.elapsedTime
  })

  return (
    <mesh ref={meshRef} renderOrder={2} frustumCulled={false}>
      <sphereGeometry args={[radius, segments, Math.max(8, Math.round(segments / 2))]} />
      <shaderMaterial
        vertexShader={VERTEX_SHADER}
        fragmentShader={FRAGMENT_SHADER}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        side={THREE.FrontSide}
      />
    </mesh>
  )
}
