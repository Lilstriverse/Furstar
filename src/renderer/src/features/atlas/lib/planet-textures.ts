import * as THREE from 'three'
import { clamp01, fbm, hash2D, lerp, seededRandom, smoothstep } from './procedural-noise'
import { createEarthTexture } from './canvas-textures'

type Rgb = [number, number, number]

interface CanvasSurface {
  canvas: HTMLCanvasElement
  context: CanvasRenderingContext2D
  width: number
  height: number
}

function createSurface(width: number, height: number): CanvasSurface {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('无法创建程序化贴图画布')
  return { canvas, context, width, height }
}

function parseHex(hex: string): Rgb {
  const value = hex.replace(/^#/, '')
  if (value.length === 3) {
    return [
      parseInt(value[0] + value[0], 16),
      parseInt(value[1] + value[1], 16),
      parseInt(value[2] + value[2], 16)
    ]
  }
  return [
    parseInt(value.slice(0, 2), 16),
    parseInt(value.slice(2, 4), 16),
    parseInt(value.slice(4, 6), 16)
  ]
}

function mixRgb(a: Rgb, b: Rgb, t: number): Rgb {
  const k = clamp01(t)
  return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)]
}

function paintPixels(
  surface: CanvasSurface,
  pixel: (u: number, v: number, x: number, y: number) => [number, number, number, number]
): void {
  const { context, width, height } = surface
  const image = context.createImageData(width, height)
  const data = image.data
  for (let y = 0; y < height; y += 1) {
    const v = (y + 0.5) / height
    for (let x = 0; x < width; x += 1) {
      const u = (x + 0.5) / width
      const [r, g, b, a] = pixel(u, v, x, y)
      const index = (y * width + x) * 4
      data[index] = Math.max(0, Math.min(255, Math.round(r)))
      data[index + 1] = Math.max(0, Math.min(255, Math.round(g)))
      data[index + 2] = Math.max(0, Math.min(255, Math.round(b)))
      data[index + 3] = Math.max(0, Math.min(255, Math.round(a)))
    }
  }
  context.putImageData(image, 0, 0)
}

function finishTexture(
  canvas: HTMLCanvasElement,
  options: { srgb?: boolean; repeat?: boolean; anisotropy?: number } = {}
): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = options.srgb === false ? THREE.NoColorSpace : THREE.SRGBColorSpace
  texture.anisotropy = options.anisotropy ?? 4
  if (options.repeat !== false) texture.wrapS = THREE.RepeatWrapping
  texture.needsUpdate = true
  return texture
}

function createMercuryTexture(): THREE.CanvasTexture {
  const surface = createSurface(256, 128)
  const dark = parseHex('#5b5550')
  const mid = parseHex('#a19a90')
  const light = parseHex('#d2cac0')

  paintPixels(surface, (u, v) => {
    const broad = fbm(u, v, { seed: 111, octaves: 4, frequencyX: 5, frequencyY: 3 })
    const fine = fbm(u, v, { seed: 112, octaves: 3, frequencyX: 18, frequencyY: 9 })
    const grain = clamp01(broad * 0.72 + fine * 0.28)
    const color = grain < 0.5 ? mixRgb(dark, mid, grain * 2) : mixRgb(mid, light, (grain - 0.5) * 2)
    return [color[0], color[1], color[2], 255]
  })

  const random = seededRandom(2027)
  const { context, width, height } = surface
  for (let index = 0; index < 30; index += 1) {
    const x = random() * width
    const y = height * (0.16 + random() * 0.68)
    const radius = (0.012 + random() * 0.045) * width
    const gradient = context.createRadialGradient(
      x - radius * 0.25,
      y - radius * 0.25,
      radius * 0.05,
      x,
      y,
      radius
    )
    gradient.addColorStop(0, 'rgba(50, 45, 41, 0.45)')
    gradient.addColorStop(0.68, 'rgba(74, 68, 62, 0.25)')
    gradient.addColorStop(0.82, 'rgba(232, 224, 212, 0.34)')
    gradient.addColorStop(1, 'rgba(232, 224, 212, 0)')
    context.fillStyle = gradient
    context.beginPath()
    context.arc(x, y, radius, 0, Math.PI * 2)
    context.fill()
  }
  return finishTexture(surface.canvas)
}

function createVenusTexture(): THREE.CanvasTexture {
  const surface = createSurface(384, 192)
  const dark = parseHex('#8f633e')
  const mid = parseHex('#d8b184')
  const light = parseHex('#f7e3b8')

  paintPixels(surface, (u, v) => {
    const warp = fbm(u, v, { seed: 121, octaves: 3, frequencyX: 3, frequencyY: 5 })
    const swirl = fbm(u + 0.1 * Math.sin(v * Math.PI * 5), v + 0.16 * warp, {
      seed: 122,
      octaves: 4,
      frequencyX: 5,
      frequencyY: 6
    })
    const streak = Math.sin((v * 9 + warp * 1.4 + u * 2.2) * Math.PI * 2) * 0.08
    const t = clamp01(0.5 + (swirl - 0.5) * 1.15 + streak)
    const color = t < 0.5 ? mixRgb(dark, mid, t * 2) : mixRgb(mid, light, (t - 0.5) * 2)
    return [color[0], color[1], color[2], 255]
  })
  return finishTexture(surface.canvas)
}

function createMarsTexture(): THREE.CanvasTexture {
  const surface = createSurface(384, 192)
  const dark = parseHex('#703322')
  const mid = parseHex('#bb5d3d')
  const light = parseHex('#e0895a')
  const ice = parseHex('#eef3f6')

  paintPixels(surface, (u, v) => {
    const broad = fbm(u, v, { seed: 131, octaves: 4, frequencyX: 5, frequencyY: 3 })
    const detail = fbm(u, v, { seed: 132, octaves: 3, frequencyX: 14, frequencyY: 7 })
    const t = clamp01(0.18 + broad * 0.62 + detail * 0.3)
    let color = t < 0.5 ? mixRgb(dark, mid, t * 2) : mixRgb(mid, light, (t - 0.5) * 2)
    const polarNoise = detail * 0.08
    const northCap = smoothstep(0.11 + polarNoise, 0.03, v)
    const southCap = smoothstep(0.89 - polarNoise, 0.97, v)
    const iceAmount = Math.max(northCap, southCap) * 0.85
    if (iceAmount > 0.01) color = mixRgb(color, ice, iceAmount)
    return [color[0], color[1], color[2], 255]
  })
  return finishTexture(surface.canvas)
}

function createJupiterTexture(): THREE.CanvasTexture {
  const surface = createSurface(512, 256)
  const dark = parseHex('#8a5a3c')
  const mid = parseHex('#d2a878')
  const light = parseHex('#f1d8b2')
  const spot = parseHex('#b04a32')
  const spotEdge = parseHex('#d98862')

  paintPixels(surface, (u, v) => {
    const turbulence = fbm(u, v, { seed: 141, octaves: 4, frequencyX: 3, frequencyY: 6 })
    const fine = fbm(u, v, { seed: 142, octaves: 4, frequencyX: 9, frequencyY: 13 })
    const bandPhase =
      v * Math.PI * 2 * 9 + (turbulence - 0.5) * 2.3 + Math.sin(u * Math.PI * 2 * 3) * 0.25
    const band = Math.sin(bandPhase)
    const t = clamp01(0.5 + band * 0.26 + (fine - 0.5) * 0.3)
    let color = t < 0.5 ? mixRgb(dark, mid, t * 2) : mixRgb(mid, light, (t - 0.5) * 2)

    let du = u - 0.68
    if (du > 0.5) du -= 1
    if (du < -0.5) du += 1
    const dx = du / 0.105
    const dy = (v - 0.64) / 0.055
    const distance = Math.sqrt(dx * dx + dy * dy) + (fine - 0.5) * 0.35
    const spotAmount = smoothstep(1.05, 0.25, distance)
    if (spotAmount > 0.01) {
      const edge = smoothstep(1.15, 0.72, distance) * (1 - spotAmount)
      color = mixRgb(color, spotEdge, edge * 0.8)
      color = mixRgb(color, spot, spotAmount * 0.92)
    }
    return [color[0], color[1], color[2], 255]
  })
  return finishTexture(surface.canvas)
}

function createSaturnTexture(): THREE.CanvasTexture {
  const surface = createSurface(512, 256)
  const dark = parseHex('#a58a58')
  const mid = parseHex('#dfc48f')
  const light = parseHex('#f5e6ba')

  paintPixels(surface, (u, v) => {
    const turbulence = fbm(u, v, { seed: 151, octaves: 3, frequencyX: 3, frequencyY: 5 })
    const fine = fbm(u, v, { seed: 152, octaves: 3, frequencyX: 10, frequencyY: 10 })
    const bandPhase =
      v * Math.PI * 2 * 7 + (turbulence - 0.5) * 1.2 + Math.sin(u * Math.PI * 2 * 2) * 0.18
    const t = clamp01(0.52 + Math.sin(bandPhase) * 0.18 + (fine - 0.5) * 0.24)
    const color = t < 0.5 ? mixRgb(dark, mid, t * 2) : mixRgb(mid, light, (t - 0.5) * 2)
    return [color[0], color[1], color[2], 255]
  })
  return finishTexture(surface.canvas)
}

function createUranusTexture(): THREE.CanvasTexture {
  const surface = createSurface(256, 128)
  const dark = parseHex('#6fb4bd')
  const mid = parseHex('#9ad3d8')
  const light = parseHex('#c8eef0')

  paintPixels(surface, (u, v) => {
    const n = fbm(u, v, { seed: 161, octaves: 3, frequencyX: 4, frequencyY: 4 })
    const band = Math.sin((v * 4 + n * 0.9) * Math.PI * 2) * 0.08
    const t = clamp01(0.48 + (n - 0.5) * 0.35 + band)
    const color = t < 0.5 ? mixRgb(dark, mid, t * 2) : mixRgb(mid, light, (t - 0.5) * 2)
    return [color[0], color[1], color[2], 255]
  })
  return finishTexture(surface.canvas)
}

function createNeptuneTexture(): THREE.CanvasTexture {
  const surface = createSurface(512, 256)
  const dark = parseHex('#29468f')
  const mid = parseHex('#4e72c7')
  const light = parseHex('#93b4ee')
  const spot = parseHex('#162b6b')

  paintPixels(surface, (u, v) => {
    const n = fbm(u, v, { seed: 171, octaves: 4, frequencyX: 4, frequencyY: 5 })
    const band = Math.sin((v * 5 + n * 1.2) * Math.PI * 2)
    const t = clamp01(0.48 + band * 0.16 + (n - 0.5) * 0.36)
    let color = t < 0.5 ? mixRgb(dark, mid, t * 2) : mixRgb(mid, light, (t - 0.5) * 2)
    const wisp = smoothstep(
      0.64,
      0.8,
      fbm(u, v, { seed: 172, octaves: 3, frequencyX: 7, frequencyY: 12 })
    )
    if (wisp > 0.01) color = mixRgb(color, parseHex('#d8e6ff'), wisp * 0.55)

    let du = u - 0.32
    if (du > 0.5) du -= 1
    if (du < -0.5) du += 1
    const distance = Math.sqrt((du / 0.1) ** 2 + ((v - 0.58) / 0.05) ** 2)
    const spotAmount = smoothstep(1.0, 0.3, distance)
    if (spotAmount > 0.01) color = mixRgb(color, spot, spotAmount * 0.82)
    return [color[0], color[1], color[2], 255]
  })
  return finishTexture(surface.canvas)
}

/** 根据地点代码生成行星表面贴图；地球复用程序化地球贴图（低分辨率）。 */
export function createPlanetSurfaceTexture(placeCode: string): THREE.CanvasTexture {
  switch (placeCode) {
    case 'mercury':
      return createMercuryTexture()
    case 'venus':
      return createVenusTexture()
    case 'earth':
      return createEarthTexture({ width: 512, height: 256 })
    case 'mars':
      return createMarsTexture()
    case 'jupiter':
      return createJupiterTexture()
    case 'saturn':
      return createSaturnTexture()
    case 'uranus':
      return createUranusTexture()
    case 'neptune':
      return createNeptuneTexture()
    default:
      return createMercuryTexture()
  }
}

/** 太阳光球层亮度贴图：由材质颜色着色，暗宇宙可复用同一贴图。 */
export function createSunSurfaceTexture(): THREE.CanvasTexture {
  const surface = createSurface(512, 256)
  paintPixels(surface, (u, v) => {
    const broad = fbm(u, v, { seed: 181, octaves: 4, frequencyX: 7, frequencyY: 4 })
    const granule = fbm(u, v, { seed: 182, octaves: 4, frequencyX: 20, frequencyY: 10 })
    const fine = fbm(u, v, { seed: 183, octaves: 3, frequencyX: 36, frequencyY: 18 })
    const spotNoise = fbm(u, v, { seed: 184, octaves: 3, frequencyX: 4, frequencyY: 3 })
    const spots = smoothstep(0.69, 0.8, spotNoise)
    const luminance = clamp01(0.36 + broad * 0.38 + granule * 0.26 + fine * 0.16)
    const value = luminance * (1 - spots * 0.64) * 255
    return [value, value, value, 255]
  })
  return finishTexture(surface.canvas)
}

/** 日冕射线贴图：中心透明渐变 + 放射状流线，材质颜色由主题控制。 */
export function createCoronaStreamerTexture(): THREE.CanvasTexture {
  const surface = createSurface(256, 256)
  paintPixels(surface, (u, v) => {
    const dx = u * 2 - 1
    const dy = v * 2 - 1
    const radius = Math.sqrt(dx * dx + dy * dy)
    if (radius > 1) return [255, 255, 255, 0]
    const angle = Math.atan2(dy, dx)
    const ray =
      0.48 +
      0.24 * Math.sin(angle * 12 + 0.6) +
      0.18 * Math.sin(angle * 23 + 1.7) +
      0.14 * Math.sin(angle * 37 + 0.4)
    const falloff = Math.pow(Math.max(0, 1 - radius), 2.35)
    const inner = Math.exp(-Math.pow(radius / 0.22, 2)) * 0.72
    const alpha = clamp01(inner + falloff * clamp01(0.42 + ray))
    return [255, 255, 255, alpha * 255]
  })
  return finishTexture(surface.canvas, { repeat: false })
}

/** 土星环贴图：平面 UV 圆盘，由环半径范围内的多条带组成。 */
export function createSaturnRingTexture(innerRatio = 0.66): THREE.CanvasTexture {
  const surface = createSurface(256, 256)
  const dark = parseHex('#a98f61')
  const mid = parseHex('#d7c091')
  const light = parseHex('#f3e5c0')
  paintPixels(surface, (u, v) => {
    const dx = u * 2 - 1
    const dy = v * 2 - 1
    // RingGeometry 的 UV 以圆盘直径归一化，半径比例即 sqrt(dx² + dy²)。
    const normalizedRadius = Math.sqrt(dx * dx + dy * dy)
    if (normalizedRadius < innerRatio || normalizedRadius > 1) {
      return [0, 0, 0, 0]
    }
    const t = (normalizedRadius - innerRatio) / Math.max(0.001, 1 - innerRatio)
    const edgeFade = Math.min(smoothstep(0, 0.08, t), smoothstep(1, 0.92, t))
    const bands =
      0.5 +
      0.22 * Math.sin(t * Math.PI * 26) +
      0.14 * Math.sin(t * Math.PI * 58 + 1.1) +
      0.08 * Math.sin(t * Math.PI * 97 + 0.3)
    const cassiniGap = Math.exp(-Math.pow((t - 0.62) / 0.035, 2))
    const alpha = clamp01(edgeFade * (0.32 + bands * 0.58) * (1 - cassiniGap * 0.8))
    const color = bands < 0.5 ? mixRgb(dark, mid, bands * 2) : mixRgb(mid, light, (bands - 0.5) * 2)
    return [color[0], color[1], color[2], alpha * 255]
  })
  return finishTexture(surface.canvas, { repeat: false })
}

export type SkyBackdropPalette = 'real' | 'dark' | 'four_d'

const SKY_PALETTES: Record<
  SkyBackdropPalette,
  { base: Rgb; bandA: Rgb; bandB: Rgb; dust: Rgb; seed: number }
> = {
  real: {
    base: parseHex('#05070D'),
    bandA: parseHex('#2d4d86'),
    bandB: parseHex('#5f3f82'),
    dust: parseHex('#b48b62'),
    seed: 201
  },
  dark: {
    base: parseHex('#070210'),
    bandA: parseHex('#4b2a86'),
    bandB: parseHex('#7d2e97'),
    dust: parseHex('#ac3c91'),
    seed: 211
  },
  four_d: {
    base: parseHex('#0A091E'),
    bandA: parseHex('#5b6fa8'),
    bandB: parseHex('#8a5ba8'),
    dust: parseHex('#7fc6c8'),
    seed: 221
  }
}

/** 银河背景天球贴图：柔和的银河带、尘埃与远景星雾（512×256，等距柱状）。 */
export function createSkyBackdropTexture(palette: SkyBackdropPalette): THREE.CanvasTexture {
  const surface = createSurface(512, 256)
  const colors = SKY_PALETTES[palette]
  paintPixels(surface, (u, v, x, y) => {
    const bandCenter =
      0.5 + 0.12 * Math.sin(u * Math.PI * 2 + 0.7) + 0.035 * Math.sin(u * Math.PI * 4 + 1.3)
    const bandDistance = Math.abs(v - bandCenter) / 0.19
    const band = Math.exp(-Math.pow(bandDistance, 2) * 1.8)
    const cloud = fbm(u, v, {
      seed: colors.seed,
      octaves: 4,
      frequencyX: 5,
      frequencyY: 4
    })
    const wisps = fbm(u + 0.05 * Math.sin(v * 8), v, {
      seed: colors.seed + 31,
      octaves: 3,
      frequencyX: 9,
      frequencyY: 6
    })
    const bandAmount = clamp01(band * (0.45 + cloud * 0.85))
    const dustAmount = smoothstep(0.55, 0.86, wisps) * (0.28 + band * 0.5)

    let color = colors.base
    color = mixRgb(color, colors.bandA, bandAmount * 0.62)
    color = mixRgb(color, colors.bandB, dustAmount * 0.5)
    color = mixRgb(color, colors.dust, dustAmount * bandAmount * 0.26)

    const starSeed = hash2D(x, y, colors.seed + 97)
    if (starSeed > 0.9965) {
      const brightness = 120 + (starSeed - 0.9965) * 30000
      color = mixRgb(color, [245, 248, 255], clamp01(brightness / 255) * 0.8)
    }
    return [color[0], color[1], color[2], 255]
  })
  return finishTexture(surface.canvas)
}
