import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import type { AtlasMarker } from '../../atlas-stage/atlas-stage-contract'
import { avatarInitials, avatarPalette } from '@renderer/components/avatar-utils'
import { usePointerCursor } from '../hooks/use-pointer-cursor'
import { createLabelTexture, LABEL_TEXTURE_ASPECT } from '../lib/sprite-textures'

const worldPosition = new THREE.Vector3()
const cameraDirection = new THREE.Vector3()
const surfaceNormal = new THREE.Vector3()
const occluderCenter = new THREE.Vector3()
const projectedPosition = new THREE.Vector3()

const BACKFACE_THRESHOLD = 0.15

interface MarkerSpriteProps {
  marker: AtlasMarker
  selected: boolean
  onSelect: (characterId: AtlasMarker['characterId']) => void
  position: [number, number, number]
  /** 保留对外接口兼容；DOM 卡片使用固定屏幕尺寸，不随距离缩放。 */
  height?: number
  /** 地球/星球表面标记：远离相机时隐藏，避免穿透球体显示 */
  hideOnBackface?: boolean
  /** 背面遮挡中心（地球为 globeRef，四维星球为包含星球的父 group） */
  occluderCenterRef?: React.RefObject<THREE.Object3D | null>
}

/**
 * 为每个 MarkerSprite 提供稳定的 HTML portal 容器，避免 Drei Html 在 Canvas
 * 连接事件前后切换 target 导致内部 React root 被同步卸载、卡片内容丢失。
 */
function useMarkerPortal(): React.RefObject<HTMLElement> {
  const gl = useThree((state) => state.gl)
  const [portal] = useState<HTMLElement | null>(() =>
    typeof document === 'undefined' ? null : document.createElement('div')
  )
  const portalRef = useRef<HTMLElement | null>(portal)
  useLayoutEffect(() => {
    const element = portalRef.current
    if (!element) return
    element.className = 'fa-marker-layer'
    const parent = gl.domElement.parentNode
    if (!parent) return
    parent.appendChild(element)
    return () => {
      if (element.parentNode === parent) parent.removeChild(element)
    }
  }, [gl])
  return portalRef as React.RefObject<HTMLElement>
}

/** 将屏幕投影坐标取整，避免 DOM 卡片落在子像素位置发虚。 */
function calculateMarkerPosition(
  object: THREE.Object3D,
  camera: THREE.Camera,
  size: { width: number; height: number }
): number[] {
  projectedPosition.setFromMatrixPosition(object.matrixWorld).project(camera)
  const halfWidth = size.width / 2
  const halfHeight = size.height / 2
  return [
    Math.round(projectedPosition.x * halfWidth + halfWidth),
    Math.round(-projectedPosition.y * halfHeight + halfHeight)
  ]
}

/**
 * 角色标记：使用 drei Html 原生 DOM 卡片，而非 CanvasTexture + Sprite，
 * 让中文角色名/状态在缩小、Bloom 与高 DPI 下始终保持浏览器原生文字清晰度。
 */
export function MarkerSprite({
  marker,
  selected,
  onSelect,
  position,
  hideOnBackface = false,
  occluderCenterRef
}: MarkerSpriteProps): React.JSX.Element {
  const anchorRef = useRef<THREE.Group>(null)
  const portal = useMarkerPortal()
  const hiddenRef = useRef(false)
  const [hiddenByOccluder, setHiddenByOccluder] = useState(false)
  const palette = avatarPalette(marker.name)
  const initials = avatarInitials(marker.name)
  const useOcclusion = hideOnBackface || occluderCenterRef !== undefined

  useFrame(({ camera }) => {
    if (!useOcclusion) return
    const anchor = anchorRef.current
    if (!anchor) return

    anchor.getWorldPosition(worldPosition)
    if (occluderCenterRef?.current) {
      occluderCenterRef.current.getWorldPosition(occluderCenter)
      surfaceNormal.copy(worldPosition).sub(occluderCenter)
    } else {
      // 兼容旧 hideOnBackface 调用：默认遮挡中心为世界原点。
      surfaceNormal.copy(worldPosition)
    }
    if (surfaceNormal.lengthSq() < 1e-8) return
    surfaceNormal.normalize()
    cameraDirection.copy(camera.position).sub(worldPosition).normalize()
    const facing = surfaceNormal.dot(cameraDirection)
    const nextHidden = facing <= BACKFACE_THRESHOLD
    if (nextHidden !== hiddenRef.current) {
      hiddenRef.current = nextHidden
      setHiddenByOccluder(nextHidden)
    }
  })

  return (
    <group ref={anchorRef} position={position}>
      <Html
        center
        pointerEvents="none"
        portal={portal}
        zIndexRange={[3, 0]}
        calculatePosition={calculateMarkerPosition}
        wrapperClass="fa-marker-html"
        style={{
          pointerEvents: 'none',
          visibility: hiddenByOccluder ? 'hidden' : 'visible'
        }}
      >
        <button
          type="button"
          className={selected ? 'fa-marker-card is-selected' : 'fa-marker-card'}
          aria-label={`${marker.name}${marker.statusLabel ? `，${marker.statusLabel}` : ''}`}
          aria-pressed={selected}
          onPointerDown={(event) => event.stopPropagation()}
          onPointerUp={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.stopPropagation()
            onSelect(marker.characterId)
          }}
        >
          <span
            className="fa-marker-card__avatar"
            style={{ background: `linear-gradient(135deg, ${palette.from}, ${palette.to})` }}
            aria-hidden="true"
          >
            {initials}
          </span>
          <span className="fa-marker-card__name">{marker.name}</span>
          <span className="fa-marker-card__status" style={{ color: marker.statusColor }}>
            {marker.statusLabel}
          </span>
        </button>
      </Html>
    </group>
  )
}

interface LabelSpriteProps {
  text: string
  color?: string
  position: [number, number, number]
  height?: number
  onClick?: () => void
}

/** 行星 / 太阳名称：离线 Canvas 文字贴图，不使用远程字体。 */
export function LabelSprite({
  text,
  color = '#9BA3B4',
  position,
  height = 0.7,
  onClick
}: LabelSpriteProps): React.JSX.Element {
  const texture = useMemo(() => createLabelTexture(text, color), [color, text])
  const material = useMemo(
    () =>
      new THREE.SpriteMaterial({
        map: texture,
        color: '#e2e2e2',
        transparent: true,
        depthWrite: false,
        depthTest: true
      }),
    [texture]
  )
  const cursor = usePointerCursor()

  useEffect(() => () => material.dispose(), [material])
  useEffect(() => () => texture.dispose(), [texture])

  return (
    <sprite
      position={position}
      scale={[height * LABEL_TEXTURE_ASPECT, height, 1]}
      material={material}
      onClick={
        onClick
          ? (event: ThreeEvent<MouseEvent>) => {
              event.stopPropagation()
              onClick()
            }
          : undefined
      }
      onPointerOver={onClick ? cursor.onPointerOver : undefined}
      onPointerOut={onClick ? cursor.onPointerOut : undefined}
    />
  )
}
