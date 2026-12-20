import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import type { AtlasTheme } from '../config/atlas-theme'
import { createStarDotTexture } from '../lib/canvas-textures'
import { seededRandom } from '../lib/procedural-noise'
import { GargantuaBlackHole } from './GargantuaBlackHole'

const NO_RAYCAST = (): void => {}
const VERTEX_SHADER = `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    // 全屏三角形/四边形：直接写入裁剪空间，射线在片元中按真实相机重建。
    gl_Position = vec4( position.xy, 0.0, 1.0 );
  }
`

const FRAGMENT_SHADER = `
  precision highp float;

  varying vec2 vUv;

  uniform vec3 uCamPos;
  uniform vec3 uCamForward;
  uniform vec3 uCamRight;
  uniform vec3 uCamUp;
  uniform float uTanHalfFov;
  uniform float uAspect;
  uniform float uTime;
  uniform float uRadius;
  uniform float uIntensity;
  uniform vec3 uColorHot;
  uniform vec3 uColorMid;
  uniform vec3 uColorOuter;
  uniform vec3 uColorPhoton;

  const float DISK_INNER = 2.95;
  const float DISK_OUTER = 13.2;
  const float BOUND_RADIUS = 15.4;
  const int MAX_STEPS = 150;

  float hash31( vec3 p ) {
    p = fract( p * vec3( 0.1031, 0.1030, 0.0973 ) );
    p += dot( p, p.yxz + 33.33 );
    return fract( ( p.x + p.y ) * p.z );
  }

  float noise3( vec3 p ) {
    vec3 i = floor( p );
    vec3 f = fract( p );
    f = f * f * ( 3.0 - 2.0 * f );
    float n000 = hash31( i + vec3( 0.0, 0.0, 0.0 ) );
    float n100 = hash31( i + vec3( 1.0, 0.0, 0.0 ) );
    float n010 = hash31( i + vec3( 0.0, 1.0, 0.0 ) );
    float n110 = hash31( i + vec3( 1.0, 1.0, 0.0 ) );
    float n001 = hash31( i + vec3( 0.0, 0.0, 1.0 ) );
    float n101 = hash31( i + vec3( 1.0, 0.0, 1.0 ) );
    float n011 = hash31( i + vec3( 0.0, 1.0, 1.0 ) );
    float n111 = hash31( i + vec3( 1.0, 1.0, 1.0 ) );
    float nx00 = mix( n000, n100, f.x );
    float nx10 = mix( n010, n110, f.x );
    float nx01 = mix( n001, n101, f.x );
    float nx11 = mix( n011, n111, f.x );
    return mix( mix( nx00, nx10, f.y ), mix( nx01, nx11, f.y ), f.z );
  }

  float fbm( vec3 p ) {
    float value = 0.0;
    float amp = 0.5;
    for ( int i = 0; i < 3; i++ ) {
      value += amp * noise3( p );
      p = p * 2.03 + vec3( 11.7, 5.3, 7.1 );
      amp *= 0.5;
    }
    return value;
  }

  void sampleDisk( vec3 p, vec3 rayDir, out vec3 emission, out float coverage ) {
    float r = length( p.xz );
    float t = clamp( ( r - DISK_INNER ) / ( DISK_OUTER - DISK_INNER ), 0.0, 1.0 );
    float angle = atan( p.z, p.x );
    float swirl = uTime * 1.15 / pow( max( r, 1.0 ), 1.15 );
    float a = angle + swirl;

    // 周期坐标避免角度接缝；随半径变化的旋转形成吸积盘剪切流。
    vec3 q = vec3( cos( a ) * r * 0.78, sin( a ) * r * 0.78, r * 2.05 - uTime * 0.42 );
    float n = fbm( q );
    float nFine = fbm( q * 2.85 + vec3( 3.1, 1.7, -uTime * 0.28 ) );
    float nDetail = fbm( q * 6.2 + vec3( -1.9, 4.3, uTime * 0.21 ) );
    float wisps = 0.76 + 0.24 * sin( r * 9.5 + n * 9.5 - uTime * 1.5 + nFine * 5.0 );
    float bands = 0.84 + 0.16 * sin( r * 13.0 + n * 11.0 - uTime * 1.8 );

    float radial = smoothstep( 0.0, 0.05, t ) * ( 1.0 - smoothstep( 0.56, 1.0, t ) );
    float density = radial * ( 0.28 + 0.86 * n ) * ( 0.64 + 0.4 * nFine ) * ( 0.74 + 0.26 * nDetail ) * ( 0.74 + 0.26 * wisps ) * ( 0.82 + 0.18 * bands );
    density += exp( -pow( ( r - DISK_INNER ) / 0.44, 2.0 ) ) * 0.3 * ( 0.4 + 0.6 * n );

    // 多普勒集束：朝向相机的一侧更亮。
    vec3 vel = normalize( vec3( -p.z, 0.0, p.x ) );
    float doppler = clamp( 0.78 + 0.52 * dot( vel, -rayDir ), 0.48, 1.52 );

    vec3 col = mix( uColorHot, uColorMid, smoothstep( 0.0, 0.34, t ) );
    col = mix( col, uColorOuter, smoothstep( 0.38, 0.92, t ) );
    col += uColorHot * pow( 1.0 - t, 4.0 ) * 0.55;

    float heat = mix( 1.18, 0.18, pow( t, 0.68 ) );
    emission = col * density * heat * doppler * uIntensity;
    coverage = clamp( density * 1.08, 0.0, 0.86 );
  }

  vec3 lensingAccel( vec3 p, float h2 ) {
    float r2 = dot( p, p );
    float r = sqrt( max( r2, 1.0e-4 ) );
    return -1.5 * h2 * p / ( r2 * r2 * r + 1.0e-6 );
  }

  float intersectSphere( vec3 ro, vec3 rd, float radius ) {
    float b = dot( ro, rd );
    float c = dot( ro, ro ) - radius * radius;
    float h = b * b - c;
    if ( h < 0.0 ) return -1.0;
    float s = sqrt( h );
    float t0 = -b - s;
    float t1 = -b + s;
    if ( t1 < 0.0 ) return -1.0;
    return max( t0, 0.0 );
  }

  void main() {
    vec2 ndc = vUv * 2.0 - 1.0;
    vec3 rayDir = normalize(
      uCamForward +
      uCamRight * ( ndc.x * uTanHalfFov * uAspect ) +
      uCamUp * ( ndc.y * uTanHalfFov )
    );

    // 世界坐标除以史瓦西半径，使事件视界为 r = 1。
    vec3 ro = uCamPos / uRadius;
    vec3 rd = rayDir;

    float entry = 0.0;
    if ( length( ro ) > BOUND_RADIUS ) {
      entry = intersectSphere( ro, rd, BOUND_RADIUS );
      if ( entry < 0.0 ) {
        gl_FragColor = vec4( 0.0 );
        return;
      }
    }

    vec3 p = ro + rd * entry;
    vec3 v = rd;
    vec3 hVec = cross( p, v );
    float h2 = dot( hVec, hVec );

    float minR = 1.0e5;
    vec3 accumColor = vec3( 0.0 );
    float accumAlpha = 0.0;
    bool absorbed = false;

    for ( int i = 0; i < MAX_STEPS; i++ ) {
      float r2 = dot( p, p );
      float r = sqrt( max( r2, 1.0e-4 ) );
      minR = min( minR, r );
      if ( r < 1.0 ) {
        absorbed = true;
        break;
      }
      if ( r > BOUND_RADIUS && dot( p, v ) > 0.0 ) break;
      if ( accumAlpha > 0.992 ) break;

      float dt = clamp( 0.062 * r, 0.024, 0.44 );
      vec3 prev = p;
      vec3 accel1 = lensingAccel( p, h2 );
      vec3 nextP = p + v * dt + 0.5 * accel1 * dt * dt;
      vec3 accel2 = lensingAccel( nextP, h2 );
      v += 0.5 * ( accel1 + accel2 ) * dt;
      p = nextP;

      bool crossedPlane =
        ( prev.y <= 0.0 && p.y > 0.0 ) || ( prev.y >= 0.0 && p.y < 0.0 );
      if ( crossedPlane ) {
        float tCross = prev.y / ( prev.y - p.y );
        vec3 hit = mix( prev, p, tCross );
        float diskR = length( hit.xz );
        if ( diskR > DISK_INNER && diskR < DISK_OUTER ) {
          vec3 emission;
          float coverage;
          sampleDisk( hit, normalize( v ), emission, coverage );
          float remaining = 1.0 - accumAlpha;
          accumColor += emission * remaining;
          accumAlpha += coverage * remaining;
        }
      }
    }

    // 光子环：接近临界碰撞参数的光线在光子球附近绕行，形成细亮环。
    if ( minR > 0.98 && minR < 4.2 ) {
      float ring = exp( -pow( ( minR - 1.52 ) / 0.052, 2.0 ) );
      float halo = exp( -pow( ( minR - 1.54 ) / 0.22, 2.0 ) );
      accumColor +=
        ( uColorPhoton * ring * 0.72 + uColorPhoton * halo * 0.035 * uIntensity ) *
        ( 1.0 - accumAlpha * 0.35 );
      accumAlpha = max( accumAlpha, clamp( ring * 0.55, 0.0, 1.0 ) );
    }

    if ( absorbed ) accumAlpha = 1.0;
    gl_FragColor = vec4( max( accumColor, vec3( 0.0 ) ), clamp( accumAlpha, 0.0, 1.0 ) );
  }
`

interface AccretionDustProps {
  theme: AtlasTheme
  radius: number
  count: number
}

function AccretionDust3D({ theme, radius, count }: AccretionDustProps): React.JSX.Element {
  const groupRef = useRef<THREE.Group>(null)
  const dotTexture = useMemo(() => createStarDotTexture(), [])
  useEffect(() => () => dotTexture.dispose(), [dotTexture])

  const geometry = useMemo(() => {
    const total = Math.max(48, Math.round(count))
    const random = seededRandom(theme.key === 'dark' ? 613 : 557)
    const positions = new Float32Array(total * 3)
    const colors = new Float32Array(total * 3)
    const hot = new THREE.Color(
      theme.key === 'dark' ? '#eaf4ff' : theme.key === 'four_d' ? '#f4fbff' : '#fff6e4'
    )
    const mid = new THREE.Color(
      theme.key === 'dark'
        ? '#6f9cff'
        : theme.key === 'four_d'
          ? '#7fd8e8'
          : theme.blackHole.diskColor
    )
    const secondary = new THREE.Color(
      theme.key === 'dark'
        ? '#243a9c'
        : theme.key === 'four_d'
          ? '#3a4f9c'
          : theme.blackHole.diskSecondary
    )
    for (let index = 0; index < total; index += 1) {
      const angle = random() * Math.PI * 2
      const radial = radius * (2.9 + Math.pow(random(), 0.72) * 10.7)
      positions[index * 3] = Math.cos(angle) * radial
      positions[index * 3 + 1] = (random() - 0.5) * radius * 0.26
      positions[index * 3 + 2] = Math.sin(angle) * radial
      const tone = random()
      const base = tone > 0.68 ? hot : tone > 0.3 ? mid : secondary
      const brightness = 0.5 + random() * 0.5
      colors[index * 3] = base.r * brightness
      colors[index * 3 + 1] = base.g * brightness
      colors[index * 3 + 2] = base.b * brightness
    }
    const buffer = new THREE.BufferGeometry()
    buffer.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    buffer.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    return buffer
  }, [count, radius, theme.blackHole.diskColor, theme.blackHole.diskSecondary, theme.key])

  const material = useMemo(
    () =>
      new THREE.PointsMaterial({
        size: Math.max(0.012, radius * 0.04),
        map: dotTexture,
        sizeAttenuation: true,
        vertexColors: true,
        transparent: true,
        opacity: 0.74,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false
      }),
    [dotTexture, radius]
  )

  useEffect(() => () => geometry.dispose(), [geometry])
  useEffect(() => () => material.dispose(), [material])

  useFrame((_, delta) => {
    if (groupRef.current) groupRef.current.rotation.y += delta * 0.055
  })

  return (
    <group ref={groupRef}>
      <points
        geometry={geometry}
        material={material}
        raycast={NO_RAYCAST}
        renderOrder={-1}
        frustumCulled={false}
      />
    </group>
  )
}

function SurroundingStars3D({
  theme,
  radius,
  count
}: {
  theme: AtlasTheme
  radius: number
  count: number
}): React.JSX.Element {
  const dotTexture = useMemo(() => createStarDotTexture(), [])
  useEffect(() => () => dotTexture.dispose(), [dotTexture])

  const geometries = useMemo(() => {
    const total = Math.max(1, Math.round(count))
    const random = seededRandom(theme.key === 'dark' ? 977 : 919)
    const brightPositions: number[] = []
    const brightColors: number[] = []
    const faintPositions: number[] = []
    const faintColors: number[] = []
    const palette =
      theme.key === 'dark'
        ? [
            new THREE.Color('#e9dcff'),
            new THREE.Color('#b9c6ff'),
            new THREE.Color('#f0d3e7'),
            new THREE.Color('#d7e2ff')
          ]
        : theme.key === 'four_d'
          ? [new THREE.Color('#eef6ff'), new THREE.Color('#bfe4f2'), new THREE.Color('#fff0da')]
          : [
              new THREE.Color('#ffffff'),
              new THREE.Color('#dbe9ff'),
              new THREE.Color('#c9d8ff'),
              new THREE.Color('#fff0da'),
              new THREE.Color('#ffe0c2')
            ]

    for (let index = 0; index < total; index += 1) {
      const angle = random() * Math.PI * 2
      const radial = radius * (2.35 + Math.pow(random(), 0.62) * 14.2)
      const x = Math.cos(angle) * radial
      const z = Math.sin(angle) * radial * 0.84
      const y =
        (random() - 0.5) * radius * (3.1 + radial * 0.34) + Math.sin(angle * 2) * radius * 0.42
      const base = palette[Math.floor(random() * palette.length)] ?? palette[0]!
      const isBright = random() < 0.24
      const brightness =
        (isBright ? 0.62 + random() * 0.4 : 0.16 + Math.pow(random(), 1.8) * 0.46) *
        (theme.key === 'dark' ? 0.92 : 1)
      const positions = isBright ? brightPositions : faintPositions
      const colors = isBright ? brightColors : faintColors
      positions.push(x, y, z)
      colors.push(base.r * brightness, base.g * brightness, base.b * brightness)
    }

    const build = (positions: number[], colors: number[]): THREE.BufferGeometry => {
      const buffer = new THREE.BufferGeometry()
      buffer.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(positions), 3))
      buffer.setAttribute('color', new THREE.BufferAttribute(Float32Array.from(colors), 3))
      return buffer
    }
    return {
      bright: build(brightPositions, brightColors),
      faint: build(faintPositions, faintColors)
    }
  }, [count, radius, theme.key])

  const materials = useMemo(
    () => [
      new THREE.PointsMaterial({
        size: 0.95,
        map: dotTexture,
        sizeAttenuation: false,
        vertexColors: true,
        transparent: true,
        opacity: 0.7,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false
      }),
      new THREE.PointsMaterial({
        size: 1.65,
        map: dotTexture,
        sizeAttenuation: false,
        vertexColors: true,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false
      })
    ],
    [dotTexture]
  )

  useEffect(
    () => () => {
      geometries.bright.dispose()
      geometries.faint.dispose()
    },
    [geometries]
  )
  useEffect(
    () => () => {
      materials.forEach((material) => material.dispose())
    },
    [materials]
  )

  return (
    <group>
      <points
        geometry={geometries.faint}
        material={materials[0]}
        raycast={NO_RAYCAST}
        renderOrder={-3}
        frustumCulled={false}
      />
      <points
        geometry={geometries.bright}
        material={materials[1]}
        raycast={NO_RAYCAST}
        renderOrder={-3}
        frustumCulled={false}
      />
    </group>
  )
}

export interface GargantuaRaymarchProps {
  theme: AtlasTheme
  /** 史瓦西半径（世界单位），决定黑洞与吸积盘的视觉尺度 */
  radius: number
  intensity?: number
  dustCount?: number
  /** 黑洞周围局部 3D 微星群数量（0 表示不添加）；用于总宇宙中心黑洞周边加密星点 */
  surroundingStarCount?: number
}

/**
 * 电影级 3D 黑洞：
 * - 全屏片元 shader 按真实相机位置/朝向重建射线，并积分史瓦西测地线（伪牛顿引力加速度），
 *   在三维吸积盘平面多次求交，自然产生黑洞阴影、上下引力透镜弧与光子环；
 * - 输出预乘 alpha，通过自定义混合与 3D 星空合成：中心阴影遮挡背景星点，吸积盘发光叠加；
 * - 真实 3D 吸积尘埃粒子随相机旋转产生视差；
 * - 无需外部贴图，失败时可回退旧的程序化 Gargantua 几何体。
 */
function GargantuaRaymarchCore({
  theme,
  radius,
  intensity,
  dustCount = 300,
  surroundingStarCount = 0
}: GargantuaRaymarchProps): React.JSX.Element {
  const materialRef = useRef<THREE.ShaderMaterial>(null)

  const colors = useMemo(() => {
    const isDark = theme.key === 'dark'
    const isFourD = theme.key === 'four_d'
    if (isDark) {
      return {
        hot: new THREE.Color('#eaf4ff'),
        mid: new THREE.Color('#6f9cff'),
        outer: new THREE.Color('#243a9c'),
        photon: new THREE.Color('#cfe0ff')
      }
    }
    if (isFourD) {
      return {
        hot: new THREE.Color('#f4fbff'),
        mid: new THREE.Color('#7fd8e8'),
        outer: new THREE.Color('#3a4f9c'),
        photon: new THREE.Color('#e8f4ff')
      }
    }
    return {
      hot: new THREE.Color('#fff6e4'),
      mid: new THREE.Color('#ffb255'),
      outer: new THREE.Color('#b4491a'),
      photon: new THREE.Color('#ffe0b8')
    }
  }, [theme.key])

  const uniforms = useMemo(
    () => ({
      uCamPos: { value: new THREE.Vector3() },
      uCamForward: { value: new THREE.Vector3(0, 0, -1) },
      uCamRight: { value: new THREE.Vector3(1, 0, 0) },
      uCamUp: { value: new THREE.Vector3(0, 1, 0) },
      uTanHalfFov: { value: 0.38 },
      uAspect: { value: 16 / 9 },
      uTime: { value: 0 },
      uRadius: { value: radius },
      uIntensity: { value: intensity ?? 1 },
      uColorHot: { value: colors.hot },
      uColorMid: { value: colors.mid },
      uColorOuter: { value: colors.outer },
      uColorPhoton: { value: colors.photon }
    }),
    [colors, intensity, radius]
  )

  const forward = useRef(new THREE.Vector3())
  const right = useRef(new THREE.Vector3())
  const up = useRef(new THREE.Vector3())

  useFrame((state) => {
    const activeUniforms = materialRef.current?.uniforms
    if (!activeUniforms) return
    const camera = state.camera
    camera.getWorldPosition(activeUniforms.uCamPos.value)
    camera.getWorldDirection(forward.current)
    activeUniforms.uCamForward.value.copy(forward.current)
    right.current.crossVectors(forward.current, camera.up).normalize()
    up.current.crossVectors(right.current, forward.current).normalize()
    activeUniforms.uCamRight.value.copy(right.current)
    activeUniforms.uCamUp.value.copy(up.current)
    const perspective = camera as THREE.PerspectiveCamera
    if ('fov' in perspective && Number.isFinite(perspective.fov)) {
      activeUniforms.uTanHalfFov.value = Math.tan(THREE.MathUtils.degToRad(perspective.fov * 0.5))
    }
    activeUniforms.uAspect.value = state.size.width / Math.max(state.size.height, 1)
    activeUniforms.uTime.value = state.clock.elapsedTime
  })

  useEffect(
    () => () => {
      const material = materialRef.current
      if (material) material.dispose()
    },
    []
  )

  return (
    <group>
      <mesh raycast={NO_RAYCAST} renderOrder={-2} frustumCulled={false}>
        <planeGeometry args={[2, 2]} />
        <shaderMaterial
          ref={materialRef}
          vertexShader={VERTEX_SHADER}
          fragmentShader={FRAGMENT_SHADER}
          uniforms={uniforms}
          transparent
          depthWrite={false}
          depthTest={false}
          toneMapped={false}
          blending={THREE.CustomBlending}
          blendEquation={THREE.AddEquation}
          blendSrc={THREE.OneFactor}
          blendDst={THREE.OneMinusSrcAlphaFactor}
          blendSrcAlpha={THREE.OneFactor}
          blendDstAlpha={THREE.OneMinusSrcAlphaFactor}
        />
      </mesh>
      <AccretionDust3D theme={theme} radius={radius} count={dustCount} />
      {surroundingStarCount > 0 && (
        <SurroundingStars3D theme={theme} radius={radius} count={surroundingStarCount} />
      )}
    </group>
  )
}

/** WebGL2 不可用时回退到旧的程序化 3D Gargantua 几何体，不依赖任何外部图片。 */
export function GargantuaRaymarch(props: GargantuaRaymarchProps): React.JSX.Element {
  const gl = useThree((state) => state.gl)
  if (!gl.capabilities.isWebGL2) {
    return (
      <GargantuaBlackHole
        theme={props.theme}
        coreRadius={props.radius * 3.4}
        intensity={props.intensity}
        particleCount={props.dustCount ?? 300}
        glowOpacityScale={0.8}
      />
    )
  }
  return <GargantuaRaymarchCore {...props} />
}
