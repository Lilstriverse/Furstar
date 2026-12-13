import * as THREE from 'three'
import { avatarInitials, avatarPalette } from '@renderer/components/avatar-utils'

const FONT_STACK =
  '-apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Segoe UI", sans-serif'

const MARKER_TEXTURE_WIDTH = 512
const MARKER_TEXTURE_HEIGHT = 160
const LABEL_TEXTURE_WIDTH = 320
const LABEL_TEXTURE_HEIGHT = 96

export const MARKER_TEXTURE_ASPECT = MARKER_TEXTURE_WIDTH / MARKER_TEXTURE_HEIGHT
export const LABEL_TEXTURE_ASPECT = LABEL_TEXTURE_WIDTH / LABEL_TEXTURE_HEIGHT

interface MarkerTextureOptions {
  name: string
  statusLabel: string
  statusColor: string
  selected: boolean
}

function fitText(context: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (context.measureText(text).width <= maxWidth) return text
  let clipped = text
  while (clipped.length > 1 && context.measureText(`${clipped}…`).width > maxWidth) {
    clipped = clipped.slice(0, -1)
  }
  return `${clipped}…`
}

/**
 * 角色标记贴图：圆形首字母头像 + 名字 + 状态标签。
 * 全部由 Canvas 生成，不使用远程字体或头像图片。
 */
export function createMarkerTexture({
  name,
  statusLabel,
  statusColor,
  selected
}: MarkerTextureOptions): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = MARKER_TEXTURE_WIDTH
  canvas.height = MARKER_TEXTURE_HEIGHT
  const context = canvas.getContext('2d')
  if (!context) {
    throw new Error('无法创建角色标记画布')
  }

  const palette = avatarPalette(name)
  const radius = 72

  context.save()
  if (selected) {
    context.shadowColor = 'rgba(240, 184, 110, 0.55)'
    context.shadowBlur = 20
  }
  context.beginPath()
  context.roundRect(6, 8, MARKER_TEXTURE_WIDTH - 12, MARKER_TEXTURE_HEIGHT - 16, radius)
  context.fillStyle = 'rgba(6, 9, 16, 0.9)'
  context.fill()
  context.restore()

  context.beginPath()
  context.roundRect(6, 8, MARKER_TEXTURE_WIDTH - 12, MARKER_TEXTURE_HEIGHT - 16, radius)
  context.lineWidth = selected ? 5 : 2.5
  context.strokeStyle = selected ? 'rgba(240, 184, 110, 0.95)' : 'rgba(255, 255, 255, 0.18)'
  context.stroke()

  const avatarGradient = context.createLinearGradient(30, 24, 138, 136)
  avatarGradient.addColorStop(0, palette.from)
  avatarGradient.addColorStop(1, palette.to)
  context.beginPath()
  context.arc(84, 80, 52, 0, Math.PI * 2)
  context.fillStyle = avatarGradient
  context.fill()
  context.lineWidth = 2.5
  context.strokeStyle = 'rgba(255, 255, 255, 0.28)'
  context.stroke()

  context.fillStyle = '#ffffff'
  context.font = `600 44px ${FONT_STACK}`
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillText(avatarInitials(name), 84, 82)

  context.textAlign = 'left'
  context.textBaseline = 'alphabetic'
  context.fillStyle = '#f4f0e8'
  context.font = `600 40px ${FONT_STACK}`
  context.fillText(fitText(context, name, 330), 156, 76)

  context.fillStyle = statusColor
  context.font = `400 28px ${FONT_STACK}`
  context.fillText(fitText(context, statusLabel, 330), 156, 120)

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  texture.needsUpdate = true
  return texture
}

export function createLabelTexture(text: string, color: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = LABEL_TEXTURE_WIDTH
  canvas.height = LABEL_TEXTURE_HEIGHT
  const context = canvas.getContext('2d')
  if (!context) {
    throw new Error('无法创建地点标签画布')
  }

  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.shadowColor = 'rgba(5, 7, 13, 0.95)'
  context.shadowBlur = 10
  context.fillStyle = color
  context.font = `600 46px ${FONT_STACK}`
  context.fillText(
    fitText(context, text, LABEL_TEXTURE_WIDTH - 16),
    LABEL_TEXTURE_WIDTH / 2,
    LABEL_TEXTURE_HEIGHT / 2
  )

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  texture.needsUpdate = true
  return texture
}
