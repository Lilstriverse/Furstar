import { useState } from 'react'
import type { StoryDocument } from '@shared/contracts'
import { plainTextFromContentJson } from '@renderer/data/archive-view'
import { useArchiveStore } from '@renderer/data/archive-store'
import { describeArchiveError } from '@renderer/data/ipc/furstar-client'
import { useAppUiStore } from '@renderer/ui/app-ui-store'
import { normalizeStoryContentJson, validateStoryContentJson } from './story-content'

interface StorySectionProps {
  characterId: string
  stories: StoryDocument[]
  editing: boolean
}

interface StoryFormState {
  mode: 'create' | 'edit'
  documentId: string | null
  title: string
  stageLabel: string
  contentJson: string
}

interface ErrorView {
  message: string
  code?: string
}

export function StorySection({
  characterId,
  stories,
  editing
}: StorySectionProps): React.JSX.Element {
  const createStory = useArchiveStore((state) => state.createStory)
  const updateStory = useArchiveStore((state) => state.updateStory)
  const reorderStories = useArchiveStore((state) => state.reorderStories)
  const deleteStory = useArchiveStore((state) => state.deleteStory)
  const pushToast = useAppUiStore((state) => state.pushToast)

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [form, setForm] = useState<StoryFormState | null>(null)
  const [error, setError] = useState<ErrorView | null>(null)
  const [busy, setBusy] = useState(false)

  const selectedStory = stories.find((story) => story.id === selectedId) ?? null

  const openCreate = (): void => {
    setError(null)
    setForm({
      mode: 'create',
      documentId: null,
      title: '',
      stageLabel: '',
      contentJson: '{"type":"doc","content":[]}'
    })
  }

  const openEdit = (story: StoryDocument): void => {
    setError(null)
    setForm({
      mode: 'edit',
      documentId: story.id,
      title: story.title,
      stageLabel: story.stageLabel ?? '',
      contentJson: story.contentJson
    })
  }

  const handleSubmit = async (): Promise<void> => {
    if (!form) return

    const title = form.title.trim()
    if (!title) {
      setError({ message: '故事标题不能为空。' })
      return
    }

    const contentJson = normalizeStoryContentJson(form.contentJson)
    const contentIssue = validateStoryContentJson(contentJson)
    if (contentIssue) {
      setError({ message: contentIssue })
      return
    }

    setBusy(true)
    setError(null)
    try {
      if (form.mode === 'create') {
        const created = await createStory({
          characterId,
          title,
          stageLabel: form.stageLabel.trim() || null,
          contentJson
        })
        setSelectedId(created.id)
        pushToast(`故事阶段「${title}」已创建。`)
      } else if (form.documentId) {
        await updateStory({
          documentId: form.documentId,
          patch: {
            title,
            stageLabel: form.stageLabel.trim() || null,
            contentJson
          }
        })
        setSelectedId(form.documentId)
        pushToast(`故事阶段「${title}」已保存。`)
      }
      setForm(null)
    } catch (saveError) {
      const view = describeArchiveError(saveError)
      setError({ message: view.message, code: view.code })
    } finally {
      setBusy(false)
    }
  }

  const moveStory = async (index: number, direction: -1 | 1): Promise<void> => {
    const target = index + direction
    if (target < 0 || target >= stories.length) return
    const orderedIds = stories.map((story) => story.id)
    const currentId = orderedIds[index]
    const targetId = orderedIds[target]
    if (!currentId || !targetId) return
    orderedIds[index] = targetId
    orderedIds[target] = currentId

    setBusy(true)
    setError(null)
    try {
      await reorderStories(characterId, orderedIds)
      pushToast('故事阶段顺序已更新。')
    } catch (reorderError) {
      const view = describeArchiveError(reorderError)
      setError({ message: view.message, code: view.code })
    } finally {
      setBusy(false)
    }
  }

  const removeStory = async (story: StoryDocument): Promise<void> => {
    if (
      !window.confirm(
        `确定要删除故事「${story.title}」吗？相关生命线事件会保留，但会显示关联故事不可用。`
      )
    ) {
      return
    }

    setBusy(true)
    setError(null)
    try {
      await deleteStory(story.id)
      if (selectedId === story.id) setSelectedId(null)
      pushToast(`故事阶段「${story.title}」已删除。`)
    } catch (deleteError) {
      const view = describeArchiveError(deleteError)
      setError({ message: view.message, code: view.code })
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="profile-section" aria-label="故事">
      <header className="profile-section__head">
        <h2 className="profile-section__title">
          故事
          <span className="badge">{stories.length}</span>
        </h2>
        <div className="profile-section__tools">
          <span className="profile-section__hint">按阶段横向排列 · 左右滚动查看更多</span>
          {editing ? (
            <button type="button" className="btn btn--sm" onClick={openCreate} disabled={busy}>
              新建 Part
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
          aria-label={form.mode === 'create' ? '新建故事阶段' : '编辑故事阶段'}
        >
          <h3 className="panel__title">
            {form.mode === 'create' ? '新建故事阶段' : '编辑故事阶段'}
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
              <span className="field__label">阶段</span>
              <input
                className="input"
                value={form.stageLabel}
                onChange={(event) =>
                  setForm((current) =>
                    current ? { ...current, stageLabel: event.target.value } : current
                  )
                }
                placeholder="例如：少年期 / 旅居期"
                maxLength={80}
                disabled={busy}
              />
            </label>
            <div className="field archive-form__full">
              <label className="field__label" htmlFor="story-content-json">
                受限 JSON 富文本内容
              </label>
              <textarea
                id="story-content-json"
                className="textarea"
                rows={7}
                value={form.contentJson}
                onChange={(event) =>
                  setForm((current) =>
                    current ? { ...current, contentJson: event.target.value } : current
                  )
                }
                spellCheck={false}
                disabled={busy}
              />
              <span className="field__hint">
                只接受受限 JSON 富文本（段落/标题/列表/引用）；不接受原始 HTML，不执行任何 HTML。
              </span>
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
              {busy ? '保存中…' : form.mode === 'create' ? '创建阶段' : '保存阶段'}
            </button>
          </div>
        </div>
      ) : null}

      <div className="strip scroll-x" tabIndex={0} aria-label="故事条带">
        {stories.length === 0 ? (
          <div className="strip__card strip__card--quiet">
            <span>
              {editing ? '点击“新建 Part”写下第一个故事阶段。' : '故事分段会在这里横向排列。'}
            </span>
          </div>
        ) : (
          stories.map((story, index) => {
            const text = plainTextFromContentJson(story.contentJson)
            return (
              <div className="strip__item strip__item--story" key={story.id}>
                <button
                  type="button"
                  className="strip__card story-card"
                  onClick={() => {
                    if (editing) openEdit(story)
                    else setSelectedId(story.id)
                  }}
                >
                  <span className="story-card__part">Part {index + 1}</span>
                  <span className="strip__card-title">{story.title}</span>
                  <span className="strip__card-meta">
                    {story.stageLabel ?? '未分阶段'} · {text.length} 字
                  </span>
                </button>
                {editing ? (
                  <div className="strip__actions">
                    <button
                      type="button"
                      className="btn btn--sm"
                      onClick={() => openEdit(story)}
                      disabled={busy}
                    >
                      编辑
                    </button>
                    <button
                      type="button"
                      className="btn btn--sm"
                      onClick={() => void moveStory(index, -1)}
                      disabled={busy || index === 0}
                      aria-label={`上移 ${story.title}`}
                    >
                      上移
                    </button>
                    <button
                      type="button"
                      className="btn btn--sm"
                      onClick={() => void moveStory(index, 1)}
                      disabled={busy || index === stories.length - 1}
                      aria-label={`下移 ${story.title}`}
                    >
                      下移
                    </button>
                    <button
                      type="button"
                      className="btn btn--sm"
                      onClick={() => void removeStory(story)}
                      disabled={busy}
                      aria-label={`删除 ${story.title}`}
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

      {selectedStory && !form ? (
        <article className="panel archive-detail" aria-label="故事阅读">
          <header className="archive-detail__head">
            <div>
              <p className="archive-detail__eyebrow">
                Part {stories.findIndex((story) => story.id === selectedStory.id) + 1} ·{' '}
                {selectedStory.stageLabel ?? '未分阶段'}
              </p>
              <h3 className="archive-detail__title">{selectedStory.title}</h3>
            </div>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => setSelectedId(null)}
            >
              关闭
            </button>
          </header>
          <p className="archive-detail__text">
            {plainTextFromContentJson(selectedStory.contentJson) || '（暂无内容）'}
          </p>
          {editing ? (
            <div className="panel__actions">
              <button type="button" className="btn btn--sm" onClick={() => openEdit(selectedStory)}>
                编辑这个阶段
              </button>
            </div>
          ) : null}
        </article>
      ) : null}
    </section>
  )
}
