/**
 * 离线程序化噪声工具：固定种子、可周期性重复（用于球面经度接缝）。
 * 不依赖网络或外部素材，供地球/行星/星云贴图共用。
 */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function hash2D(x: number, y: number, seed: number): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 362437)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

export function clamp01(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge0 === edge1) return x < edge0 ? 0 : 1
  const t = clamp01((x - edge0) / (edge1 - edge0))
  return t * t * (3 - 2 * t)
}

function wrapIndex(value: number, period: number): number {
  if (period <= 0) return value
  return ((value % period) + period) % period
}

/** 双线性平滑值噪声；periodX 为正整数时在 X 方向无缝重复。 */
export function valueNoise(x: number, y: number, seed: number, periodX = 0): number {
  const x0 = Math.floor(x)
  const y0 = Math.floor(y)
  const tx = x - x0
  const ty = y - y0
  const sx = tx * tx * (3 - 2 * tx)
  const sy = ty * ty * (3 - 2 * ty)

  const wx0 = wrapIndex(x0, periodX)
  const wx1 = wrapIndex(x0 + 1, periodX)

  const v00 = hash2D(wx0, y0, seed)
  const v10 = hash2D(wx1, y0, seed)
  const v01 = hash2D(wx0, y0 + 1, seed)
  const v11 = hash2D(wx1, y0 + 1, seed)

  return lerp(lerp(v00, v10, sx), lerp(v01, v11, sx), sy)
}

export interface FbmOptions {
  seed: number
  octaves?: number
  /** 基频的 X 格数（必须为整数，保证经度无缝） */
  frequencyX?: number
  /** 基频的 Y 格数 */
  frequencyY?: number
  persistence?: number
}

/** 分形布朗运动噪声，输出约 0..1；X 方向按 frequencyX 周期无缝。 */
export function fbm(u: number, v: number, options: FbmOptions): number {
  const octaves = Math.max(1, options.octaves ?? 4)
  const baseX = Math.max(1, Math.round(options.frequencyX ?? 4))
  const baseY = Math.max(1, Math.round(options.frequencyY ?? 4))
  const persistence = options.persistence ?? 0.5

  let amplitude = 1
  let total = 0
  let sum = 0
  let frequencyX = baseX
  let frequencyY = baseY

  for (let octave = 0; octave < octaves; octave += 1) {
    sum +=
      amplitude * valueNoise(u * frequencyX, v * frequencyY, options.seed + octave * 97, frequencyX)
    total += amplitude
    amplitude *= persistence
    frequencyX *= 2
    frequencyY *= 2
  }

  return total > 0 ? sum / total : 0
}
