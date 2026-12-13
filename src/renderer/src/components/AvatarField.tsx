import { useState } from 'react'
import { pickAndImportImage } from '@renderer/data/ipc/furstar-services'
import { describeArchiveError } from '@renderer/data/ipc/furstar-client'
import { Avatar } from './Avatar'

interface AvatarFieldProps {
  name: string
  mediaId: string | null
  onChange: (mediaId: string) => void
  disabled?: boolean
  hint?: string
}

/**
 * 头像选择：media.pickImage → media.importImage → 回传媒体 ID。
 * 渲染层从不接触文件路径或原图；只保存受控媒体 ID。
 */
export function AvatarField({
  name,
  mediaId,
  onChange,
  disabled,
  hint
}: AvatarFieldProps): React.JSX.Element {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handlePick = async (): Promise<void> => {
    setBusy(true)
    setError(null)
    try {
      const asset = await pickAndImportImage('avatar')
      if (asset) onChange(asset.id)
    } catch (pickError) {
      const view = describeArchiveError(pickError)
      setError(`${view.message}（${view.code}）`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="create-avatar-row">
      <Avatar name={name.trim() || '？'} size={56} mediaId={mediaId} />
      <div className="create-avatar-row__text">
        <button
          type="button"
          className="btn btn--sm"
          onClick={handlePick}
          disabled={disabled || busy}
        >
          {busy ? '导入中…' : mediaId ? '更换头像' : '选择图片'}
        </button>
        <span className="field__hint">
          {error ?? hint ?? '仅使用本地图片（PNG / JPEG / WebP / GIF），导入后保存为受控媒体。'}
        </span>
      </div>
    </div>
  )
}
