import { useState } from 'react'
import type { Artwork, ArtworkMediaRole } from '@shared/contracts'
import {
  collectArtworkCharacterIds,
  collectArtworkMedia,
  findArtistName,
  formatArtworkPrice,
  primaryArtworkMedia
} from '@renderer/data/archive-view'
import { useArchiveSnapshot } from '@renderer/data/use-archive-data'
import { useArchiveStore } from '@renderer/data/archive-store'
import { pickAndImportImage } from '@renderer/data/ipc/furstar-services'
import { describeArchiveError } from '@renderer/data/ipc/furstar-client'
import { useAppUiStore } from '@renderer/ui/app-ui-store'
import { MediaImage } from '@renderer/components/MediaImage'

interface ArtworkSectionProps {
  characterId: string
  artworks: Artwork[]
  editing: boolean
}

interface ArtworkFormState {
  mode: 'create' | 'edit'
  artworkId: string | null
  title: string
  artistId: string
  dateDisplay: string
  priceMinor: string
  currencyCode: string
  licenseText: string
  commissionStatus: string
  notes: string
  characterIds: string[]
  primaryMediaId: string | null
  attachmentMediaIds: string[]
}

interface ArtistDraft {
  name: string
  contact: string
  notes: string
}

interface ErrorView {
  message: string
  code?: string
}

const EMPTY_ARTIST_DRAFT: ArtistDraft = { name: '', contact: '', notes: '' }

export function ArtworkSection({
  characterId,
  artworks,
  editing
}: ArtworkSectionProps): React.JSX.Element {
  const snapshot = useArchiveSnapshot()
  const createArtwork = useArchiveStore((state) => state.createArtwork)
  const updateArtwork = useArchiveStore((state) => state.updateArtwork)
  const deleteArtwork = useArchiveStore((state) => state.deleteArtwork)
  const attachArtworkMedia = useArchiveStore((state) => state.attachArtworkMedia)
  const detachArtworkMedia = useArchiveStore((state) => state.detachArtworkMedia)
  const createArtist = useArchiveStore((state) => state.createArtist)
  const updateArtist = useArchiveStore((state) => state.updateArtist)
  const pushToast = useAppUiStore((state) => state.pushToast)

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [detailMediaId, setDetailMediaId] = useState<string | null>(null)
  const [detailNatural, setDetailNatural] = useState<{
    mediaId: string
    width: number
    height: number
  } | null>(null)
  const [form, setForm] = useState<ArtworkFormState | null>(null)
  const [artistMode, setArtistMode] = useState<'none' | 'create' | 'edit'>('none')
  const [artistDraft, setArtistDraft] = useState<ArtistDraft>(EMPTY_ARTIST_DRAFT)
  const [error, setError] = useState<ErrorView | null>(null)
  const [busy, setBusy] = useState(false)

  const artists = snapshot?.artists ?? []
  const characters = snapshot?.characters ?? []
  const selectedArtwork = artworks.find((artwork) => artwork.id === selectedId) ?? null
  const selectedMedia =
    selectedArtwork && snapshot ? collectArtworkMedia(snapshot, selectedArtwork.id) : []
  const activeDetailMedia =
    selectedMedia.find((media) => media.mediaId === detailMediaId) ?? selectedMedia[0] ?? null
  const detailPortrait =
    activeDetailMedia !== null &&
    detailNatural !== null &&
    detailNatural.mediaId === activeDetailMedia.mediaId &&
    detailNatural.height > detailNatural.width
  const handleDetailNaturalSize = (size: { width: number; height: number }): void => {
    if (!activeDetailMedia) return
    setDetailNatural({ mediaId: activeDetailMedia.mediaId, ...size })
  }
  const selectedCharacterIds =
    selectedArtwork && snapshot ? collectArtworkCharacterIds(snapshot, selectedArtwork.id) : []
  const selectedCharacterNames = selectedCharacterIds
    .map((id) => characters.find((character) => character.id === id)?.name)
    .filter((name): name is string => Boolean(name))
  const formCharacterNames = (form?.characterIds ?? [])
    .map((id) => characters.find((character) => character.id === id)?.name)
    .filter((name): name is string => Boolean(name))

  const formExistingMedia =
    form?.mode === 'edit' && form.artworkId && snapshot
      ? collectArtworkMedia(snapshot, form.artworkId)
      : []
  const hasExistingPrimary = formExistingMedia.some((media) => media.role === 'primary')

  const resetArtistEditor = (): void => {
    setArtistMode('none')
    setArtistDraft(EMPTY_ARTIST_DRAFT)
  }

  const openCreate = (): void => {
    setError(null)
    resetArtistEditor()
    setForm({
      mode: 'create',
      artworkId: null,
      title: '',
      artistId: '',
      dateDisplay: '',
      priceMinor: '',
      currencyCode: 'CNY',
      licenseText: '',
      commissionStatus: '',
      notes: '',
      characterIds: [characterId],
      primaryMediaId: null,
      attachmentMediaIds: []
    })
  }

  const openEdit = (artwork: Artwork): void => {
    setError(null)
    resetArtistEditor()
    setForm({
      mode: 'edit',
      artworkId: artwork.id,
      title: artwork.title,
      artistId: artwork.artistId ?? '',
      dateDisplay: artwork.dateDisplay,
      priceMinor: artwork.priceMinor === null ? '' : String(artwork.priceMinor),
      currencyCode: artwork.currencyCode ?? 'CNY',
      licenseText: artwork.licenseText ?? '',
      commissionStatus: artwork.commissionStatus ?? '',
      notes: artwork.notes ?? '',
      characterIds: snapshot ? collectArtworkCharacterIds(snapshot, artwork.id) : [],
      primaryMediaId: null,
      attachmentMediaIds: []
    })
  }

  const closeForm = (): void => {
    setForm(null)
    resetArtistEditor()
    setError(null)
  }

  const openArtistCreate = (): void => {
    setArtistMode('create')
    setArtistDraft(EMPTY_ARTIST_DRAFT)
  }

  const openArtistEdit = (): void => {
    if (!form?.artistId) return
    const artist = artists.find((item) => item.id === form.artistId)
    if (!artist) {
      setError({ message: '没有找到对应的画师。' })
      return
    }
    setArtistMode('edit')
    setArtistDraft({
      name: artist.name,
      contact: artist.contact ?? '',
      notes: artist.notes ?? ''
    })
  }

  const handleArtistSubmit = async (): Promise<void> => {
    if (artistMode === 'none') return
    const name = artistDraft.name.trim()
    if (!name) {
      setError({ message: '画师名称不能为空。' })
      return
    }

    setBusy(true)
    setError(null)
    try {
      if (artistMode === 'create') {
        const created = await createArtist({
          name,
          contact: artistDraft.contact.trim() || null,
          notes: artistDraft.notes.trim() || null
        })
        setForm((current) => (current ? { ...current, artistId: created.id } : current))
        pushToast(`画师「${created.name}」已创建。`)
      } else if (form?.artistId) {
        await updateArtist({
          artistId: form.artistId,
          patch: {
            name,
            contact: artistDraft.contact.trim() || null,
            notes: artistDraft.notes.trim() || null
          }
        })
        pushToast(`画师「${name}」已保存。`)
      }
      resetArtistEditor()
    } catch (artistError) {
      const view = describeArchiveError(artistError)
      setError({ message: view.message, code: view.code })
    } finally {
      setBusy(false)
    }
  }

  const handleUpload = async (role: ArtworkMediaRole): Promise<void> => {
    if (!form) return
    setBusy(true)
    setError(null)
    try {
      const asset = await pickAndImportImage('artwork')
      if (!asset) return
      if (form.mode === 'create') {
        if (role === 'primary') {
          setForm((current) => (current ? { ...current, primaryMediaId: asset.id } : current))
          pushToast('主图已导入，保存稿件后会关联。')
        } else {
          setForm((current) =>
            current
              ? { ...current, attachmentMediaIds: [...current.attachmentMediaIds, asset.id] }
              : current
          )
          pushToast('附加图已导入，保存稿件后会关联。')
        }
      } else if (form.artworkId) {
        const existing = snapshot ? collectArtworkMedia(snapshot, form.artworkId) : []
        await attachArtworkMedia({
          artworkId: form.artworkId,
          mediaId: asset.id,
          role,
          sortOrder: role === 'primary' ? 0 : existing.length
        })
        pushToast(role === 'primary' ? '稿件主图已更新。' : '附加图已添加到稿件。')
      }
    } catch (uploadError) {
      const view = describeArchiveError(uploadError)
      setError({ message: view.message, code: view.code })
    } finally {
      setBusy(false)
    }
  }

  const handleDetach = async (artworkId: string, mediaId: string): Promise<void> => {
    setBusy(true)
    setError(null)
    try {
      await detachArtworkMedia({ artworkId, mediaId })
      if (detailMediaId === mediaId) setDetailMediaId(null)
      pushToast('图片已从稿件移除。')
    } catch (detachError) {
      const view = describeArchiveError(detachError)
      setError({ message: view.message, code: view.code })
    } finally {
      setBusy(false)
    }
  }

  const handleSubmit = async (): Promise<void> => {
    if (!form) return

    const title = form.title.trim()
    if (!title) {
      setError({ message: '稿件标题不能为空。' })
      return
    }

    const priceText = form.priceMinor.trim()
    let priceMinor: number | null = null
    if (priceText) {
      if (!/^\d+$/.test(priceText)) {
        setError({ message: '价格必须是非负整数（最小货币单位）。' })
        return
      }
      priceMinor = Number(priceText)
      if (!Number.isSafeInteger(priceMinor)) {
        setError({ message: '价格数值超出允许范围。' })
        return
      }
    }

    let currencyCode: string | null = null
    if (priceMinor !== null) {
      const code = form.currencyCode.trim().toUpperCase()
      if (!/^[A-Z]{3}$/.test(code)) {
        setError({ message: '币种必须是 3 位字母代码，例如 CNY。' })
        return
      }
      currencyCode = code
    }

    const baseFields = {
      title,
      artistId: form.artistId || null,
      dateDisplay: form.dateDisplay.trim(),
      priceMinor,
      currencyCode,
      licenseText: form.licenseText.trim() || null,
      commissionStatus: form.commissionStatus.trim() || null,
      notes: form.notes.trim() || null
    }

    setBusy(true)
    setError(null)
    try {
      if (form.mode === 'create') {
        const created = await createArtwork({
          ...baseFields,
          characterIds: form.characterIds,
          mediaIds: []
        })
        if (form.primaryMediaId) {
          await attachArtworkMedia({
            artworkId: created.id,
            mediaId: form.primaryMediaId,
            role: 'primary',
            sortOrder: 0
          })
        }
        for (const [index, mediaId] of form.attachmentMediaIds.entries()) {
          await attachArtworkMedia({
            artworkId: created.id,
            mediaId,
            role: 'attachment',
            sortOrder: index + 1
          })
        }
        setSelectedId(created.id)
        setDetailMediaId(form.primaryMediaId ?? form.attachmentMediaIds[0] ?? null)
        pushToast(`稿件「${title}」已创建。`)
      } else if (form.artworkId) {
        await updateArtwork({ artworkId: form.artworkId, patch: baseFields })
        setSelectedId(form.artworkId)
        pushToast(`稿件「${title}」已保存。`)
      }
      closeForm()
    } catch (saveError) {
      const view = describeArchiveError(saveError)
      setError({ message: view.message, code: view.code })
    } finally {
      setBusy(false)
    }
  }

  const removeArtwork = async (artwork: Artwork): Promise<void> => {
    if (!window.confirm(`确定要删除稿件「${artwork.title}」吗？此操作会软删除稿件。`)) return
    setBusy(true)
    setError(null)
    try {
      await deleteArtwork(artwork.id)
      if (selectedId === artwork.id) {
        setSelectedId(null)
        setDetailMediaId(null)
      }
      if (form?.artworkId === artwork.id) closeForm()
      pushToast(`稿件「${artwork.title}」已删除。`)
    } catch (deleteError) {
      const view = describeArchiveError(deleteError)
      setError({ message: view.message, code: view.code })
    } finally {
      setBusy(false)
    }
  }

  const toggleCharacter = (id: string): void => {
    setForm((current) => {
      if (!current) return current
      const has = current.characterIds.includes(id)
      return {
        ...current,
        characterIds: has
          ? current.characterIds.filter((item) => item !== id)
          : [...current.characterIds, id]
      }
    })
  }

  return (
    <section className="profile-section" aria-label="稿件">
      <header className="profile-section__head">
        <h2 className="profile-section__title">
          稿件
          <span className="badge">{artworks.length}</span>
        </h2>
        <div className="profile-section__tools">
          <span className="profile-section__hint">横向条带 · 左右滚动查看更多</span>
          {editing ? (
            <button type="button" className="btn btn--sm" onClick={openCreate} disabled={busy}>
              新建稿件
            </button>
          ) : null}
        </div>
      </header>

      {error ? (
        <p className="create-form__error" role="alert">
          {error.message}
          {error.code ? <span className="error-code">（{error.code}）</span> : null}
        </p>
      ) : null}

      {editing && form ? (
        <div
          className="panel archive-form"
          aria-label={form.mode === 'create' ? '新建稿件' : '编辑稿件'}
        >
          <h3 className="panel__title">{form.mode === 'create' ? '新建稿件' : '编辑稿件'}</h3>
          <div className="archive-form__grid">
            <label className="field">
              <span className="field__label">标题（必填）</span>
              <input
                className="input"
                value={form.title}
                onChange={(event) =>
                  setForm((current) =>
                    current ? { ...current, title: event.target.value } : current
                  )
                }
                maxLength={160}
                disabled={busy}
              />
            </label>
            <label className="field">
              <span className="field__label">日期</span>
              <input
                className="input"
                value={form.dateDisplay}
                onChange={(event) =>
                  setForm((current) =>
                    current ? { ...current, dateDisplay: event.target.value } : current
                  )
                }
                placeholder="自由文本，例如 2026-06-08"
                maxLength={80}
                disabled={busy}
              />
            </label>
            <label className="field">
              <span className="field__label">画师</span>
              <select
                className="select"
                value={form.artistId}
                onChange={(event) =>
                  setForm((current) =>
                    current ? { ...current, artistId: event.target.value } : current
                  )
                }
                disabled={busy}
              >
                <option value="">未指定画师</option>
                {artists.map((artist) => (
                  <option key={artist.id} value={artist.id}>
                    {artist.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="field archive-form__artist-actions">
              <span className="field__label">画师管理</span>
              <div className="archive-form__inline-actions">
                <button
                  type="button"
                  className="btn btn--sm"
                  onClick={openArtistCreate}
                  disabled={busy}
                >
                  新建画师
                </button>
                <button
                  type="button"
                  className="btn btn--sm"
                  onClick={openArtistEdit}
                  disabled={busy || !form.artistId}
                >
                  编辑画师
                </button>
              </div>
            </div>
            <label className="field">
              <span className="field__label">约稿状态</span>
              <input
                className="input"
                value={form.commissionStatus}
                onChange={(event) =>
                  setForm((current) =>
                    current ? { ...current, commissionStatus: event.target.value } : current
                  )
                }
                placeholder="例如：已完成 / 草稿"
                maxLength={120}
                disabled={busy}
              />
            </label>
            <label className="field">
              <span className="field__label">价格（最小货币单位，整数）</span>
              <input
                className="input"
                inputMode="numeric"
                value={form.priceMinor}
                onChange={(event) =>
                  setForm((current) =>
                    current ? { ...current, priceMinor: event.target.value } : current
                  )
                }
                placeholder="例如 48000 表示 480.00"
                disabled={busy}
              />
            </label>
            <label className="field">
              <span className="field__label">币种</span>
              <input
                className="input"
                value={form.currencyCode}
                onChange={(event) =>
                  setForm((current) =>
                    current ? { ...current, currencyCode: event.target.value } : current
                  )
                }
                placeholder="CNY"
                maxLength={3}
                disabled={busy}
              />
            </label>
            <label className="field archive-form__full">
              <span className="field__label">授权说明</span>
              <textarea
                className="textarea"
                rows={2}
                value={form.licenseText}
                onChange={(event) =>
                  setForm((current) =>
                    current ? { ...current, licenseText: event.target.value } : current
                  )
                }
                maxLength={2000}
                disabled={busy}
              />
            </label>
            <label className="field archive-form__full">
              <span className="field__label">备注</span>
              <textarea
                className="textarea"
                rows={2}
                value={form.notes}
                onChange={(event) =>
                  setForm((current) =>
                    current ? { ...current, notes: event.target.value } : current
                  )
                }
                maxLength={4000}
                disabled={busy}
              />
            </label>
          </div>

          {form.mode === 'create' ? (
            <div className="archive-form__media">
              <span className="field__label">关联角色</span>
              <div className="archive-check-row">
                {characters.map((character) => (
                  <label className="archive-check" key={character.id}>
                    <input
                      type="checkbox"
                      checked={form.characterIds.includes(character.id)}
                      onChange={() => toggleCharacter(character.id)}
                      disabled={busy}
                    />
                    <span>{character.name}</span>
                  </label>
                ))}
              </div>
            </div>
          ) : (
            <div className="archive-form__media">
              <span className="field__label">关联角色</span>
              <p className="field__hint">
                {formCharacterNames.length > 0 ? formCharacterNames.join('、') : '未关联角色'}
                （关联角色在创建稿件时确定，当前版本不支持修改）
              </p>
            </div>
          )}

          {artistMode !== 'none' ? (
            <div className="archive-form__subpanel" aria-label="画师编辑">
              <h4 className="panel__title">{artistMode === 'create' ? '新建画师' : '编辑画师'}</h4>
              <div className="archive-form__grid">
                <label className="field">
                  <span className="field__label">画师名称（必填）</span>
                  <input
                    className="input"
                    value={artistDraft.name}
                    onChange={(event) =>
                      setArtistDraft((current) => ({ ...current, name: event.target.value }))
                    }
                    maxLength={120}
                    disabled={busy}
                  />
                </label>
                <label className="field">
                  <span className="field__label">联系方式</span>
                  <input
                    className="input"
                    value={artistDraft.contact}
                    onChange={(event) =>
                      setArtistDraft((current) => ({ ...current, contact: event.target.value }))
                    }
                    maxLength={240}
                    disabled={busy}
                  />
                </label>
                <label className="field archive-form__full">
                  <span className="field__label">画师备注</span>
                  <textarea
                    className="textarea"
                    rows={2}
                    value={artistDraft.notes}
                    onChange={(event) =>
                      setArtistDraft((current) => ({ ...current, notes: event.target.value }))
                    }
                    maxLength={4000}
                    disabled={busy}
                  />
                </label>
              </div>
              <div className="panel__actions">
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={resetArtistEditor}
                  disabled={busy}
                >
                  取消画师编辑
                </button>
                <button
                  type="button"
                  className="btn btn--primary btn--sm"
                  onClick={() => void handleArtistSubmit()}
                  disabled={busy}
                >
                  {busy ? '保存中…' : artistMode === 'create' ? '创建画师' : '保存画师'}
                </button>
              </div>
            </div>
          ) : null}

          <div className="archive-form__media">
            <div className="archive-form__media-head">
              <span className="field__label">稿件图片</span>
              <span className="field__hint">
                主图使用 role: primary；附加图使用 attachment；第一张主图必须显式指定。
              </span>
            </div>
            <div className="archive-media-row">
              {formExistingMedia.map((media) => (
                <div className="archive-media-tile" key={media.mediaId}>
                  <MediaImage
                    mediaId={media.mediaId}
                    variant="thumbnail"
                    fit="contain"
                    alt="稿件图片"
                  />
                  <span className="archive-media-tile__role">
                    {media.role === 'primary' ? '主图' : '附加图'}
                  </span>
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={() =>
                      form.artworkId && void handleDetach(form.artworkId, media.mediaId)
                    }
                    disabled={busy}
                  >
                    移除图片
                  </button>
                </div>
              ))}
              {form.primaryMediaId ? (
                <div className="archive-media-tile">
                  <MediaImage
                    mediaId={form.primaryMediaId}
                    variant="thumbnail"
                    fit="contain"
                    alt="待关联主图"
                  />
                  <span className="archive-media-tile__role">主图（待关联）</span>
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={() =>
                      setForm((current) =>
                        current ? { ...current, primaryMediaId: null } : current
                      )
                    }
                    disabled={busy}
                  >
                    移除
                  </button>
                </div>
              ) : null}
              {form.attachmentMediaIds.map((mediaId) => (
                <div className="archive-media-tile" key={mediaId}>
                  <MediaImage
                    mediaId={mediaId}
                    variant="thumbnail"
                    fit="contain"
                    alt="待关联附加图"
                  />
                  <span className="archive-media-tile__role">附加图（待关联）</span>
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={() =>
                      setForm((current) =>
                        current
                          ? {
                              ...current,
                              attachmentMediaIds: current.attachmentMediaIds.filter(
                                (id) => id !== mediaId
                              )
                            }
                          : current
                      )
                    }
                    disabled={busy}
                  >
                    移除
                  </button>
                </div>
              ))}
              {formExistingMedia.length === 0 &&
              !form.primaryMediaId &&
              form.attachmentMediaIds.length === 0 ? (
                <p className="field__hint">还没有稿件图片。</p>
              ) : null}
            </div>
            <div className="panel__actions panel__actions--start">
              <button
                type="button"
                className="btn btn--sm"
                onClick={() => void handleUpload('primary')}
                disabled={busy || (form.mode === 'edit' && hasExistingPrimary)}
                title={
                  form.mode === 'edit' && hasExistingPrimary
                    ? '已有主图，请先移除旧主图再上传'
                    : undefined
                }
              >
                上传主图
              </button>
              <button
                type="button"
                className="btn btn--sm"
                onClick={() => void handleUpload('attachment')}
                disabled={busy}
              >
                上传附加图
              </button>
            </div>
          </div>

          <div className="panel__actions">
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={closeForm}
              disabled={busy}
            >
              取消
            </button>
            <button
              type="button"
              className="btn btn--primary btn--sm"
              onClick={() => void handleSubmit()}
              disabled={busy}
            >
              {busy ? '保存中…' : form.mode === 'create' ? '创建稿件' : '保存稿件'}
            </button>
          </div>
        </div>
      ) : null}

      <div className="strip scroll-x" tabIndex={0} aria-label="稿件条带">
        {artworks.length === 0 ? (
          <div className="strip__card strip__card--quiet">
            <span>
              {editing ? '点击“新建稿件”添加第一张画面。' : '还没有与这个角色相关的画面。'}
            </span>
          </div>
        ) : (
          artworks.map((artwork) => {
            const primary = snapshot ? primaryArtworkMedia(snapshot, artwork.id) : null
            return (
              <div className="strip__item strip__item--artwork" key={artwork.id}>
                <button
                  type="button"
                  className="strip__card artwork-card"
                  onClick={() => {
                    setSelectedId(artwork.id)
                    setDetailMediaId(primary?.mediaId ?? null)
                  }}
                >
                  <span className="artwork-card__thumb">
                    <MediaImage
                      mediaId={primary?.mediaId}
                      variant="thumbnail"
                      fit="contain"
                      alt={artwork.title}
                      placeholder="暂无图片"
                    />
                  </span>
                  <span className="strip__card-title">{artwork.title}</span>
                  <span className="strip__card-meta">
                    {artwork.dateDisplay || '日期未记录'} ·{' '}
                    {findArtistName(snapshot, artwork.artistId)}
                  </span>
                  {artwork.commissionStatus ? (
                    <span className="strip__card-meta">{artwork.commissionStatus}</span>
                  ) : null}
                </button>
                {editing ? (
                  <div className="strip__actions">
                    <button
                      type="button"
                      className="btn btn--sm"
                      onClick={() => openEdit(artwork)}
                      disabled={busy}
                    >
                      编辑
                    </button>
                    <button
                      type="button"
                      className="btn btn--sm"
                      onClick={() => void removeArtwork(artwork)}
                      disabled={busy}
                      aria-label={`删除 ${artwork.title}`}
                    >
                      删除
                    </button>
                  </div>
                ) : null}
              </div>
            )
          })
        )}
      </div>

      {selectedArtwork && !form ? (
        <article className="panel archive-detail" aria-label="稿件详情">
          <header className="archive-detail__head">
            <div>
              <p className="archive-detail__eyebrow">稿件详情</p>
              <h3 className="archive-detail__title">{selectedArtwork.title}</h3>
            </div>
            <div className="archive-detail__head-actions">
              {editing ? (
                <>
                  <button
                    type="button"
                    className="btn btn--sm"
                    onClick={() => openEdit(selectedArtwork)}
                    disabled={busy}
                  >
                    编辑稿件
                  </button>
                  <button
                    type="button"
                    className="btn btn--sm"
                    onClick={() => void removeArtwork(selectedArtwork)}
                    disabled={busy}
                  >
                    删除稿件
                  </button>
                </>
              ) : null}
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => {
                  setSelectedId(null)
                  setDetailMediaId(null)
                }}
              >
                关闭
              </button>
            </div>
          </header>

          <div
            className={
              detailPortrait
                ? 'archive-detail__body archive-detail__body--portrait'
                : 'archive-detail__body'
            }
          >
            <div className="archive-detail__visual">
              <div className="archive-detail__large-media">
                {activeDetailMedia ? (
                  <MediaImage
                    mediaId={activeDetailMedia.mediaId}
                    variant="display"
                    fit="contain"
                    onNaturalSize={handleDetailNaturalSize}
                    alt={`${selectedArtwork.title} 大图`}
                  />
                ) : (
                  <div className="media-image media-image--empty">暂无授权图片（占位卡片）</div>
                )}
              </div>

              {selectedMedia.length > 1 ? (
                <div className="archive-media-row archive-detail__thumbs">
                  {selectedMedia.map((media) => (
                    <button
                      type="button"
                      className={
                        activeDetailMedia?.mediaId === media.mediaId
                          ? 'archive-media-thumb archive-media-thumb--active'
                          : 'archive-media-thumb'
                      }
                      key={media.mediaId}
                      onClick={() => setDetailMediaId(media.mediaId)}
                      aria-label={`查看${media.role === 'primary' ? '主图' : '附加图'}`}
                    >
                      <MediaImage
                        mediaId={media.mediaId}
                        variant="thumbnail"
                        fit="contain"
                        alt="稿件缩略图"
                      />
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="archive-detail__info">
              <dl className="archive-detail__meta">
                <div>
                  <dt>画师</dt>
                  <dd>{findArtistName(snapshot, selectedArtwork.artistId)}</dd>
                </div>
                <div>
                  <dt>日期</dt>
                  <dd>{selectedArtwork.dateDisplay || '未记录'}</dd>
                </div>
                <div>
                  <dt>约稿状态</dt>
                  <dd>{selectedArtwork.commissionStatus || '未记录'}</dd>
                </div>
                <div>
                  <dt>价格</dt>
                  <dd>
                    {formatArtworkPrice(selectedArtwork.priceMinor, selectedArtwork.currencyCode)}
                  </dd>
                </div>
                <div>
                  <dt>关联角色</dt>
                  <dd>
                    {selectedCharacterNames.length > 0
                      ? selectedCharacterNames.join('、')
                      : '未关联角色'}
                  </dd>
                </div>
              </dl>
              <div className="archive-detail__text-block">
                <h4 className="archive-detail__label">授权说明</h4>
                <p className="archive-detail__text">{selectedArtwork.licenseText || '未记录'}</p>
              </div>
              <div className="archive-detail__text-block">
                <h4 className="archive-detail__label">备注</h4>
                <p className="archive-detail__text">{selectedArtwork.notes || '未记录'}</p>
              </div>
            </div>
          </div>
        </article>
      ) : null}
    </section>
  )
}
