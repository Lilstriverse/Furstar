import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { SearchResponse } from '@shared/contracts'
import { describeArchiveError } from '@renderer/data/ipc/furstar-client'
import { searchArchive } from '@renderer/data/ipc/furstar-services'
import { useAppUiStore } from '@renderer/ui/app-ui-store'
import { CloseIcon, SearchIcon } from '@renderer/components/icons'

const KIND_LABELS: Record<string, string> = {
  character: '角色',
  place: '地点',
  story: '故事',
  event: '生命线',
  artwork: '稿件',
  quote: '心灵话语'
}

/**
 * 全局搜索覆盖层：调用 search.query，结果内部滚动，不影响 16:9 外壳。
 */
export function SearchOverlay(): React.JSX.Element | null {
  const open = useAppUiStore((state) => state.searchOpen)
  const seed = useAppUiStore((state) => state.searchSeed)

  if (!open) return null
  // 每次打开都用 seed 重新挂载，避免在 effect 中同步重置表单状态。
  return <SearchPanel key={seed} seed={seed} />
}

function SearchPanel({ seed }: { seed: string }): React.JSX.Element {
  const closeSearch = useAppUiStore((state) => state.closeSearch)
  const pushToast = useAppUiStore((state) => state.pushToast)
  const navigate = useNavigate()

  const [query, setQuery] = useState(seed)
  const [result, setResult] = useState<SearchResponse | null>(null)
  const [pending, setPending] = useState(seed.trim().length > 0)
  const [error, setError] = useState<{ message: string; code: string } | null>(null)

  useEffect(() => {
    const text = seed.trim()
    if (!text) return
    let active = true

    searchArchive({ text })
      .then((response) => {
        if (!active) return
        setResult(response)
        setError(null)
      })
      .catch((searchError: unknown) => {
        if (!active) return
        setError(describeArchiveError(searchError))
        setResult(null)
      })
      .finally(() => {
        if (active) setPending(false)
      })

    return () => {
      active = false
    }
  }, [seed])

  const runSearch = async (): Promise<void> => {
    const text = query.trim()
    if (!text) {
      setResult({ query: '', items: [], total: 0 })
      return
    }
    setPending(true)
    setError(null)
    try {
      setResult(await searchArchive({ text }))
    } catch (searchError) {
      setError(describeArchiveError(searchError))
      setResult(null)
    } finally {
      setPending(false)
    }
  }

  const openResult = (kind: string, id: string, characterId: string | null): void => {
    if (kind === 'character') {
      closeSearch()
      navigate(`/characters/${characterId ?? id}`, { state: { from: 'search' } })
      return
    }
    if (kind === 'place') {
      closeSearch()
      navigate('/atlas')
      pushToast('已在星图中定位该地点（模拟聚焦）。')
      return
    }
    pushToast('该资料类型将在后续版本开放。')
  }

  return (
    <div className="overlay" role="presentation">
      <div
        className="overlay__panel search-panel"
        role="dialog"
        aria-modal="true"
        aria-label="全局搜索"
      >
        <header className="overlay__header">
          <form
            className="search-panel__form"
            role="search"
            onSubmit={(event) => {
              event.preventDefault()
              void runSearch()
            }}
          >
            <SearchIcon size={15} />
            <input
              className="global-search__input"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="搜索角色、物种、地点、故事、稿件…"
              aria-label="搜索关键词"
              autoFocus
              spellCheck={false}
            />
            <button type="submit" className="btn btn--sm" disabled={pending}>
              {pending ? '搜索中…' : '搜索'}
            </button>
          </form>
          <button
            type="button"
            className="icon-button"
            onClick={closeSearch}
            aria-label="关闭搜索"
            title="关闭"
          >
            <CloseIcon size={16} />
          </button>
        </header>

        <div className="overlay__body overlay__body--stack">
          {error ? (
            <p className="create-form__error" role="alert">
              {error.message}（{error.code}）
            </p>
          ) : null}

          <div className="search-panel__results scroll-area">
            {!result ? (
              <p className="field__hint">输入关键词后按回车开始搜索。</p>
            ) : result.total === 0 ? (
              <div className="empty-state">
                <p className="empty-state__title">没有找到符合条件的角色或地点</p>
                <p className="empty-state__text">
                  试试更短的关键词，或先打开资料库确认数据已加载。
                </p>
              </div>
            ) : (
              <ul className="search-result-list">
                {result.items.map((item) => (
                  <li key={`${item.kind}-${item.id}`}>
                    <button
                      type="button"
                      className="search-result"
                      onClick={() => openResult(item.kind, item.id, item.characterId)}
                    >
                      <span className="search-result__badge">
                        {KIND_LABELS[item.kind] ?? item.kind}
                      </span>
                      <span className="search-result__body">
                        <span className="search-result__title">{item.title}</span>
                        <span className="search-result__subtitle">{item.subtitle ?? '—'}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
