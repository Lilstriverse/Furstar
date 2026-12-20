import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { AtlasTheme } from '../config/atlas-theme'
import { useSkyTexture } from '../lib/atlas-assets'
import { createGlowTexture } from '../lib/canvas-textures'
import { Starfield } from './Starfield'

interface SpaceBackdropProps {
  theme: AtlasTheme
  /** 星点总数量（会乘以主题的 starScale） */
  starCount: number
  seed?: number
  opacity?: number
  skyRadius?: number
  /** 银河天球旋转，用于让银河带倾斜贯穿画面 */
  skyRotation?: [number, number, number]
  /** 银河天球不透明度；0 表示隐藏平面天球，只保留 3D 星点 */
  skyOpacity?: number
}

const DEFAULT_SKY_ROTATION: [number, number, number] = [0, 2.1, -0.7]

const NO_RAYCAST = (): void => {}

const DARK_VEIL_LAYERS = [
  {
    color: '#4A2490',
    position: [-72, 28, -92] as [number, number, number],
    scale: 142,
    opacity: 0.11
  },
  {
    color: '#7A2C86',
    position: [86, -34, -74] as [number, number, number],
    scale: 126,
    opacity: 0.09
  },
  {
    color: '#C9A15A',
    position: [8, 58, -108] as [number, number, number],
    scale: 104,
    opacity: 0.055
  },
  {
    color: '#2B5A8A',
    position: [-38, -58, -84] as [number, number, number],
    scale: 112,
    opacity: 0.065
  }
] as const

/** 暗宇宙层：深黑虚空中的暗物质/暗能量冷紫与暗金雾团，低亮度、不遮挡地点。 */
function DarkCosmosVeil(): React.JSX.Element {
  const groupRef = useRef<THREE.Group>(null)
  const textures = useMemo(
    () => DARK_VEIL_LAYERS.map((layer) => createGlowTexture(layer.color)),
    []
  )

  useEffect(() => () => textures.forEach((texture) => texture.dispose()), [textures])

  useFrame((state, delta) => {
    if (!groupRef.current) return
    groupRef.current.rotation.y += delta * 0.004
    groupRef.current.rotation.z = Math.sin(state.clock.elapsedTime * 0.03) * 0.025
  })

  return (
    <group ref={groupRef}>
      {DARK_VEIL_LAYERS.map((layer, index) => {
        const texture = textures[index]
        if (!texture) return null
        return (
          <sprite
            key={`dark-veil-${index}`}
            position={layer.position}
            scale={[layer.scale, layer.scale * 0.8, 1]}
            raycast={NO_RAYCAST}
            renderOrder={-9}
          >
            <spriteMaterial
              map={texture}
              color={layer.color}
              transparent
              opacity={layer.opacity}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
              toneMapped={false}
            />
          </sprite>
        )
      })}
    </group>
  )
}

const SKY_TINTS: Record<AtlasTheme['key'], string> = {
  real: '#d8dfed',
  dark: '#b3a5d6',
  four_d: '#c2cae8'
}

/**
 * 可复用的星图背景：
 * 1) ESO 暗场银河等距柱状全景天球（近黑背景、暗弱尘埃），可调低不透明度；缺失回退程序化银河；
 * 2) 远/中/近三层细小密集 3D Points 星点，主体为暗弱微星，避免大光斑；
 * 3) 贴图通过共享缓存按引用计数加载，卸载时释放。
 */
export function SpaceBackdrop({
  theme,
  starCount,
  seed = 11,
  opacity = theme.starOpacity,
  skyRadius = 140,
  skyRotation = DEFAULT_SKY_ROTATION,
  skyOpacity = 0.68
}: SpaceBackdropProps): React.JSX.Element {
  const skyTexture = useSkyTexture(theme.starPalette)

  const total = Math.max(900, Math.round(starCount * theme.starScale))
  const farCount = Math.round(total * 0.68)
  const midCount = Math.round(total * 0.26)
  const brightCount = Math.max(36, total - farCount - midCount)

  return (
    <group>
      {skyOpacity > 0 && (
        <mesh renderOrder={-10} rotation={skyRotation} frustumCulled={false}>
          <sphereGeometry args={[skyRadius, 48, 24]} />
          <meshBasicMaterial
            map={skyTexture}
            color={SKY_TINTS[theme.key]}
            transparent={skyOpacity < 1}
            opacity={skyOpacity}
            side={THREE.BackSide}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      )}

      {theme.key === 'dark' && <DarkCosmosVeil />}

      <Starfield
        count={farCount}
        radius={98}
        seed={seed}
        opacity={opacity * 0.64}
        palette={theme.starPalette}
        size={0.9}
        renderOrder={-8}
      />
      <Starfield
        count={midCount}
        radius={78}
        seed={seed + 37}
        opacity={opacity * 0.78}
        palette={theme.starPalette}
        size={1.2}
        renderOrder={-8}
      />
      <Starfield
        count={brightCount}
        radius={58}
        seed={seed + 73}
        opacity={opacity * 0.92}
        palette={theme.starPalette}
        size={1.7}
        renderOrder={-8}
      />
    </group>
  )
}
