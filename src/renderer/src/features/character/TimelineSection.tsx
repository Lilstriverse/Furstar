import { useState } from 'react'
import {
  TIME_KIND_VALUES,
  type Place,
  type StoryDocument,
  type TimelineEvent,
  type TimelineTimeKind
} from '@shared/contracts'
import { collectTimelineMedia, getPlaceDisplayName } from '@renderer/data/archive-view'
import { useArchiveSnapshot } from '@renderer/data/use-archive-data'
import { useArchiveStore } from '@renderer/data/archive-store'
import { pickAndImportImage } from '@renderer/data/ipc/furstar-services'
import { describeArchiveError } from '@renderer/data/ipc/furstar-client'
import { useAppUiStore } from '@renderer/ui/app-ui-store'
import { MediaImage } from '@renderer/components/MediaImage'

interface TimelineSectionProps {
  characterId: string
  events: TimelineEvent[]
  stories: StoryDocument[]
  editing: boolean
}

const TIME_KIND_LABELS: Readonly<Record<TimelineTimeKind, string>> = {
  exact: '精确时间',
  approximate: '约略时间',
  unknown: '时间未知'
}

interface TimelineFormState {
  mode: 'create' | 'edit'
  eventId: string | null
  title: string
  description: string
  timeDisplay: string
  timeKind: TimelineTimeKind
  placeId: string
  storyDocumentId: string
  pendingMediaIds: string[]
}

interface ErrorView {
  message: string
  code?: string
}

function findPlace(places: readonly Place[], placeId: string | null): Place | null {
  if (!placeId) return null
  return places.find((place) => place.id === placeId) ?? null
}

export function TimelineSection({
  characterId,
  events,
  stories,
  editing
}: TimelineSectionProps): React.JSX.Element {
  const snapshot = useArchiveSnapshot()
  const createTimelineEvent = useArchiveStore((state) => state.createTimelineEvent)
  const updateTimelineEvent = useArchiveStore((state) => state.updateTimelineEvent)
  const reorderTimelineEvents = useArchiveStore((state) => state.reorderTimelineEvents)
  const deleteTimelineEvent = useArchiveStore((state) => state.deleteTimelineEvent)
  const attachTimelineMedia = useArchiveStore((state) => state.attachTimelineMedia)
  const detachTimelineMedia = useArchiveStore((state) => state.detachTimelineMedia)
  const pushToast = useAppUiStore((state) => state.pushToast)

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [form, setForm] = useState<TimelineFormState | null>(null)
  const [error, setError] = useState<ErrorView | null>(null)
  const [busy, setBusy] = useState(false)

  const activeStoryIds = new Set(stories.map((story) => story.id))
  const places = snapshot?.places ?? []
  const placeIds = new Set(places.map((place) => place.id))
  const selectedEvent = events.find((event) => event.id === selectedId) ?? null

  const openCreate = (): void => {
    setError(null)
    setForm({
      mode: 'create',
      eventId: null,
      title: '',
      description: '',
      timeDisplay: '',
      timeKind: 'unknown',
      placeId: '',
      storyDocumentId: '',
      pendingMediaIds: []
    })
  }

  const openEdit = (event: TimelineEvent): void => {
    setError(null)
    setForm({
      mode: 'edit',
      eventId: event.id,
      title: event.title,
      description: event.description,
      timeDisplay: event.timeDisplay,
      timeKind: event.timeKind,
      placeId: event.placeId ?? '',
      storyDocumentId: event.storyDocumentId ?? '',
      pendingMediaIds: []
    })
  }

  const storyLabel = (storyDocumentId: string | null): string => {
    if (!storyDocumentId) return '未关联故事'
    const story = stories.find((item) => item.id === storyDocumentId)
    return story ? story.title : '关联故事不可用'
  }

  const placeLabel = (placeId: string | null): string => {
    if (!placeId) return '未关联地点'
    const place = findPlace(places, placeId)
    return place ? getPlaceDisplayName(place) : '地点不可用'
  }

  const handleUpload = async (): Promise<void> => {
    if (!form) return
    setBusy(true)
    setError(null)
    try {
      const asset = await pickAndImportImage('timeline')
      if (!asset) return
      if (form.mode === 'create') {
        setForm((current) =>
          current
            ? { ...current, pendingMediaIds: [...current.pendingMediaIds, asset.id] }
            : current
        )
        pushToast('图片已导入，保存事件后会关联到生命线。')
      } else if (form.eventId) {
        const existing = snapshot ? collectTimelineMedia(snapshot, form.eventId) : []
        await attachTimelineMedia({
          eventId: form.eventId,
          mediaId: asset.id,
          sortOrder: existing.length
        })
        pushToast('图片已添加到生命线事件。')
      }
    } catch (uploadError) {
      const view = describeArchiveError(uploadError)
      setError({ message: view.message, code: view.code })
    } finally {
      setBusy(false)
    }
  }

  const handleDetach = async (eventId: string, mediaId: string): Promise<void> => {
    setBusy(true)
    setError(null)
    try {
      await detachTimelineMedia({ eventId, mediaId })
      pushToast('图片已从生命线事件移除。')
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
      setError({ message: '生命线事件标题不能为空。' })
      return
    }

    setBusy(true)
    setError(null)
    try {
      if (form.mode === 'create') {
        const created = await createTimelineEvent({
          characterId,
          title,
          description: form.description.trim(),
          timeDisplay: form.timeDisplay.trim(),
          timeKind: form.timeKind,
          placeId: form.placeId || null,
          storyDocumentId: form.storyDocumentId || null
        })
        for (const [index, mediaId] of form.pendingMediaIds.entries()) {
          await attachTimelineMedia({ eventId: created.id, mediaId, sortOrder: index })
        }
        setSelectedId(created.id)
        pushToast(`生命线事件「${title}」已创建。`)
      } else if (form.eventId) {
        const original = events.find((event) => event.id === form.eventId)
        if (!original) throw new Error('没有找到对应的生命线事件。')

        const patch = {
          title,
          description: form.description.trim(),
          timeDisplay: form.timeDisplay.trim(),
          timeKind: form.timeKind
        } as {
          title: string
          description: string
          timeDisplay: string
          timeKind: TimelineTimeKind
          placeId?: string | null
          storyDocumentId?: string | null
        }

        const originalPlace = original.placeId ?? null
        const selectedPlace = form.placeId || null
        const placeUnavailableUnchanged =
          selectedPlace === originalPlace && selectedPlace !== null && !placeIds.has(selectedPlace)
        if (!placeUnavailableUnchanged) patch.placeId = selectedPlace

        const originalStory = original.storyDocumentId ?? null
        const selectedStory = form.storyDocumentId || null
        const storyUnavailableUnchanged =
          selectedStory === originalStory &&
          selectedStory !== null &&
          !activeStoryIds.has(selectedStory)
        if (!storyUnavailableUnchanged) patch.storyDocumentId = selectedStory

        await updateTimelineEvent({ eventId: form.eventId, patch })
        setSelectedId(form.eventId)
        pushToast(`生命线事件「${title}」已保存。`)
      }
      setForm(null)
    } catch (saveError) {
      const view = describeArchiveError(saveError)
      setError({ message: view.message, code: view.code })
    } finally {
      setBusy(false)
    }
  }

  const moveEvent = async (index: number, direction: -1 | 1): Promise<void> => {
    const target = index + direction
    if (target < 0 || target >= events.length) return
    const orderedIds = events.map((event) => event.id)
    const currentId = orderedIds[index]
    const targetId = orderedIds[target]
    if (!currentId || !targetId) return
    orderedIds[index] = targetId
    orderedIds[target] = currentId

    setBusy(true)
    setError(null)
    try {
      await reorderTimelineEvents(characterId, orderedIds)
      pushToast('生命线顺序已更新。')
    } catch (reorderError) {
      const view = describeArchiveError(reorderError)
      setError({ message: view.message, code: view.code })
    } finally {
      setBusy(false)
    }
  }

  const removeEvent = async (event: TimelineEvent): Promise<void> => {
    if (!window.confirm(`确定要删除生命线事件「${event.title}」吗？`)) return

    setBusy(true)
    setError(null)
    try {
      await deleteTimelineEvent(event.id)
      if (selectedId === event.id) setSelectedId(null)
      pushToast(`生命线事件「${event.title}」已删除。`)
    } catch (deleteError) {
      const view = describeArchiveError(deleteError)
      setError({ message: view.message, code: view.code })
    } finally {
      setBusy(false)
    }
  }

  const formExistingMedia =
    form?.mode === 'edit' && form.eventId && snapshot
      ? collectTimelineMedia(snapshot, form.eventId)
      : []
  const selectedMedia =
    selectedEvent && snapshot ? collectTimelineMedia(snapshot, selectedEvent.id) : []

  return (
    <section className="profile-section" aria-label="生命线">
      <header className="profile-section__head">
        <h2 className="profile-section__title">
          生命线
          <span className="badge">{events.length}</span>
        </h2>
        <div className="profile-section__tools">
          <span className="profile-section__hint">横向时间轴 · 左右滚动查看更多</span>
          {editing ? (
            <button type="button" className="btn btn--sm" onClick={openCreate} disabled={busy}>
              新建事件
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
          aria-label={form.mode === 'create' ? '新建生命线事件' : '编辑生命线事件'}
        >
          <h3 className="panel__title">
            {form.mode === 'create' ? '新建生命线事件' : '编辑生命线事件'}
          </h3>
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
              <span className="field__label">显示时间</span>
              <input
                className="input"
                value={form.timeDisplay}
                onChange={(event) =>
                  setForm((current) =>
                    current ? { ...current, timeDisplay: event.target.value } : current
                  )
                }
                placeholder="可自由书写，例如：星历 240 年"
                maxLength={120}
                disabled={busy}
              />
            </label>
            <label className="field">
              <span className="field__label">时间类型</span>
              <select
                className="select"
                value={form.timeKind}
                onChange={(event) =>
                  setForm((current) =>
                    current
                      ? { ...current, timeKind: event.target.value as TimelineTimeKind }
                      : current
                  )
                }
                disabled={busy}
              >
                {TIME_KIND_VALUES.map((kind) => (
                  <option key={kind} value={kind}>
                    {TIME_KIND_LABELS[kind]}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span className="field__label">关联地点</span>
              <select
                className="select"
                value={form.placeId}
                onChange={(event) =>
                  setForm((current) =>
                    current ? { ...current, placeId: event.target.value } : current
                  )
                }
                disabled={busy}
              >
                <option value="">未关联地点</option>
                {form.placeId && !placeIds.has(form.placeId) ? (
                  <option value={form.placeId}>地点不可用（保留原值）</option>
                ) : null}
                {places.map((place) => (
                  <option key={place.id} value={place.id}>
                    {getPlaceDisplayName(place)}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span className="field__label">关联故事</span>
              <select
                className="select"
                value={form.storyDocumentId}
                onChange={(event) =>
                  setForm((current) =>
                    current ? { ...current, storyDocumentId: event.target.value } : current
                  )
                }
                disabled={busy}
              >
                <option value="">未关联故事</option>
                {form.storyDocumentId && !activeStoryIds.has(form.storyDocumentId) ? (
                  <option value={form.storyDocumentId}>关联故事不可用（保留原值）</option>
                ) : null}
                {stories.map((story) => (
                  <option key={story.id} value={story.id}>
                    {story.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="field archive-form__full">
              <span className="field__label">描述</span>
              <textarea
                className="textarea"
                rows={3}
                value={form.description}
                onChange={(event) =>
                  setForm((current) =>
                    current ? { ...current, description: event.target.value } : current
                  )
                }
                maxLength={8000}
                disabled={busy}
              />
            </label>
          </div>

          <div className="archive-form__media">
            <div className="archive-form__media-head">
              <span className="field__label">事件图片</span>
              <span className="field__hint">选择图片 → 导入资料库 → 关联到事件</span>
            </div>
            {formExistingMedia.length === 0 && form.pendingMediaIds.length === 0 ? (
              <p className="field__hint">还没有事件图片。</p>
            ) : (
              <div className="archive-media-row">
                {formExistingMedia.map((media) => (
                  <div className="archive-media-tile" key={media.mediaId}>
                    <MediaImage
                      mediaId={media.mediaId}
                      variant="thumbnail"
                      fit="contain"
                      alt="生命线事件图片"
                    />
                    <button
                      type="button"
                      className="btn btn--ghost btn--sm"
                      onClick={() => form.eventId && void handleDetach(form.eventId, media.mediaId)}
                      disabled={busy}
                    >
                      移除图片
                    </button>
                  </div>
                ))}
                {form.pendingMediaIds.map((mediaId) => (
                  <div className="archive-media-tile" key={mediaId}>
                    <MediaImage
                      mediaId={mediaId}
                      variant="thumbnail"
                      fit="contain"
                      alt="待关联的生命线图片"
                    />
                    <button
                      type="button"
                      className="btn btn--ghost btn--sm"
                      onClick={() =>
                        setForm((current) =>
                          current
                            ? {
                                ...current,
                                pendingMediaIds: current.pendingMediaIds.filter(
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
              </div>
            )}
            <div className="panel__actions panel__actions--start">
              <button
                type="button"
                className="btn btn--sm"
                onClick={() => void handleUpload()}
                disabled={busy}
              >
                {busy ? '处理中…' : '上传图片'}
              </button>
            </div>
          </div>

          <div className="panel__actions">
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => {
                setForm(null)
                setError(null)
              }}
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
              {busy ? '保存中…' : form.mode === 'create' ? '创建事件' : '保存事件'}
            </button>
          </div>
        </div>
      ) : null}

      <div className="strip scroll-x" tabIndex={0} aria-label="生命线条带">
        {events.length === 0 ? (
          <div className="strip__card strip__card--quiet">
            <span>
              {editing ? '点击“新建事件”记录第一个重要时刻。' : '从一个重要时刻开始记录。'}
            </span>
          </div>
        ) : (
          events.map((event, index) => {
            const media = snapshot ? collectTimelineMedia(snapshot, event.id) : []
            return (
              <div className="strip__item strip__item--timeline" key={event.id}>
                <button
                  type="button"
                  className={
                    media.length > 0
                      ? 'strip__card timeline-card timeline-card--media'
                      : 'strip__card timeline-card'
                  }
                  onClick={() => {
                    if (editing) openEdit(event)
                    else setSelectedId(event.id)
                  }}
                >
                  <span className="timeline-card__dot" aria-hidden="true" />
                  <span className="strip__card-meta">
                    {event.timeDisplay || '时间未记录'} · {TIME_KIND_LABELS[event.timeKind]}
                  </span>
                  <span className="strip__card-title">{event.title}</span>
                  <span className="strip__card-text">{event.description}</span>
                  <span className="strip__card-meta">
                    {placeLabel(event.placeId)} · {storyLabel(event.storyDocumentId)}
                  </span>
                  {media.length > 0 ? (
                    <span className="timeline-card__media">
                      {media.slice(0, 2).map((item) => (
                        <span className="timeline-card__thumb" key={item.mediaId}>
                          <MediaImage
                            mediaId={item.mediaId}
                            variant="thumbnail"
                            fit="contain"
                            alt="事件图片"
                          />
                        </span>
                      ))}
                      {media.length > 2 ? (
                        <span className="timeline-card__more">+{media.length - 2}</span>
                      ) : null}
                    </span>
                  ) : null}
                </button>
                {editing ? (
                  <div className="strip__actions">
                    <button
                      type="button"
                      className="btn btn--sm"
                      onClick={() => openEdit(event)}
                      disabled={busy}
                    >
                      编辑
                    </button>
                    <button
                      type="button"
                      className="btn btn--sm"
                      onClick={() => void moveEvent(index, -1)}
                      disabled={busy || index === 0}
                      aria-label={`上移 ${event.title}`}
                    >
                      上移
                    </button>
                    <button
                      type="button"
                      className="btn btn--sm"
                      onClick={() => void moveEvent(index, 1)}
                      disabled={busy || index === events.length - 1}
                      aria-label={`下移 ${event.title}`}
                    >
                      下移
                    </button>
                    <button
                      type="button"
                      className="btn btn--sm"
                      onClick={() => void removeEvent(event)}
                      disabled={busy}
                      aria-label={`删除 ${event.title}`}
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

      {selectedEvent && !form ? (
        <article className="panel archive-detail" aria-label="生命线事件详情">
          <header className="archive-detail__head">
            <div>
              <p className="archive-detail__eyebrow">
                {selectedEvent.timeDisplay || '时间未记录'} ·{' '}
                {TIME_KIND_LABELS[selectedEvent.timeKind]}
              </p>
              <h3 className="archive-detail__title">{selectedEvent.title}</h3>
            </div>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => setSelectedId(null)}
            >
              关闭
            </button>
          </header>
          <p className="archive-detail__text">{selectedEvent.description || '（没有描述）'}</p>
          <dl className="archive-detail__meta">
            <div>
              <dt>关联地点</dt>
              <dd>{placeLabel(selectedEvent.placeId)}</dd>
            </div>
            <div>
              <dt>关联故事</dt>
              <dd>{storyLabel(selectedEvent.storyDocumentId)}</dd>
            </div>
          </dl>
          {selectedMedia.length > 0 ? (
            <div className="archive-detail__media-grid">
              {selectedMedia.map((media) => (
                <figure className="archive-detail__media" key={media.mediaId}>
                  <MediaImage
                    mediaId={media.mediaId}
                    variant="display"
                    fit="contain"
                    alt="生命线事件图片"
                  />
                </figure>
              ))}
            </div>
          ) : null}
          {editing ? (
            <div className="panel__actions">
              <button type="button" className="btn btn--sm" onClick={() => openEdit(selectedEvent)}>
                编辑这个事件
              </button>
            </div>
          ) : null}
        </article>
      ) : null}
    </section>
  )
}
