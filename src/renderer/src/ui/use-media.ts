import { useMemo } from 'react'
import type { MediaVariant } from '@shared/contracts'
import { mediaUrl } from '@renderer/data/ipc/furstar-services'
import { useArchiveStore } from '@renderer/data/archive-store'

/**
 * 受控媒体 URL：只传媒体 ID，绝不拼接资料库路径或远程地址。
 * 切换资料库时由 useMediaCacheKey 换 <img> key，强制丢弃旧图片缓存。
 */
export function useMediaUrl(
  mediaId: string | null | undefined,
  variant: MediaVariant = 'avatar'
): string | null {
  return useMemo(() => mediaUrl(mediaId, variant), [mediaId, variant])
}

/** 资料库切换计数：作为 <img> key 的一部分，避免复用旧资料库的图片。 */
export function useMediaCacheKey(): number {
  return useArchiveStore((state) => state.vaultEpoch)
}
