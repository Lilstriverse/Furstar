export interface AvatarPalette {
  from: string
  to: string
}

const AVATAR_PALETTES: readonly AvatarPalette[] = [
  { from: '#7a4bc9', to: '#d55c91' },
  { from: '#2f6e8f', to: '#80bfef' },
  { from: '#8a5a2b', to: '#f0b86e' },
  { from: '#3e5c8f', to: '#6e7bf0' },
  { from: '#4c7a68', to: '#9cc9a0' },
  { from: '#8f4a63', to: '#d55c91' },
  { from: '#5a4a7d', to: '#80bfef' }
]

export function hashName(name: string): number {
  let hash = 0
  for (const char of name) {
    hash = (hash * 31 + (char.codePointAt(0) ?? 0)) % 1000003
  }
  return hash
}

const FALLBACK_PALETTE: AvatarPalette = { from: '#5a4a7d', to: '#80bfef' }

export function avatarPalette(name: string): AvatarPalette {
  return AVATAR_PALETTES[hashName(name) % AVATAR_PALETTES.length] ?? FALLBACK_PALETTE
}

/** 中文名取首字，拉丁名取前两位大写；不依赖任何远程图片。 */
export function avatarInitials(name: string): string {
  const trimmed = name.trim()
  if (!trimmed) return '？'

  const first = Array.from(trimmed)[0] ?? '？'
  if (/[\u4e00-\u9fff]/u.test(first)) return first

  const latin = trimmed.replace(/[^\p{L}\p{N}]/gu, '')
  return (Array.from(latin).slice(0, 2).join('') || first).toUpperCase()
}
