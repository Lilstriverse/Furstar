import { useState } from 'react'
import type { Quote } from '@shared/contracts'
import { useArchiveStore } from '@renderer/data/archive-store'
import { describeArchiveError } from '@renderer/data/ipc/furstar-client'
import { useAppUiStore } from '@renderer/ui/app-ui-store'

interface QuoteSectionProps {
  characterId: string
  quotes: Quote[]
  editing: boolean
}

interface ErrorView {
  message: string
  code?: string
}

export function QuoteSection({
  characterId,
  quotes,
  editing
}: QuoteSectionProps): React.JSX.Element {
  const createQuote = useArchiveStore((state) => state.createQuote)
  const updateQuote = useArchiveStore((state) => state.updateQuote)
  const deleteQuote = useArchiveStore((state) => state.deleteQuote)
  const reorderQuotes = useArchiveStore((state) => state.reorderQuotes)
  const pushToast = useAppUiStore((state) => state.pushToast)

  const [expanded, setExpanded] = useState(false)
  const [error, setError] = useState<ErrorView | null>(null)
  const [busy, setBusy] = useState(false)
  const [newContent, setNewContent] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editContent, setEditContent] = useState('')

  const visibleQuotes = editing || expanded ? quotes : quotes.slice(0, 1)

  const handleCreate = async (): Promise<void> => {
    const content = newContent.trim()
    if (!content) {
      setError({ message: '心灵话语内容不能为空。' })
      return
    }

    setBusy(true)
    setError(null)
    try {
      await createQuote({ characterId, content })
      setNewContent('')
      setExpanded(true)
      pushToast('心灵话语已添加。')
    } catch (createError) {
      const view = describeArchiveError(createError)
      setError({ message: view.message, code: view.code })
    } finally {
      setBusy(false)
    }
  }

  const startEdit = (quote: Quote): void => {
    setError(null)
    setEditingId(quote.id)
    setEditContent(quote.content)
  }

  const handleUpdate = async (): Promise<void> => {
    if (!editingId) return
    const content = editContent.trim()
    if (!content) {
      setError({ message: '心灵话语内容不能为空。' })
      return
    }

    setBusy(true)
    setError(null)
    try {
      await updateQuote({ quoteId: editingId, patch: { content } })
      setEditingId(null)
      setEditContent('')
      pushToast('心灵话语已保存。')
    } catch (updateError) {
      const view = describeArchiveError(updateError)
      setError({ message: view.message, code: view.code })
    } finally {
      setBusy(false)
    }
  }

  const handleDelete = async (quote: Quote): Promise<void> => {
    if (!window.confirm('确定要永久删除这条心灵话语吗？此操作无法撤销。')) return
    setBusy(true)
    setError(null)
    try {
      await deleteQuote(quote.id)
      if (editingId === quote.id) {
        setEditingId(null)
        setEditContent('')
      }
      pushToast('心灵话语已删除。')
    } catch (deleteError) {
      const view = describeArchiveError(deleteError)
      setError({ message: view.message, code: view.code })
    } finally {
      setBusy(false)
    }
  }

  const handleMove = async (index: number, direction: -1 | 1): Promise<void> => {
    const target = index + direction
    if (target < 0 || target >= quotes.length) return
    const orderedIds = quotes.map((quote) => quote.id)
    const currentId = orderedIds[index]
    const targetId = orderedIds[target]
    if (!currentId || !targetId) return
    orderedIds[index] = targetId
    orderedIds[target] = currentId

    setBusy(true)
    setError(null)
    try {
      await reorderQuotes(characterId, orderedIds)
      pushToast('心灵话语顺序已更新。')
    } catch (reorderError) {
      const view = describeArchiveError(reorderError)
      setError({ message: view.message, code: view.code })
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="profile-section" aria-label="心灵话语">
      <header className="profile-section__head">
        <h2 className="profile-section__title">
          心灵话语
          <span className="badge">{quotes.length}</span>
        </h2>
        {!editing && quotes.length > 1 ? (
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            aria-expanded={expanded}
            onClick={() => setExpanded((current) => !current)}
          >
            {expanded ? '收起' : `展开全部 ${quotes.length} 条`}
          </button>
        ) : null}
      </header>

      {error ? (
        <p className="create-form__error" role="alert">
          {error.message}
          {error.code ? <span className="error-code">（{error.code}）</span> : null}
        </p>
      ) : null}

      {editing ? (
        <div className="panel archive-form" aria-label="新增心灵话语">
          <label className="field">
            <span className="field__label">新的心灵话语</span>
            <textarea
              className="textarea"
              rows={2}
              value={newContent}
              onChange={(event) => setNewContent(event.target.value)}
              maxLength={4000}
              disabled={busy}
            />
          </label>
          <div className="panel__actions panel__actions--start">
            <button
              type="button"
              className="btn btn--primary btn--sm"
              onClick={() => void handleCreate()}
              disabled={busy}
            >
              {busy ? '保存中…' : '添加话语'}
            </button>
          </div>
        </div>
      ) : null}

      {quotes.length > 0 ? (
        <div className="quote-list">
          {visibleQuotes.map((quote) => {
            const index = quotes.findIndex((item) => item.id === quote.id)
            if (editing && editingId === quote.id) {
              return (
                <div className="quote-edit" key={quote.id}>
                  <textarea
                    className="textarea"
                    rows={2}
                    value={editContent}
                    onChange={(event) => setEditContent(event.target.value)}
                    maxLength={4000}
                    aria-label="编辑心灵话语"
                    disabled={busy}
                  />
                  <div className="panel__actions">
                    <button
                      type="button"
                      className="btn btn--ghost btn--sm"
                      onClick={() => {
                        setEditingId(null)
                        setEditContent('')
                      }}
                      disabled={busy}
                    >
                      取消
                    </button>
                    <button
                      type="button"
                      className="btn btn--primary btn--sm"
                      onClick={() => void handleUpdate()}
                      disabled={busy}
                    >
                      {busy ? '保存中…' : '保存话语'}
                    </button>
                  </div>
                </div>
              )
            }

            return (
              <div className="quote-row" key={quote.id}>
                <blockquote className="quote-item">「{quote.content}」</blockquote>
                {editing ? (
                  <div className="strip__actions">
                    <button
                      type="button"
                      className="btn btn--sm"
                      onClick={() => startEdit(quote)}
                      disabled={busy}
                    >
                      编辑
                    </button>
                    <button
                      type="button"
                      className="btn btn--sm"
                      onClick={() => void handleMove(index, -1)}
                      disabled={busy || index <= 0}
                      aria-label={`上移心灵话语 ${index + 1}`}
                    >
                      上移
                    </button>
                    <button
                      type="button"
                      className="btn btn--sm"
                      onClick={() => void handleMove(index, 1)}
                      disabled={busy || index >= quotes.length - 1}
                      aria-label={`下移心灵话语 ${index + 1}`}
                    >
                      下移
                    </button>
                    <button
                      type="button"
                      className="btn btn--sm"
                      onClick={() => void handleDelete(quote)}
                      disabled={busy}
                      aria-label={`删除心灵话语 ${index + 1}`}
                    >
                      删除
                    </button>
                  </div>
                ) : null}
              </div>
            )
          })}
        </div>
      ) : (
        <div className="strip scroll-x" tabIndex={0} aria-label="心灵话语条带">
          <div className="strip__card strip__card--quiet">
            <span>还没有写下想说的话。</span>
          </div>
        </div>
      )}
    </section>
  )
}
