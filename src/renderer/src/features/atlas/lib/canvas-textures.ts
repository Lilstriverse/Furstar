import * as THREE from 'three'
import { clamp01, fbm, seededRandom, smoothstep } from './procedural-noise'

const EARTH_TEXTURE_WIDTH = 2048
const EARTH_TEXTURE_HEIGHT = 1024

interface LonLat {
  lon: number
  lat: number
}

/**
 * 程序化生成的地球贴图（离线、自制、无版权素材）。
 *
 * 大洲轮廓经过艺术简化，只用于辨识方位，不追求地理精度。
 * 默认生成一张 2048×1024 贴图；太阳系远景可传入低分辨率选项。
 */
const CONTINENTS: readonly LonLat[][] = [
  // 北美洲
  [
    { lon: -168, lat: 66 },
    { lon: -140, lat: 71 },
    { lon: -104, lat: 73 },
    { lon: -78, lat: 63 },
    { lon: -58, lat: 48 },
    { lon: -67, lat: 44 },
    { lon: -82, lat: 26 },
    { lon: -98, lat: 18 },
    { lon: -112, lat: 29 },
    { lon: -126, lat: 48 },
    { lon: -142, lat: 59 }
  ],
  // 中美洲
  [
    { lon: -95, lat: 17 },
    { lon: -84, lat: 10 },
    { lon: -77, lat: 8 },
    { lon: -82, lat: 15 },
    { lon: -90, lat: 21 }
  ],
  // 南美洲
  [
    { lon: -80, lat: 11 },
    { lon: -70, lat: 12 },
    { lon: -50, lat: 1 },
    { lon: -35, lat: -7 },
    { lon: -39, lat: -22 },
    { lon: -58, lat: -39 },
    { lon: -70, lat: -53 },
    { lon: -75, lat: -42 },
    { lon: -72, lat: -20 },
    { lon: -81, lat: -3 }
  ],
  // 欧洲与亚洲
  [
    { lon: -10, lat: 36 },
    { lon: 0, lat: 50 },
    { lon: 12, lat: 58 },
    { lon: 32, lat: 70 },
    { lon: 62, lat: 76 },
    { lon: 100, lat: 77 },
    { lon: 140, lat: 72 },
    { lon: 170, lat: 66 },
    { lon: 180, lat: 60 },
    { lon: 160, lat: 50 },
    { lon: 145, lat: 44 },
    { lon: 130, lat: 34 },
    { lon: 122, lat: 31 },
    { lon: 120, lat: 19 },
    { lon: 106, lat: 9 },
    { lon: 100, lat: 5 },
    { lon: 96, lat: 16 },
    { lon: 80, lat: 21 },
    { lon: 70, lat: 26 },
    { lon: 60, lat: 25 },
    { lon: 56, lat: 38 },
    { lon: 42, lat: 42 },
    { lon: 30, lat: 46 },
    { lon: 26, lat: 40 },
    { lon: 16, lat: 42 },
    { lon: 8, lat: 45 },
    { lon: 0, lat: 44 }
  ],
  // 非洲
  [
    { lon: -17, lat: 37 },
    { lon: 10, lat: 37 },
    { lon: 32, lat: 32 },
    { lon: 43, lat: 12 },
    { lon: 51, lat: 10 },
    { lon: 41, lat: -10 },
    { lon: 35, lat: -22 },
    { lon: 25, lat: -34 },
    { lon: 18, lat: -34 },
    { lon: 12, lat: -18 },
    { lon: 9, lat: -1 },
    { lon: 0, lat: 5 },
    { lon: -8, lat: 5 },
    { lon: -17, lat: 15 },
    { lon: -16, lat: 28 }
  ],
  // 南亚与印度次大陆
  [
    { lon: 68, lat: 25 },
    { lon: 75, lat: 8 },
    { lon: 80, lat: 8 },
    { lon: 88, lat: 22 },
    { lon: 80, lat: 29 },
    { lon: 72, lat: 29 }
  ],
  // 澳大利亚
  [
    { lon: 113, lat: -22 },
    { lon: 130, lat: -12 },
    { lon: 145, lat: -15 },
    { lon: 153, lat: -27 },
    { lon: 146, lat: -39 },
    { lon: 132, lat: -32 },
    { lon: 118, lat: -35 }
  ],
  // 格陵兰
  [
    { lon: -45, lat: 83 },
    { lon: -20, lat: 82 },
    { lon: -18, lat: 70 },
    { lon: -42, lat: 60 },
    { lon: -58, lat: 68 },
    { lon: -55, lat: 78 }
  ],
  // 马达加斯加
  [
    { lon: 43, lat: -12 },
    { lon: 50, lat: -15 },
    { lon: 48, lat: -25 },
    { lon: 44, lat: -22 }
  ],
  // 日本列岛
  [
    { lon: 130, lat: 32 },
    { lon: 141, lat: 42 },
    { lon: 145, lat: 38 },
    { lon: 138, lat: 30 }
  ],
  // 印度尼西亚群岛
  [
    { lon: 95, lat: -2 },
    { lon: 120, lat: 2 },
    { lon: 140, lat: -3 },
    { lon: 135, lat: -8 },
    { lon: 115, lat: -8 },
    { lon: 100, lat: -5 }
  ],
  // 新西兰
  [
    { lon: 166, lat: -35 },
    { lon: 174, lat: -40 },
    { lon: 172, lat: -47 },
    { lon: 166, lat: -45 }
  ]
]

function project(lon: number, lat: number, width: number, height: number): [number, number] {
  return [((lon + 180) / 360) * width, ((90 - lat) / 180) * height]
}

/** 用二次曲线连接中点，把折线海岸线平滑成更自然的轮廓。 */
function tracePolygon(
  context: CanvasRenderingContext2D,
  points: readonly LonLat[],
  width: number,
  height: number,
  beginPath = true
): void {
  if (points.length < 3) return
  const projected = points.map((point) => project(point.lon, point.lat, width, height))
  const [firstPoint] = projected
  const lastPoint = projected[projected.length - 1]
  if (!firstPoint || !lastPoint) return

  const startX = (lastPoint[0] + firstPoint[0]) / 2
  const startY = (lastPoint[1] + firstPoint[1]) / 2
  if (beginPath) context.beginPath()
  context.moveTo(startX, startY)
  for (let index = 0; index < projected.length; index += 1) {
    const current = projected[index]
    const next = projected[(index + 1) % projected.length]
    if (!current || !next) continue
    const midX = (current[0] + next[0]) / 2
    const midY = (current[1] + next[1]) / 2
    context.quadraticCurveTo(current[0], current[1], midX, midY)
  }
  context.closePath()
}

export interface EarthTextureOptions {
  width?: number
  height?: number
}

export function createEarthTexture(options: EarthTextureOptions = {}): THREE.CanvasTexture {
  const width = Math.max(256, Math.round(options.width ?? EARTH_TEXTURE_WIDTH))
  const height = Math.max(128, Math.round(options.height ?? EARTH_TEXTURE_HEIGHT))
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) {
    throw new Error('无法创建地球贴图画布')
  }

  const scale = width / EARTH_TEXTURE_WIDTH
  const random = seededRandom(20261122)

  const ocean = context.createLinearGradient(0, 0, 0, height)
  ocean.addColorStop(0, '#123a5f')
  ocean.addColorStop(0.28, '#1a5380')
  ocean.addColorStop(0.52, '#1d5683')
  ocean.addColorStop(0.78, '#123a5c')
  ocean.addColorStop(1, '#0d2b45')
  context.fillStyle = ocean
  context.fillRect(0, 0, width, height)

  context.fillStyle = 'rgba(160, 214, 255, 0.09)'
  const oceanSparkles = Math.max(240, Math.round(1800 * scale))
  for (let index = 0; index < oceanSparkles; index += 1) {
    context.fillRect(random() * width, random() * height, 2.5, 2.5)
  }

  // 大陆架浅海：先描一层柔和的青蓝外晕，让海岸线更有层次
  for (const continent of CONTINENTS) {
    tracePolygon(context, continent, width, height)
    const shelf = context.createLinearGradient(0, 0, 0, height)
    shelf.addColorStop(0, 'rgba(86, 170, 205, 0.16)')
    shelf.addColorStop(0.5, 'rgba(72, 162, 190, 0.2)')
    shelf.addColorStop(1, 'rgba(66, 148, 178, 0.14)')
    context.fillStyle = shelf
    context.strokeStyle = shelf
    context.lineWidth = Math.max(6, 18 * scale)
    context.lineJoin = 'round'
    context.fill()
    context.stroke()
  }

  // 陆地底色：每块大陆各自使用轻微不同的渐变，避免整体像一张色板
  for (let index = 0; index < CONTINENTS.length; index += 1) {
    const continent = CONTINENTS[index]
    if (!continent) continue

    const land = context.createLinearGradient(0, 0, 0, height)
    land.addColorStop(0, index % 2 === 0 ? '#7d9160' : '#76895a')
    land.addColorStop(0.45, '#6b8154')
    land.addColorStop(1, index % 2 === 0 ? '#59724a' : '#617a4e')
    context.fillStyle = land
    tracePolygon(context, continent, width, height)
    context.fill()
    context.strokeStyle = 'rgba(28, 56, 38, 0.55)'
    context.lineWidth = Math.max(1.5, 3 * scale)
    context.stroke()
  }

  // 气候色带 + 细节颗粒，全部裁剪在陆地轮廓内，避免染色到海洋
  context.save()
  context.beginPath()
  for (const continent of CONTINENTS) {
    tracePolygon(context, continent, width, height, false)
  }
  context.clip()

  const northDesert = context.createLinearGradient(0, height * 0.31, 0, height * 0.43)
  northDesert.addColorStop(0, 'rgba(206, 178, 120, 0)')
  northDesert.addColorStop(0.5, 'rgba(206, 178, 120, 0.24)')
  northDesert.addColorStop(1, 'rgba(206, 178, 120, 0)')
  context.fillStyle = northDesert
  context.fillRect(0, height * 0.31, width, height * 0.12)

  const southDesert = context.createLinearGradient(0, height * 0.62, 0, height * 0.73)
  southDesert.addColorStop(0, 'rgba(200, 174, 118, 0)')
  southDesert.addColorStop(0.5, 'rgba(200, 174, 118, 0.16)')
  southDesert.addColorStop(1, 'rgba(200, 174, 118, 0)')
  context.fillStyle = southDesert
  context.fillRect(0, height * 0.62, width, height * 0.11)

  const equator = context.createLinearGradient(0, height * 0.42, 0, height * 0.58)
  equator.addColorStop(0, 'rgba(32, 76, 44, 0)')
  equator.addColorStop(0.5, 'rgba(32, 76, 44, 0.28)')
  equator.addColorStop(1, 'rgba(32, 76, 44, 0)')
  context.fillStyle = equator
  context.fillRect(0, height * 0.42, width, height * 0.16)

  const climatePatches: readonly {
    lon: number
    lat: number
    rx: number
    ry: number
    color: string
  }[] = [
    { lon: 15, lat: 22, rx: width * 0.075, ry: height * 0.055, color: 'rgba(206, 178, 120, 0.42)' },
    { lon: 45, lat: 23, rx: width * 0.04, ry: height * 0.04, color: 'rgba(206, 178, 120, 0.36)' },
    { lon: 95, lat: 40, rx: width * 0.05, ry: height * 0.03, color: 'rgba(200, 176, 124, 0.28)' },
    { lon: 133, lat: -25, rx: width * 0.04, ry: height * 0.04, color: 'rgba(200, 176, 124, 0.3)' },
    { lon: -62, lat: -5, rx: width * 0.05, ry: height * 0.05, color: 'rgba(28, 70, 38, 0.28)' },
    { lon: 20, lat: 0, rx: width * 0.032, ry: height * 0.045, color: 'rgba(28, 70, 38, 0.26)' },
    { lon: 110, lat: 0, rx: width * 0.035, ry: height * 0.035, color: 'rgba(30, 74, 42, 0.22)' }
  ]
  for (const patch of climatePatches) {
    const [x, y] = project(patch.lon, patch.lat, width, height)
    context.beginPath()
    context.ellipse(x, y, patch.rx, patch.ry, 0, 0, Math.PI * 2)
    context.fillStyle = patch.color
    context.fill()
  }

  const polar = context.createLinearGradient(0, 0, 0, height * 0.16)
  polar.addColorStop(0, 'rgba(235, 243, 252, 0.85)')
  polar.addColorStop(1, 'rgba(235, 243, 252, 0)')
  context.fillStyle = polar
  context.fillRect(0, 0, width, height * 0.16)

  const landDetailDots = Math.max(240, Math.round(1600 * scale))
  for (let dot = 0; dot < landDetailDots; dot += 1) {
    const x = random() * width
    const y = random() * height
    const tone = random()
    context.fillStyle =
      tone > 0.66
        ? 'rgba(206, 198, 152, 0.16)'
        : tone > 0.33
          ? 'rgba(62, 96, 54, 0.2)'
          : 'rgba(36, 68, 42, 0.18)'
    context.beginPath()
    context.ellipse(x, y, 1.5 + random() * 5, 1 + random() * 3, random() * Math.PI, 0, Math.PI * 2)
    context.fill()
  }
  context.restore()

  // 内陆海与湖泊
  const inlandWater = 'rgba(22, 70, 106, 0.92)'
  const lakes: readonly { lon: number; lat: number; rx: number; ry: number }[] = [
    { lon: 51, lat: 42, rx: width * 0.012, ry: height * 0.02 },
    { lon: 34, lat: 43.5, rx: width * 0.008, ry: height * 0.008 },
    { lon: -85, lat: 45, rx: width * 0.012, ry: height * 0.008 },
    { lon: 60, lat: 46, rx: width * 0.008, ry: height * 0.01 }
  ]
  for (const lake of lakes) {
    const [x, y] = project(lake.lon, lake.lat, width, height)
    context.beginPath()
    context.ellipse(x, y, lake.rx, lake.ry, 0, 0, Math.PI * 2)
    context.fillStyle = inlandWater
    context.fill()
  }

  const northIce = context.createLinearGradient(0, 0, 0, height * 0.12)
  northIce.addColorStop(0, 'rgba(245, 248, 255, 0.95)')
  northIce.addColorStop(1, 'rgba(245, 248, 255, 0)')
  context.fillStyle = northIce
  context.fillRect(0, 0, width, height * 0.12)

  const southIce = context.createLinearGradient(0, height, 0, height * 0.87)
  southIce.addColorStop(0, 'rgba(245, 248, 255, 0.98)')
  southIce.addColorStop(1, 'rgba(245, 248, 255, 0)')
  context.fillStyle = southIce
  context.fillRect(0, height * 0.87, width, height * 0.13)

  context.fillStyle = 'rgba(238, 245, 255, 0.92)'
  context.fillRect(0, height * 0.94, width, height * 0.06)

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = scale >= 1 ? 8 : 4
  texture.wrapS = THREE.RepeatWrapping
  texture.needsUpdate = true
  return texture
}

/**
 * 地球粗糙度贴图：海洋低粗糙度（反光），陆地与冰盖高粗糙度。
 * 同一份灰度也用于轻微 bump 细节，不额外生成大纹理。
 */
export function createEarthRoughnessTexture(): THREE.CanvasTexture {
  const width = 512
  const height = 256
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('无法创建地球粗糙度贴图画布')

  const scale = width / EARTH_TEXTURE_WIDTH
  context.fillStyle = '#343434'
  context.fillRect(0, 0, width, height)

  // 大陆架区域比深海略粗糙，形成海岸浅滩过渡
  for (const continent of CONTINENTS) {
    tracePolygon(context, continent, width, height)
    context.strokeStyle = '#777777'
    context.lineWidth = Math.max(4, 14 * scale)
    context.lineJoin = 'round'
    context.stroke()
  }

  for (const continent of CONTINENTS) {
    tracePolygon(context, continent, width, height)
    context.fillStyle = '#d6d6d6'
    context.fill()
    context.strokeStyle = '#efefef'
    context.lineWidth = Math.max(1, 2.5 * scale)
    context.stroke()
  }

  const random = seededRandom(20261123)
  context.save()
  context.beginPath()
  for (const continent of CONTINENTS) {
    tracePolygon(context, continent, width, height, false)
  }
  context.clip()
  for (let index = 0; index < 420; index += 1) {
    const x = random() * width
    const y = random() * height
    const radius = 2 + random() * 10
    context.fillStyle = random() > 0.5 ? 'rgba(255, 255, 255, 0.14)' : 'rgba(40, 40, 40, 0.12)'
    context.beginPath()
    context.ellipse(x, y, radius, radius * 0.65, random() * Math.PI, 0, Math.PI * 2)
    context.fill()
  }
  context.restore()

  const northIce = context.createLinearGradient(0, 0, 0, height * 0.14)
  northIce.addColorStop(0, 'rgba(245, 245, 245, 0.95)')
  northIce.addColorStop(1, 'rgba(245, 245, 245, 0)')
  context.fillStyle = northIce
  context.fillRect(0, 0, width, height * 0.14)

  const southIce = context.createLinearGradient(0, height, 0, height * 0.86)
  southIce.addColorStop(0, 'rgba(245, 245, 245, 0.98)')
  southIce.addColorStop(1, 'rgba(245, 245, 245, 0)')
  context.fillStyle = southIce
  context.fillRect(0, height * 0.86, width, height * 0.14)

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.NoColorSpace
  texture.anisotropy = 4
  texture.wrapS = THREE.RepeatWrapping
  texture.needsUpdate = true
  return texture
}

/** 独立云层贴图（RGBA 透明底），叠在球体表面并缓慢自转。 */
export function createEarthCloudTexture(): THREE.CanvasTexture {
  const width = 1024
  const height = 512
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('无法创建地球云层贴图画布')

  const image = context.createImageData(width, height)
  const data = image.data
  const seed = 20261124

  for (let y = 0; y < height; y += 1) {
    const v = (y + 0.5) / height
    const latitude = Math.abs(v - 0.5)
    const equator = Math.exp(-Math.pow(latitude / 0.11, 2))
    const midLatitude = Math.exp(-Math.pow((latitude - 0.3) / 0.14, 2))
    const dryBand = Math.exp(-Math.pow((latitude - 0.18) / 0.085, 2))
    const polar = smoothstep(0.34, 0.49, latitude)
    const coverage = 0.27 + equator * 0.34 + midLatitude * 0.28 + polar * 0.18 - dryBand * 0.16

    for (let x = 0; x < width; x += 1) {
      const u = (x + 0.5) / width
      const warp = fbm(u, v, { seed: seed + 1, octaves: 2, frequencyX: 3, frequencyY: 3 })
      const detailU = u + 0.045 * Math.sin(v * Math.PI * 6) + (warp - 0.5) * 0.05
      const detailV = v + 0.025 * Math.sin(u * Math.PI * 4) + (warp - 0.5) * 0.03
      const broad = fbm(detailU, detailV, {
        seed,
        octaves: 4,
        frequencyX: 6,
        frequencyY: 4
      })
      const detail = fbm(detailU, detailV, {
        seed: seed + 17,
        octaves: 3,
        frequencyX: 14,
        frequencyY: 8
      })
      const streaks = 0.5 + 0.5 * Math.sin((v * 21 + detailU * 3 + broad * 4) * Math.PI * 2)
      const shape = broad * 0.72 + detail * 0.28
      const alpha = smoothstep(coverage - 0.05, coverage + 0.2, shape) * (0.62 + 0.38 * streaks)

      const index = (y * width + x) * 4
      data[index] = 246
      data[index + 1] = 250
      data[index + 2] = 255
      data[index + 3] = Math.round(clamp01(alpha * 0.92) * 255)
    }
  }
  context.putImageData(image, 0, 0)

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  texture.wrapS = THREE.RepeatWrapping
  texture.needsUpdate = true
  return texture
}

export function createGlowTexture(color: string): THREE.CanvasTexture {
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext('2d')
  if (!context) {
    throw new Error('无法创建光晕贴图画布')
  }

  const base = new THREE.Color(color)
  const mid = `rgba(${Math.round(base.r * 255)}, ${Math.round(base.g * 255)}, ${Math.round(base.b * 255)}, 0.3)`
  const gradient = context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  gradient.addColorStop(0, color)
  gradient.addColorStop(0.22, color)
  gradient.addColorStop(0.55, mid)
  gradient.addColorStop(1, 'rgba(5, 7, 13, 0)')

  context.fillStyle = gradient
  context.fillRect(0, 0, size, size)

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.needsUpdate = true
  return texture
}

/** 32×32 清晰微星点贴图：实心核心 + 1px 抗锯齿边缘，避免大面积模糊光晕。 */
export function createStarDotTexture(): THREE.CanvasTexture {
  const size = 32
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext('2d')
  if (!context) {
    throw new Error('无法创建星点贴图画布')
  }
  const center = size / 2
  const radius = center - 1
  const gradient = context.createRadialGradient(center, center, 0, center, center, radius)
  gradient.addColorStop(0, 'rgba(255, 255, 255, 1)')
  gradient.addColorStop(0.42, 'rgba(255, 255, 255, 1)')
  gradient.addColorStop(0.64, 'rgba(255, 255, 255, 0.86)')
  gradient.addColorStop(0.82, 'rgba(255, 255, 255, 0.28)')
  gradient.addColorStop(1, 'rgba(255, 255, 255, 0)')
  context.fillStyle = gradient
  context.fillRect(0, 0, size, size)

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.generateMipmaps = false
  texture.minFilter = THREE.LinearFilter
  texture.magFilter = THREE.LinearFilter
  texture.anisotropy = 8
  texture.needsUpdate = true
  return texture
}

/** 4×4 纯色占位纹理：真实贴图未就绪或加载失败时保持材质槽位与着色器稳定。 */
export function createSolidTexture(color: string): THREE.CanvasTexture {
  const size = 4
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext('2d')
  if (!context) throw new Error('无法创建纯色贴图画布')
  context.fillStyle = color
  context.fillRect(0, 0, size, size)

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.needsUpdate = true
  return texture
}

/** 4×4 平面法线占位贴图（切线空间 (0.5, 0.5, 1.0)）。 */
export function createFlatNormalTexture(): THREE.CanvasTexture {
  const size = 4
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext('2d')
  if (!context) throw new Error('无法创建法线贴图画布')
  context.fillStyle = 'rgb(128, 128, 255)'
  context.fillRect(0, 0, size, size)

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.NoColorSpace
  texture.needsUpdate = true
  return texture
}

/** 经纬度 → 地球球面坐标（与 SphereGeometry 的默认 UV 对齐）。 */
export function latLonToVector3(
  latitude: number,
  longitude: number,
  radius: number
): THREE.Vector3 {
  const phi = THREE.MathUtils.degToRad(90 - latitude)
  const theta = THREE.MathUtils.degToRad(longitude + 180)
  const sinPhi = Math.sin(phi)
  return new THREE.Vector3(
    -radius * sinPhi * Math.cos(theta),
    radius * Math.cos(phi),
    radius * sinPhi * Math.sin(theta)
  )
}

/**
 * 球面坐标 → 经纬度（与 latLonToVector3 互逆）。
 * 输入点先归一化；纬度 asin(y)，经度 atan2(z, -x) - 180 并归一化到 [-180, 180]。
 */
export function vector3ToLatLon(point: THREE.Vector3): {
  latitude: number
  longitude: number
} {
  const normalized = point.clone().normalize()
  const latitude = THREE.MathUtils.radToDeg(Math.asin(THREE.MathUtils.clamp(normalized.y, -1, 1)))
  const theta = Math.atan2(normalized.z, -normalized.x)
  let longitude = THREE.MathUtils.radToDeg(theta) - 180
  while (longitude < -180) longitude += 360
  while (longitude > 180) longitude -= 360
  return { latitude, longitude }
}
