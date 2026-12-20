import { REALM_CODES, type RealmCode } from '@shared/contracts'

export type AtlasThemeKey = 'real' | 'dark' | 'four_d'
export type AtlasStarPalette = AtlasThemeKey

export interface AtlasTheme {
  key: AtlasThemeKey
  background: string
  starPalette: AtlasStarPalette
  starOpacity: number
  starScale: number
  accent: string
  accentSecondary: string
  accentWarm: string
  panelBackground: string
  panelBorder: string
  labelColor: string
  solar: {
    ambient: number
    sunColor: string
    sunGlowColor: string
    sunLightColor: string
    sunLightIntensity: number
    orbitColor: string
    orbitHighlightColor: string
    orbitRingOpacity: number
    planetTint: string | null
    planetTintAmount: number
    planetEmissive: string
    planetEmissiveIntensity: number
  }
  earth: {
    ambient: number
    keyColor: string
    keyIntensity: number
    fillColor: string
    fillIntensity: number
    glowColor: string
    atmosphereColor: string
    globeTint: string | null
    atmosphereOpacity: number
  }
  blackHole: {
    coreColor: string
    diskColor: string
    diskSecondary: string
    glowColor: string
    glowOpacity: number
  }
  nebula: {
    cloudColors: readonly string[]
    starColor: string
    particleCount: number
  }
  fourD: {
    ambient: number
    keyColor: string
    keyIntensity: number
    fillColor: string
    fillIntensity: number
    ribbonColor: string
    ribbonSecondary: string
    planetColors: readonly string[]
  }
}

const REAL_THEME: AtlasTheme = {
  key: 'real',
  background: '#05070D',
  starPalette: 'real',
  starOpacity: 0.85,
  starScale: 1,
  accent: '#F0B86E',
  accentSecondary: '#80BFEF',
  accentWarm: '#FFD9A0',
  panelBackground: 'rgba(6, 9, 16, 0.78)',
  panelBorder: 'rgba(255, 255, 255, 0.12)',
  labelColor: '#9BA3B4',
  solar: {
    ambient: 0.4,
    sunColor: '#ffd9a0',
    sunGlowColor: '#f0b86e',
    sunLightColor: '#ffe6c2',
    sunLightIntensity: 38,
    orbitColor: '#80bfef',
    orbitHighlightColor: '#f0b86e',
    orbitRingOpacity: 0.16,
    planetTint: null,
    planetTintAmount: 0,
    planetEmissive: '#000000',
    planetEmissiveIntensity: 0
  },
  earth: {
    ambient: 0.1,
    keyColor: '#fff6e8',
    keyIntensity: 2.6,
    fillColor: '#6fa8ff',
    fillIntensity: 0.14,
    glowColor: '#6fb8ff',
    atmosphereColor: '#6ab7ff',
    globeTint: null,
    atmosphereOpacity: 0.24
  },
  blackHole: {
    coreColor: '#02030a',
    diskColor: '#F0B86E',
    diskSecondary: '#D55C91',
    glowColor: '#F0B86E',
    glowOpacity: 0.5
  },
  nebula: {
    cloudColors: ['#D55C91', '#F0B86E', '#8B5CF6', '#F7C6D9'],
    starColor: '#FFF1F7',
    particleCount: 1100
  },
  fourD: {
    ambient: 0.42,
    keyColor: '#EAF6FF',
    keyIntensity: 1.15,
    fillColor: '#FFB3E6',
    fillIntensity: 0.5,
    ribbonColor: '#8FE3FF',
    ribbonSecondary: '#D9C8FF',
    planetColors: ['#A9C8FF', '#F7C6E6', '#C7B2FF', '#9FE0D2', '#FFD9B0', '#D6C4FF']
  }
}

const DARK_THEME: AtlasTheme = {
  key: 'dark',
  background: '#04020B',
  starPalette: 'dark',
  starOpacity: 0.94,
  starScale: 0.78,
  accent: '#B58CFF',
  accentSecondary: '#7C5CFF',
  accentWarm: '#C9A15A',
  panelBackground: 'rgba(8, 4, 18, 0.88)',
  panelBorder: 'rgba(155, 124, 255, 0.4)',
  labelColor: '#D2C6E8',
  solar: {
    ambient: 0.18,
    sunColor: '#d9b8ff',
    sunGlowColor: '#8f6cff',
    sunLightColor: '#b9a0ff',
    sunLightIntensity: 20,
    orbitColor: '#7966c8',
    orbitHighlightColor: '#c9a15a',
    orbitRingOpacity: 0.2,
    planetTint: '#1c0b32',
    planetTintAmount: 0.62,
    planetEmissive: '#5b2bd6',
    planetEmissiveIntensity: 0.28
  },
  earth: {
    ambient: 0.14,
    keyColor: '#9d7cff',
    keyIntensity: 1.35,
    fillColor: '#ff4f9a',
    fillIntensity: 0.38,
    glowColor: '#8b6bff',
    atmosphereColor: '#9b7cff',
    globeTint: '#8f7bc8',
    atmosphereOpacity: 0.36
  },
  blackHole: {
    coreColor: '#000000',
    diskColor: '#B68CFF',
    diskSecondary: '#6A4FD8',
    glowColor: '#8E6BFF',
    glowOpacity: 0.68
  },
  nebula: {
    cloudColors: ['#8E6BFF', '#C77DFF', '#3A1F66', '#4A2E82'],
    starColor: '#E8DAFF',
    particleCount: 760
  },
  fourD: {
    ambient: 0.3,
    keyColor: '#d9e6ff',
    keyIntensity: 0.95,
    fillColor: '#c9a15a',
    fillIntensity: 0.36,
    ribbonColor: '#9B7CFF',
    ribbonSecondary: '#6A4FD8',
    planetColors: ['#9B7CFF', '#C77DFF', '#8E7BFF', '#6F9BD8', '#B79AE8', '#7F6BD8']
  }
}

const FOUR_D_THEME: AtlasTheme = {
  key: 'four_d',
  background: '#050916',
  starPalette: 'four_d',
  starOpacity: 0.78,
  starScale: 0.72,
  accent: '#E8C98E',
  accentSecondary: '#8FD8E4',
  accentWarm: '#FFE4B5',
  panelBackground: 'rgba(6, 12, 28, 0.86)',
  panelBorder: 'rgba(232, 201, 142, 0.34)',
  labelColor: '#F0E8D8',
  solar: REAL_THEME.solar,
  earth: REAL_THEME.earth,
  blackHole: REAL_THEME.blackHole,
  nebula: REAL_THEME.nebula,
  fourD: {
    ambient: 0.5,
    keyColor: '#FFF2DA',
    keyIntensity: 1.3,
    fillColor: '#A7CBE8',
    fillIntensity: 0.6,
    ribbonColor: '#EFE6D6',
    ribbonSecondary: '#B9CAE0',
    planetColors: [
      '#E9D9B8',
      '#A9C6E8',
      '#D8B4D8',
      '#9FD7D2',
      '#E7C88B',
      '#C7B7E6',
      '#E8B8A6',
      '#B8D4C4',
      '#F0D4A8',
      '#C2C8F0',
      '#D9C2B8',
      '#A8D0E0'
    ]
  }
}

export function resolveAtlasTheme(realmMode: RealmCode): AtlasTheme {
  if (realmMode === REALM_CODES.dark) return DARK_THEME
  if (realmMode === REALM_CODES.fourD) return FOUR_D_THEME
  return REAL_THEME
}

function parseHexColor(hex: string): [number, number, number] | null {
  const value = hex.trim().replace(/^#/, '')
  if (value.length === 3) {
    return [
      parseInt(value[0] + value[0], 16),
      parseInt(value[1] + value[1], 16),
      parseInt(value[2] + value[2], 16)
    ]
  }
  if (value.length === 6) {
    return [
      parseInt(value.slice(0, 2), 16),
      parseInt(value.slice(2, 4), 16),
      parseInt(value.slice(4, 6), 16)
    ]
  }
  return null
}

/** 把基色按比例混入主题色；real 主题返回原色，保持既有视觉不变。 */
export function mixHexColor(base: string, tint: string | null, amount: number): string {
  if (!tint || amount <= 0) return base
  const baseRgb = parseHexColor(base)
  const tintRgb = parseHexColor(tint)
  if (!baseRgb || !tintRgb) return base
  const mixed = baseRgb.map((channel, index) =>
    Math.round(channel * (1 - amount) + (tintRgb[index] ?? 0) * amount)
  )
  return `#${mixed.map((channel) => channel.toString(16).padStart(2, '0')).join('')}`
}
