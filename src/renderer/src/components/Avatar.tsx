import { useState } from 'react'
import { avatarInitials, avatarPalette } from './avatar-utils'
import { useMediaCacheKey, useMediaUrl } from '@renderer/ui/use-media'

interface AvatarProps {
  name: string
  size?: number
  className?: string
  /** 受控媒体 ID；为空或加载失败时回退到首字渐变占位。 */
  mediaId?: string | null
}

/**
 * 角色头像：有媒体 ID 时通过受控协议显示缩略图，否则使用本地 CSS 渐变占位。
 * 不依赖远程图片；加载失败自动回退，不出现破图循环。
 */
export function Avatar({ name, size = 40, className, mediaId }: AvatarProps): React.JSX.Element {
  const url = useMediaUrl(mediaId, 'avatar')
  const cacheKey = useMediaCacheKey()
  // 记录失败的图片标识；URL 或资料库变化后自然重试，不需要 effect 重置。
  const [failedKey, setFailedKey] = useState<string | null>(null)

  const imageKey = `${cacheKey}:${url ?? ''}`
  const showImage = Boolean(url) && failedKey !== imageKey

  const palette = avatarPalette(name)
  const style = {
    '--avatar-size': `${size}px`,
    backgroundImage: `linear-gradient(135deg, ${palette.from}, ${palette.to})`
  } as React.CSSProperties

  return (
    <span className={className ? `avatar ${className}` : 'avatar'} style={style} aria-hidden="true">
      {showImage && url ? (
        <img
          className="avatar__image"
          src={url}
          alt=""
          draggable={false}
          loading="lazy"
          onError={() => setFailedKey(imageKey)}
        />
      ) : (
        avatarInitials(name)
      )}
    </span>
  )
}
