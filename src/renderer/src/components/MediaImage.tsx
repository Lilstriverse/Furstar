import { useState } from 'react'
import type { MediaVariant } from '@shared/contracts'
import { useMediaCacheKey, useMediaUrl } from '@renderer/ui/use-media'

interface MediaImageProps {
  mediaId: string | null | undefined
  alt: string
  variant?: MediaVariant
  className?: string
  placeholder?: React.ReactNode
}

/**
 * 受控媒体图片：只通过 media.url() 生成 furstar-media:// 地址，
 * 没有媒体或加载失败时显示本地占位，不引用任何远程图片。
 */
export function MediaImage({
  mediaId,
  alt,
  variant = 'thumbnail',
  className,
  placeholder
}: MediaImageProps): React.JSX.Element {
  const url = useMediaUrl(mediaId, variant)
  const cacheKey = useMediaCacheKey()
  const [failedKey, setFailedKey] = useState<string | null>(null)

  const imageKey = `${cacheKey}:${url ?? ''}`
  const showImage = Boolean(url) && failedKey !== imageKey

  if (!showImage || !url) {
    return (
      <span
        className={
          className
            ? `media-image media-image--empty ${className}`
            : 'media-image media-image--empty'
        }
        aria-hidden="true"
      >
        {placeholder ?? '暂无图片'}
      </span>
    )
  }

  return (
    <img
      className={className ? `media-image ${className}` : 'media-image'}
      src={url}
      alt={alt}
      draggable={false}
      loading="lazy"
      onError={() => setFailedKey(imageKey)}
    />
  )
}
