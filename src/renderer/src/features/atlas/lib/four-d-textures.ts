import * as THREE from 'three'
import { seededRandom } from './procedural-noise'

/** 四维宇宙：本地 4K 水彩星图背景不可用时的程序化兜底（深蓝墨迹 + 纸纹 + 金线）。 */
export function createFourDWatercolorFallback(): THREE.CanvasTexture {
  const width = 1024
  const height = 576
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) {
    throw new Error('无法创建四维星图背景画布')
  }

  const random = seededRandom(20261220)
  const base = context.createLinearGradient(0, 0, width, height)
  base.addColorStop(0, '#070d1f')
  base.addColorStop(0.48, '#0c1b3c')
  base.addColorStop(1, '#050a18')
  context.fillStyle = base
  context.fillRect(0, 0, width, height)

  const washes = ['#1b3f7c', '#173466', '#0f4d5c', '#2a245f', '#12305a']
  for (let index = 0; index < 24; index += 1) {
    const x = random() * width
    const y = random() * height
    const radius = 90 + random() * 240
    const color = washes[Math.floor(random() * washes.length)] ?? '#1b3f7c'
    const wash = context.createRadialGradient(x, y, 0, x, y, radius)
    wash.addColorStop(0, color)
    wash.addColorStop(1, 'rgba(5, 8, 20, 0)')
    context.globalAlpha = 0.26 + random() * 0.2
    context.fillStyle = wash
    context.fillRect(x - radius, y - radius, radius * 2, radius * 2)
  }
  context.globalAlpha = 1

  context.fillStyle = 'rgba(232, 220, 196, 0.05)'
  for (let index = 0; index < 2400; index += 1) {
    context.fillRect(random() * width, random() * height, 1 + random() * 1.6, 1)
  }

  const centerX = width * 0.5
  const centerY = height * 0.48
  context.strokeStyle = 'rgba(240, 209, 155, 0.26)'
  context.lineWidth = 1
  for (let index = 0; index < 10; index += 1) {
    context.beginPath()
    context.ellipse(
      centerX,
      centerY,
      68 + index * 48,
      54 + index * 39,
      index * 0.13,
      0,
      Math.PI * 2
    )
    context.stroke()
  }

  for (let index = 0; index < 120; index += 1) {
    const x = random() * width
    const y = random() * height
    const alpha = 0.18 + random() * 0.48
    context.fillStyle =
      random() < 0.6 ? `rgba(245, 220, 166, ${alpha})` : `rgba(190, 216, 236, ${alpha})`
    context.beginPath()
    context.arc(x, y, 0.5 + Math.pow(random(), 3) * 1.8, 0, Math.PI * 2)
    context.fill()
  }

  const vignette = context.createRadialGradient(
    centerX,
    centerY,
    width * 0.12,
    centerX,
    centerY,
    width * 0.72
  )
  vignette.addColorStop(0, 'rgba(0, 0, 0, 0)')
  vignette.addColorStop(1, 'rgba(1, 3, 10, 0.72)')
  context.fillStyle = vignette
  context.fillRect(0, 0, width, height)

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  texture.wrapS = THREE.ClampToEdgeWrapping
  texture.wrapT = THREE.ClampToEdgeWrapping
  texture.needsUpdate = true
  return texture
}

/** 选中星球的装饰光环：细金环 + 柔光，不遮挡角色 Marker。 */
export function createFourDSelectionRingTexture(): THREE.CanvasTexture {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext('2d')
  if (!context) {
    throw new Error('无法创建四维选择光环画布')
  }

  const center = size / 2
  const glow = context.createRadialGradient(center, center, size * 0.34, center, center, size * 0.5)
  glow.addColorStop(0, 'rgba(255, 220, 160, 0)')
  glow.addColorStop(0.72, 'rgba(255, 224, 170, 0.05)')
  glow.addColorStop(0.88, 'rgba(255, 226, 174, 0.16)')
  glow.addColorStop(1, 'rgba(255, 232, 190, 0)')
  context.fillStyle = glow
  context.fillRect(0, 0, size, size)

  context.strokeStyle = 'rgba(255, 236, 200, 0.92)'
  context.lineWidth = 1.8
  context.beginPath()
  context.arc(center, center, size * 0.42, 0, Math.PI * 2)
  context.stroke()

  context.strokeStyle = 'rgba(255, 220, 158, 0.7)'
  context.lineWidth = 1.5
  context.setLineDash([9, 5, 2, 5])
  context.beginPath()
  context.arc(center, center, size * 0.455, 0, Math.PI * 2)
  context.stroke()
  context.setLineDash([])

  context.strokeStyle = 'rgba(255, 238, 208, 0.62)'
  context.lineWidth = 1.3
  for (let index = 0; index < 36; index += 1) {
    const angle = (index / 36) * Math.PI * 2
    const inner = size * (index % 3 === 0 ? 0.455 : 0.468)
    const outer = size * 0.49
    context.beginPath()
    context.moveTo(center + Math.cos(angle) * inner, center + Math.sin(angle) * inner)
    context.lineTo(center + Math.cos(angle) * outer, center + Math.sin(angle) * outer)
    context.stroke()
  }

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  texture.needsUpdate = true
  return texture
}
