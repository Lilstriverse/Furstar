import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { AtlasTheme } from '../config/atlas-theme'
import { createGlowTexture } from '../lib/canvas-textures'
import { seededRandom } from '../lib/procedural-noise'

const VERTEX_SHADER = `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
  }
`

const FRAGMENT_SHADER = `
  uniform float uTime;
  uniform float uIntensity;
  uniform float uTilt;
  uniform float uAspect;
  uniform vec3 uWarm;
  uniform vec3 uCool;
  uniform vec3 uHot;

  varying vec2 vUv;

  float hash21( vec2 p ) {
    p = fract( p * vec2( 123.34, 345.45 ) );
    p += dot( p, p + 34.345 );
    return fract( p.x * p.y );
  }

  float noise21( vec2 p ) {
    vec2 i = floor( p );
    vec2 f = fract( p );
    f = f * f * ( 3.0 - 2.0 * f );
    float a = hash21( i );
    float b = hash21( i + vec2( 1.0, 0.0 ) );
    float c = hash21( i + vec2( 0.0, 1.0 ) );
    float d = hash21( i + vec2( 1.0, 1.0 ) );
    return mix( mix( a, b, f.x ), mix( c, d, f.x ), f.y );
  }

  void main() {
    vec2 p = ( vUv - 0.5 ) * vec2( uAspect, 1.0 );
    // q: 1.0 单位 = 事件视界半径（平面高度按 6.4 倍视界半径绘制）。
    vec2 q = p * 6.4;
    float ca = cos( uTilt );
    float sa = sin( uTilt );
    vec2 d = vec2( ca * q.x - sa * q.y, sa * q.x + ca * q.y );
    float r = length( q );
    float ang = atan( q.y, q.x );

    // 光子环与上下被引力弯曲的光环。
    float photon = exp( -pow( ( r - 1.07 ) / 0.034, 2.0 ) );
    float halo = exp( -pow( ( r - 1.34 ) / 0.135, 2.0 ) );
    float polar = pow( abs( sin( ang ) ), 1.35 );
    halo *= 0.32 + 0.68 * polar;
    float haloSwirl = 0.7 + 0.3 * sin( ang * 21.0 + r * 9.0 - uTime * 1.1 );

    // 吸积盘：透视压扁的椭圆环带 + 细密旋流纹理。
    float compress = 5.2;
    vec2 e = vec2( d.x, d.y * compress );
    float rd = length( e );
    float ea = atan( e.y, e.x );
    float t = clamp( ( rd - 1.12 ) / ( 4.6 - 1.12 ), 0.0, 1.0 );
    float disk = smoothstep( 0.0, 0.09, t ) * ( 1.0 - smoothstep( 0.72, 1.0, t ) );
    float n1 = noise21( vec2( ea * 3.0 + uTime * 0.05, rd * 1.6 ) );
    float streak = 0.62 + 0.38 * sin( ea * 26.0 + rd * 3.2 - uTime * 1.3 + n1 * 4.0 );
    float streakFine = 0.78 + 0.22 * sin( ea * 61.0 - rd * 6.0 - uTime * 2.1 );
    disk *= streak * streakFine;

    // 盘面前侧横穿黑洞阴影的薄亮带（卡冈图雅标志性轮廓）。
    float frontWidth = 0.06 + 0.022 * abs( d.x );
    float frontY = d.y - 0.045 - 0.018 * cos( d.x * 0.9 + 0.4 );
    float front = exp( -pow( frontY / frontWidth, 2.0 ) );
    front *= 1.0 - smoothstep( 2.8, 4.9, abs( d.x ) );
    front *= 0.8 + 0.2 * smoothstep( 0.0, 1.2, abs( d.x ) );
    float frontFine = 0.7 + 0.3 * sin( d.x * 13.0 - uTime * 1.8 + n1 * 3.2 );
    front *= 0.74 + 0.26 * sin( d.x * 5.0 - uTime * 1.4 + n1 * 2.0 ) * frontFine;

    float glow = exp( -r * 1.05 ) * 0.55;

    vec3 diskCol = mix( uHot, uWarm, smoothstep( 0.0, 0.42, t ) );
    diskCol = mix( diskCol, uCool, smoothstep( 0.5, 1.0, t ) * 0.7 );
    vec3 haloCol = mix( uWarm, uCool, 0.22 + 0.18 * polar );
    vec3 photonCol = mix( uHot, uWarm, 0.35 );

    vec3 col = vec3( 0.0 );
    col += diskCol * disk * 1.3;
    col += mix( uWarm, uHot, 0.34 ) * front * 1.75;
    col += haloCol * halo * haloSwirl * 0.76;
    col += photonCol * photon * 0.86;
    col += uWarm * glow * 0.26;

    float edgeX = smoothstep( 0.0, 0.06, vUv.x ) * ( 1.0 - smoothstep( 0.94, 1.0, vUv.x ) );
    float edgeY = smoothstep( 0.0, 0.08, vUv.y ) * ( 1.0 - smoothstep( 0.92, 1.0, vUv.y ) );
    col *= edgeX * edgeY;

    gl_FragColor = vec4( col * uIntensity, 1.0 );
  }
`

const NO_RAYCAST = (): void => {}
const PLANE_ASPECT = 16 / 9

export interface GargantuaBlackHoleProps {
  theme: AtlasTheme
  coreRadius: number
  intensity?: number
  particleCount?: number
  glowOpacityScale?: number
}

function AccretionParticles({
  theme,
  coreRadius,
  count
}: {
  theme: AtlasTheme
  coreRadius: number
  count: number
}): React.JSX.Element {
  const pointsRef = useRef<THREE.Points>(null)

  const geometry = useMemo(() => {
    const total = Math.max(24, count)
    const random = seededRandom(theme.key === 'dark' ? 137 : 97)
    const positions = new Float32Array(total * 3)
    const colors = new Float32Array(total * 3)
    const warm = new THREE.Color(theme.blackHole.diskColor)
    const cool = new THREE.Color(theme.blackHole.diskSecondary)
    const hot = new THREE.Color(theme.key === 'dark' ? '#f4e2ff' : '#fff4dc')

    for (let index = 0; index < total; index += 1) {
      const angle = random() * Math.PI * 2
      const radius = coreRadius * (1.55 + random() * 2.1)
      const thickness = coreRadius * (0.02 + random() * 0.09) * (radius / (coreRadius * 2.4))
      positions[index * 3] = Math.cos(angle) * radius
      positions[index * 3 + 1] = (random() - 0.5) * thickness
      positions[index * 3 + 2] = Math.sin(angle) * radius

      const tone = random()
      const base = tone > 0.74 ? hot : tone > 0.34 ? warm : cool
      const brightness = 0.62 + random() * 0.38
      colors[index * 3] = base.r * brightness
      colors[index * 3 + 1] = base.g * brightness
      colors[index * 3 + 2] = base.b * brightness
    }

    const buffer = new THREE.BufferGeometry()
    buffer.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    buffer.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    return buffer
  }, [coreRadius, count, theme.blackHole.diskColor, theme.blackHole.diskSecondary, theme.key])

  const material = useMemo(
    () =>
      new THREE.PointsMaterial({
        size: coreRadius * 0.055,
        sizeAttenuation: true,
        vertexColors: true,
        transparent: true,
        opacity: 0.86,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      }),
    [coreRadius]
  )

  useEffect(() => () => geometry.dispose(), [geometry])
  useEffect(() => () => material.dispose(), [material])

  useFrame((_, delta) => {
    if (pointsRef.current) pointsRef.current.rotation.y += delta * 0.09
  })

  return (
    <group rotation={[0.14, 0, -0.08]}>
      <points
        ref={pointsRef}
        geometry={geometry}
        material={material}
        raycast={NO_RAYCAST}
        frustumCulled={false}
      />
    </group>
  )
}

/**
 * 卡冈图雅风格黑洞：纯黑事件视界 + 片元 shader 吸积盘/引力透镜光环 + 3D 旋转吸积粒子。
 * - 所有网格都禁用 raycast，点击热区由场景额外提供，确保角色标记与黑洞分离；
 * - 同时保留 3D 发光环与光晕精灵，作为程序化降级路径；
 * - 通过 `theme.blackHole` 适配现实层/暗宇宙配色。
 */
export function GargantuaBlackHole({
  theme,
  coreRadius,
  intensity,
  particleCount = 240,
  glowOpacityScale = 1
}: GargantuaBlackHoleProps): React.JSX.Element {
  const planeRef = useRef<THREE.Mesh>(null)
  const shaderRef = useRef<THREE.ShaderMaterial>(null)
  const glowRef = useRef<THREE.Sprite>(null)

  const glowTexture = useMemo(
    () => createGlowTexture(theme.blackHole.glowColor),
    [theme.blackHole.glowColor]
  )
  useEffect(() => () => glowTexture.dispose(), [glowTexture])

  const baseIntensity = intensity ?? (theme.key === 'dark' ? 1.02 : 1.16)
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uIntensity: { value: baseIntensity },
      uTilt: { value: -0.1 },
      uAspect: { value: PLANE_ASPECT },
      uWarm: { value: new THREE.Color(theme.blackHole.diskColor) },
      uCool: { value: new THREE.Color(theme.blackHole.diskSecondary) },
      uHot: { value: new THREE.Color(theme.key === 'dark' ? '#f1dcff' : '#fff3d8') }
    }),
    [baseIntensity, theme.blackHole.diskColor, theme.blackHole.diskSecondary, theme.key]
  )

  const planeHeight = coreRadius * 6.4
  const planeWidth = planeHeight * PLANE_ASPECT

  useFrame((state) => {
    if (planeRef.current) planeRef.current.quaternion.copy(state.camera.quaternion)
    if (shaderRef.current) shaderRef.current.uniforms.uTime.value = state.clock.elapsedTime
    const sprite = glowRef.current
    if (sprite) {
      const material = sprite.material as THREE.SpriteMaterial
      material.opacity =
        theme.blackHole.glowOpacity *
        glowOpacityScale *
        (0.86 + 0.14 * Math.sin(state.clock.elapsedTime * 0.9))
    }
  })

  return (
    <group>
      <mesh raycast={NO_RAYCAST}>
        <sphereGeometry args={[coreRadius, 48, 32]} />
        <meshBasicMaterial color={theme.blackHole.coreColor} />
      </mesh>

      {/* 程序化降级环：即使 shader 不可用也保留发光吸积环轮廓。 */}
      <mesh raycast={NO_RAYCAST} rotation={[-Math.PI / 2.12, 0, 0.28]}>
        <torusGeometry args={[coreRadius * 1.74, coreRadius * 0.15, 18, 120]} />
        <meshBasicMaterial
          color={theme.blackHole.diskColor}
          transparent
          opacity={0.14}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </mesh>
      <mesh raycast={NO_RAYCAST} rotation={[-Math.PI / 2.3, 0, -0.22]}>
        <torusGeometry args={[coreRadius * 2.23, coreRadius * 0.085, 14, 96]} />
        <meshBasicMaterial
          color={theme.blackHole.diskSecondary}
          transparent
          opacity={0.09}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </mesh>

      <mesh ref={planeRef} raycast={NO_RAYCAST} renderOrder={-2} frustumCulled={false}>
        <planeGeometry args={[planeWidth, planeHeight]} />
        <shaderMaterial
          ref={shaderRef}
          vertexShader={VERTEX_SHADER}
          fragmentShader={FRAGMENT_SHADER}
          uniforms={uniforms}
          transparent
          depthWrite={false}
          depthTest={false}
          blending={THREE.AdditiveBlending}
          side={THREE.DoubleSide}
          toneMapped={false}
        />
      </mesh>

      <AccretionParticles theme={theme} coreRadius={coreRadius} count={particleCount} />

      <sprite ref={glowRef} raycast={NO_RAYCAST} scale={[coreRadius * 7.2, coreRadius * 7.2, 1]}>
        <spriteMaterial
          map={glowTexture}
          color={theme.blackHole.glowColor}
          transparent
          opacity={theme.blackHole.glowOpacity * glowOpacityScale}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </sprite>
    </group>
  )
}
