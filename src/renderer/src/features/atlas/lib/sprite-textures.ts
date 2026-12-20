import * as THREE from 'three'

const FONT_STACK =
  '-apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Segoe UI", sans-serif'

// 4× 高分辨率画布：保证 Retina / 高 DPI 屏幕下地点标签边缘清晰。
const LABEL_TEXTURE_WIDTH = 1280
const LABEL_TEXTURE_HEIGHT = 384

export const LABEL_TEXTURE_ASPECT = LABEL_TEXTURE_WIDTH / LABEL_TEXTURE_HEIGHT

function fitText(context: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (context.measureText(text).width <= maxWidth) return text
  let clipped = text
  while (clipped.length > 1 && context.measureText(`${clipped}…`).width > maxWidth) {
    clipped = clipped.slice(0, -1)
  }
  return `${clipped}…`
}

export function createLabelTexture(text: string, color: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = LABEL_TEXTURE_WIDTH
  canvas.height = LABEL_TEXTURE_HEIGHT
  const context = canvas.getContext('2d')
  if (!context) {
    throw new Error('无法创建地点标签画布')
  }

  const label = fitText(context, text, LABEL_TEXTURE_WIDTH - 48)
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.lineJoin = 'round'
  context.font = `600 176px ${FONT_STACK}`
  // 使用清晰描边替代模糊 shadowBlur，保证亮背景上仍可读且边缘锐利。
  context.lineWidth = 16
  context.strokeStyle = 'rgba(5, 7, 13, 0.82)'
  context.strokeText(label, LABEL_TEXTURE_WIDTH / 2, LABEL_TEXTURE_HEIGHT / 2 + 4)
  context.fillStyle = color
  context.fillText(label, LABEL_TEXTURE_WIDTH / 2, LABEL_TEXTURE_HEIGHT / 2 + 4)

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 16
  texture.needsUpdate = true
  return texture
}
