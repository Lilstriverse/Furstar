import { useState } from 'react'
import type { MediaVariant } from '@shared/contracts'
import { useMediaCacheKey, useMediaUrl } from '@renderer/ui/use-media'

interface MediaImageProps {
  mediaId: string | null | undefined
  alt: string
  variant?: MediaVariant
  fit?: 'cover' | 'contain'
  className?: string
  placeholder?: React.ReactNode
  onNaturalSize?: (size: { width: number; height: number }) => void
}

/**
 * 受控媒体图片：只通过 media.url() 生成 furstar-media:// 地址，
 * 没有媒体或加载失败时显示本地占位，不引用任何远程图片。
 */
export function MediaImage({
  mediaId,
  alt,
  variant = 'thumbnail',
  fit = 'cover',
  className,
  placeholder,
  onNaturalSize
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

  const imageClasses = ['media-image']
  if (fit === 'contain') imageClasses.push('media-image--contain')
  if (className) imageClasses.push(className)

  return (
    <img
      className={imageClasses.join(' ')}
      src={url}
      alt={alt}
      draggable={false}
      loading="lazy"
      onLoad={(event) => {
        const { naturalWidth, naturalHeight } = event.currentTarget
        if (naturalWidth > 0 && naturalHeight > 0) {
          onNaturalSize?.({ width: naturalWidth, height: naturalHeight })
        }
      }}
      onError={() => setFailedKey(imageKey)}
    />
  )
}
