import { useEffect, useId, useRef, useState } from 'react'
import { REALM_CODES } from '@shared/contracts'
import { useArchiveSnapshot } from '@renderer/data/use-archive-data'
import { useArchiveStore } from '@renderer/data/archive-store'
import {
  describeArchiveError,
  getFurstarApi,
  unwrapResult
} from '@renderer/data/ipc/furstar-client'
import type { FourDPlanetModel } from '../lib/atlas-data'

interface FourDPlanetRenameDialogProps {
  planet: Pick<FourDPlanetModel, 'placeId' | 'placeCode' | 'name'>
  realmId: string
  onClose: () => void
}

const MAX_NAME_LENGTH = 120

/** 四维星球重命名对话框：只调用公开 place.update API，成功后刷新资料库快照。 */
export function FourDPlanetRenameDialog({
  planet,
  realmId,
  onClose
}: FourDPlanetRenameDialogProps): React.JSX.Element {
  const snapshot = useArchiveSnapshot()
  const titleId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const [value, setValue] = useState(planet.name)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    const input = inputRef.current
    if (!input) return
    input.focus()
    input.select()
  }, [])

  const validate = (trimmed: string): string | null => {
    if (!trimmed) return '星球名称不能为空。'
    if (trimmed.length > MAX_NAME_LENGTH) return `星球名称不能超过 ${MAX_NAME_LENGTH} 个字符。`
    const hasControlChar = [...trimmed].some((char) => {
      const code = char.codePointAt(0) ?? 0
      return code <= 0x1f || code === 0x7f
    })
    if (hasControlChar) return '星球名称不能包含换行或控制字符。'
    return null
  }

  const handleSave = async (): Promise<void> => {
    if (saving) return
    const trimmed = value.trim()
    const validation = validate(trimmed)
    if (validation) {
      setError(validation)
      return
    }
    if (trimmed === planet.name) {
      onClose()
      return
    }

    if (snapshot) {
      const place = snapshot.places.find((item) => item.id === planet.placeId && !item.deletedAt)
      const fourDRealmId =
        realmId || snapshot.realms.find((realm) => realm.code === REALM_CODES.fourD)?.id || ''
      if (
        !place ||
        place.placeType === 'universe' ||
        (fourDRealmId && place.realmId !== fourDRealmId)
      ) {
        setError('只能重命名四维宇宙内的星球。')
        return
      }
    }

    const api = getFurstarApi()
    if (!api) {
      setError('当前环境没有可用的资料库接口，无法重命名星球。')
      return
    }

    setSaving(true)
    setError(null)
    try {
      unwrapResult(
        await api.place.update({
          placeId: planet.placeId,
          patch: { name: trimmed }
        })
      )
      await useArchiveStore.getState().refresh()
      setSaving(false)
      onClose()
    } catch (caught) {
      const view = describeArchiveError(caught)
      setError(view.message || '重命名失败，请稍后重试。')
      setSaving(false)
    }
  }

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>): void => {
    if (event.key === 'Enter') {
      event.preventDefault()
      void handleSave()
      return
    }
    if (event.key === 'Escape') {
      event.preventDefault()
      if (!saving) onClose()
    }
  }

  const trimmedLength = value.trim().length

  return (
    <div
      className="fa-modal fa-4d-rename"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) onClose()
      }}
    >
      <div
        className="fa-modal__panel fa-4d-rename__panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <h2 className="fa-modal__title" id={titleId}>
          重命名四维星球
        </h2>
        <p className="fa-modal__copy">
          为「{planet.name}」设置新的显示名称。仅修改四维宇宙内的星球名称，不会改变位置与角色。
        </p>
        <label className="fa-4d-rename__field">
          <span className="fa-4d-rename__label">星球名称</span>
          <input
            ref={inputRef}
            className="fa-4d-rename__input"
            type="text"
            value={value}
            disabled={saving}
            autoComplete="off"
            spellCheck={false}
            aria-label="星球名称"
            aria-invalid={error ? 'true' : undefined}
            aria-describedby={error ? `${titleId}-error` : undefined}
            onChange={(event) => {
              setValue(event.target.value)
              if (error) setError(null)
            }}
            onKeyDown={handleKeyDown}
          />
          <span className="fa-4d-rename__counter">
            {trimmedLength} / {MAX_NAME_LENGTH}
          </span>
        </label>
        {error && (
          <p className="fa-4d-rename__error" id={`${titleId}-error`} role="alert">
            {error}
          </p>
        )}
        <div className="fa-modal__actions">
          <button
            type="button"
            className="fa-button"
            disabled={saving}
            onClick={() => {
              if (!saving) onClose()
            }}
          >
            取消
          </button>
          <button
            type="button"
            className="fa-button fa-button--primary"
            disabled={saving}
            onClick={() => void handleSave()}
          >
            {saving ? '保存中…' : '保存'}
          </button>
        </div>
      </div>
    </div>
  )
}
