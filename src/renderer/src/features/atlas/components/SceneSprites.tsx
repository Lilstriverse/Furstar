import { useEffect, useMemo, useRef } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import type { AtlasMarker } from '../../atlas-stage/atlas-stage-contract'
import { usePointerCursor } from '../hooks/use-pointer-cursor'
import {
  createLabelTexture,
  createMarkerTexture,
  LABEL_TEXTURE_ASPECT,
  MARKER_TEXTURE_ASPECT
} from '../lib/sprite-textures'

const worldPosition = new THREE.Vector3()
const cameraDirection = new THREE.Vector3()
const surfaceNormal = new THREE.Vector3()

const BACKFACE_THRESHOLD = 0.15

interface MarkerSpriteProps {
  marker: AtlasMarker
  selected: boolean
  onSelect: (characterId: AtlasMarker['characterId']) => void
  position: [number, number, number]
  height?: number
  /** 地球表面标记：远离相机时隐藏，避免穿透球体显示 */
  hideOnBackface?: boolean
}

export function MarkerSprite({
  marker,
  selected,
  onSelect,
  position,
  height = 1.25,
  hideOnBackface = false
}: MarkerSpriteProps): React.JSX.Element {
  const spriteRef = useRef<THREE.Sprite>(null)
  const cursor = usePointerCursor()

  const texture = useMemo(
    () =>
      createMarkerTexture({
        name: marker.name,
        statusLabel: marker.statusLabel,
        statusColor: marker.statusColor,
        selected
      }),
    [marker.name, marker.statusColor, marker.statusLabel, selected]
  )

  const material = useMemo(
    () =>
      new THREE.SpriteMaterial({
        map: texture,
        transparent: true,
        depthWrite: false,
        depthTest: !hideOnBackface
      }),
    [hideOnBackface, texture]
  )

  useEffect(() => () => material.dispose(), [material])
  useEffect(() => () => texture.dispose(), [texture])

  const isFrontFacing = (camera: THREE.Camera): boolean => {
    const sprite = spriteRef.current
    if (!sprite) return false
    sprite.getWorldPosition(worldPosition)
    surfaceNormal.copy(worldPosition).normalize()
    cameraDirection.copy(camera.position).sub(worldPosition).normalize()
    return surfaceNormal.dot(cameraDirection) > BACKFACE_THRESHOLD
  }

  useFrame(({ camera }) => {
    if (!hideOnBackface) return
    const sprite = spriteRef.current
    if (!sprite) return

    sprite.getWorldPosition(worldPosition)
    surfaceNormal.copy(worldPosition).normalize()
    cameraDirection.copy(camera.position).sub(worldPosition).normalize()
    const facing = surfaceNormal.dot(cameraDirection)

    sprite.visible = facing > BACKFACE_THRESHOLD
    const spriteMaterial = sprite.material as THREE.SpriteMaterial
    spriteMaterial.opacity = sprite.visible
      ? THREE.MathUtils.clamp((facing - 0.1) / 0.2, 0.5, 1)
      : 0
  })

  const handleClick = (event: ThreeEvent<MouseEvent>): void => {
    event.stopPropagation()
    if (hideOnBackface && !isFrontFacing(event.camera)) return
    onSelect(marker.characterId)
  }

  const handleOver = (event: ThreeEvent<PointerEvent>): void => {
    if (hideOnBackface && !isFrontFacing(event.camera)) return
    cursor.onPointerOver()
  }

  return (
    <sprite
      ref={spriteRef}
      position={position}
      scale={[height * MARKER_TEXTURE_ASPECT, height, 1]}
      material={material}
      onClick={handleClick}
      onPointerOver={handleOver}
      onPointerOut={cursor.onPointerOut}
    />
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
