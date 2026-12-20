import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { FOUR_D_CAMERA } from '../config/universe-layout'
import { useFourDBackdropTexture } from '../lib/atlas-assets'

const NO_RAYCAST = (): void => {}
const BACKDROP_ASPECT = 16 / 9

const VEIL_VERTEX_SHADER = `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
  }
`

const VEIL_FRAGMENT_SHADER = `
  precision highp float;

  varying vec2 vUv;
  uniform float uTime;
  uniform float uAspect;

  float hash21( vec2 p ) {
    p = fract( p * vec2( 123.34, 456.21 ) );
    p += dot( p, p + 45.32 );
    return fract( p.x * p.y );
  }

  float noise2( vec2 p ) {
    vec2 i = floor( p );
    vec2 f = fract( p );
    f = f * f * ( 3.0 - 2.0 * f );
    float a = hash21( i );
    float b = hash21( i + vec2( 1.0, 0.0 ) );
    float c = hash21( i + vec2( 0.0, 1.0 ) );
    float d = hash21( i + vec2( 1.0, 1.0 ) );
    return mix( mix( a, b, f.x ), mix( c, d, f.x ), f.y );
  }

  float fbm2( vec2 p ) {
    float value = 0.0;
    float amp = 0.5;
    for ( int i = 0; i < 3; i++ ) {
      value += amp * noise2( p );
      p = p * 2.03 + vec2( 11.3, 7.7 );
      amp *= 0.5;
    }
    return value;
  }

  void main() {
    vec2 p = vec2( vUv.x * uAspect, vUv.y );
    float time = uTime * 0.012;
    float wash = fbm2( p * 2.1 + vec2( time, -time * 0.7 ) );
    float bloom = smoothstep( 0.56, 0.94, wash );
    float light = smoothstep( 0.4, 0.96, fbm2( p * 1.4 + vec2( -time * 0.6, time * 0.5 ) + 4.2 ) );
    vec3 color = mix( vec3( 0.16, 0.3, 0.62 ), vec3( 0.94, 0.83, 0.64 ), bloom );
    color *= 0.055 + 0.035 * light;

    float dust = pow( max( 0.0, noise2( p * 120.0 + time * 6.0 ) - 0.87 ) / 0.13, 2.0 );
    color += vec3( 1.0, 0.9, 0.7 ) * dust * 0.16;

    float edge = smoothstep( 0.72, 0.2, distance( vUv, vec2( 0.5, 0.48 ) ) );
    color *= 0.55 + edge * 0.55;
    gl_FragColor = vec4( color, 1.0 );
  }
`

function coverScale(aspect: number, fovDegrees: number): [number, number] {
  const viewHeight = 2 * Math.tan(THREE.MathUtils.degToRad(fovDegrees * 0.5))
  const viewWidth = viewHeight * aspect
  if (aspect > BACKDROP_ASPECT) {
    const width = viewWidth * 1.004
    return [width, width / BACKDROP_ASPECT]
  }
  const height = viewHeight * 1.004
  return [height * BACKDROP_ASPECT, height]
}

/** 四维宇宙背景：4K 本地水彩星图纸张，相机跟随 16:9 cover；叠加缓慢流动的水彩光与金尘。 */
export function FourDBackdrop(): React.JSX.Element {
  const backdrop = useFourDBackdropTexture()
  const planeRef = useRef<THREE.Mesh>(null)
  const veilRef = useRef<THREE.Mesh>(null)
  const veilMaterialRef = useRef<THREE.ShaderMaterial>(null)
  const { camera, size } = useThree()
  const forward = useMemo(() => new THREE.Vector3(), [])
  const target = useMemo(() => new THREE.Vector3(), [])
  const aspect = size.width / Math.max(size.height, 1)

  const veilUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uAspect: { value: BACKDROP_ASPECT }
    }),
    []
  )

  useFrame((state) => {
    const perspective = camera as THREE.PerspectiveCamera
    const fov = Number.isFinite(perspective.fov) ? perspective.fov : FOUR_D_CAMERA.fov
    camera.getWorldDirection(forward)
    target.copy(camera.position).addScaledVector(forward, 1)
    const [width, height] = coverScale(aspect, fov)
    if (planeRef.current) {
      planeRef.current.position.copy(target)
      planeRef.current.quaternion.copy(camera.quaternion)
      planeRef.current.scale.set(width, height, 1)
    }
    if (veilRef.current) {
      veilRef.current.position.copy(camera.position).addScaledVector(forward, 1.002)
      veilRef.current.quaternion.copy(camera.quaternion)
      veilRef.current.scale.set(width, height, 1)
    }
    const veilMaterial = veilMaterialRef.current
    if (veilMaterial) {
      veilMaterial.uniforms.uTime.value = state.clock.elapsedTime
      veilMaterial.uniforms.uAspect.value = aspect
    }
  })

  return (
    <>
      <mesh ref={planeRef} renderOrder={-100} frustumCulled={false} raycast={NO_RAYCAST}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial
          map={backdrop.texture}
          color="#c8d3e3"
          depthTest={false}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <mesh
        ref={veilRef}
        renderOrder={-99}
        frustumCulled={false}
        raycast={NO_RAYCAST}
        scale={[1, 1, 1]}
      >
        <planeGeometry args={[1, 1]} />
        <shaderMaterial
          ref={veilMaterialRef}
          vertexShader={VEIL_VERTEX_SHADER}
          fragmentShader={VEIL_FRAGMENT_SHADER}
          uniforms={veilUniforms}
          transparent
          depthTest={false}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </mesh>
    </>
  )
}
