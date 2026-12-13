import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { CharacterRow } from '@renderer/data/archive-view'
import { useArchiveSnapshot, useCharacterRows } from '@renderer/data/use-archive-data'
import { useArchiveStore, archiveErrorView } from '@renderer/data/archive-store'
import { useAppUiStore } from '@renderer/ui/app-ui-store'
import { EmptyState } from '@renderer/components/EmptyState'
import { ArrowLeftIcon } from '@renderer/components/icons'
import { buildDirectoryGroups } from './character-groups'
import { CharacterCard } from './CharacterCard'

type RealmFilter = 'all' | 'real' | 'dark' | 'four_d' | 'cross_realm' | 'unplaced'
type SortMode = 'name' | 'status'

const REALM_FILTERS: readonly { value: RealmFilter; label: string }[] = [
  { value: 'all', label: '全部位置' },
  { value: 'real', label: '现实宇宙' },
  { value: 'dark', label: '暗宇宙' },
  { value: 'four_d', label: '四维宇宙' },
  { value: 'cross_realm', label: '探索' },
  { value: 'unplaced', label: '未定位' }
]

function matchesRealmFilter(row: CharacterRow, filter: RealmFilter): boolean {
  if (filter === 'all') return true
  if (filter === 'cross_realm') return row.character.movementScope === 'cross_realm'
  if (filter === 'unplaced') return row.placement === null
  return row.placement !== null && row.realm?.code === filter
}

function compareRows(sort: SortMode): (left: CharacterRow, right: CharacterRow) => number {
  if (sort === 'status') {
    return (left, right) =>
      (left.status?.sortOrder ?? Number.MAX_SAFE_INTEGER) -
        (right.status?.sortOrder ?? Number.MAX_SAFE_INTEGER) ||
      left.character.name.localeCompare(right.character.name, 'zh-CN')
  }
  return (left, right) => left.character.name.localeCompare(right.character.name, 'zh-CN')
}

export function CharacterDirectoryPage(): React.JSX.Element {
  const navigate = useNavigate()
  const snapshot = useArchiveSnapshot()
  const rows = useCharacterRows()
  const status = useArchiveStore((state) => state.status)
  const error = useArchiveStore((state) => state.error)
  const refresh = useArchiveStore((state) => state.refresh)
  const openCreate = useAppUiStore((state) => state.openCreate)

  const [query, setQuery] = useState('')
  const [realmFilter, setRealmFilter] = useState<RealmFilter>('all')
  const [sort, setSort] = useState<SortMode>('name')

  const filteredRows = useMemo(() => {
    const keyword = query.trim().toLowerCase()
    return rows.filter((row) => {
      if (!matchesRealmFilter(row, realmFilter)) return false
      if (!keyword) return true
      return [row.character.name, row.character.species, row.placeLabel, row.summary.statusLabel]
        .join(' ')
        .toLowerCase()
        .includes(keyword)
    })
  }, [rows, realmFilter, query])

  const groups = useMemo(() => {
    if (!snapshot) return []
    const built = buildDirectoryGroups(filteredRows, snapshot)
    const compare = compareRows(sort)
    return built.map((group) => ({ ...group, entries: [...group.entries].sort(compare) }))
  }, [filteredRows, snapshot, sort])

  const isFiltering = query.trim().length > 0 || realmFilter !== 'all'
  const visibleGroups = isFiltering ? groups.filter((group) => group.entries.length > 0) : groups
  const totalVisible = filteredRows.length

  if (status === 'error' && error) {
    const view = archiveErrorView(error)
    return (
      <div className="page">
        <header className="page__header">
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => navigate('/atlas')}
          >
            <ArrowLeftIcon size={14} />
            返回星图
          </button>
          <div className="page__heading">
            <h1 className="page__title">角色目录</h1>
            <p className="page__subtitle">资料库读取失败</p>
          </div>
        </header>
        <div className="page__scroll scroll-area">
          <div className="error-state" role="alert">
            <p className="error-state__title">{view.message}</p>
            <p className="error-state__code">错误码：{view.code}</p>
            <button type="button" className="btn btn--sm" onClick={() => void refresh()}>
              重试
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="page">
      <header className="page__header">
        <button type="button" className="btn btn--ghost btn--sm" onClick={() => navigate('/atlas')}>
          <ArrowLeftIcon size={14} />
          返回星图
        </button>

        <div className="page__heading">
          <h1 className="page__title">角色目录</h1>
          <p className="page__subtitle">{totalVisible} 位角色 · 按当前有效位置归组</p>
        </div>

        <div className="page__controls">
          <input
            className="input input--compact"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="搜索角色、物种或地点"
            aria-label="搜索角色"
            spellCheck={false}
          />
          <select
            className="select select--compact"
            value={realmFilter}
            onChange={(event) => setRealmFilter(event.target.value as RealmFilter)}
            aria-label="按位置筛选"
          >
            {REALM_FILTERS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <select
            className="select select--compact"
            value={sort}
            onChange={(event) => setSort(event.target.value as SortMode)}
            aria-label="排序方式"
          >
            <option value="name">按名称</option>
            <option value="status">按状态</option>
          </select>
        </div>
      </header>

      <div className="page__scroll scroll-area">
        {rows.length === 0 ? (
          <EmptyState
            title="这片星域还没有留下任何名字"
            description="从创造第一位角色开始，把名字写进星图。"
            action={
              <button
                type="button"
                className="btn btn--primary btn--sm"
                onClick={() => {
                  navigate('/atlas')
                  openCreate()
                }}
              >
                创造第一位角色
              </button>
            }
          />
        ) : totalVisible === 0 ? (
          <EmptyState
            title="没有找到符合条件的角色"
            description="试试清除搜索词或切换位置筛选。"
            action={
              <button
                type="button"
                className="btn btn--sm"
                onClick={() => {
                  setQuery('')
                  setRealmFilter('all')
                }}
              >
                清除筛选
              </button>
            }
          />
        ) : (
          visibleGroups.map((group) => (
            <section key={group.id} className="directory-group" aria-label={group.title}>
              <header className="directory-group__header">
                <h2 className="directory-group__title">{group.title}</h2>
                <span className="directory-group__count">{group.entries.length}</span>
                <span className="directory-group__hint">{group.hint}</span>
              </header>

              {group.entries.length > 0 ? (
                <div className="character-grid">
                  {group.entries.map((row) => (
                    <CharacterCard key={row.character.id} row={row} />
                  ))}
                </div>
              ) : (
                <p className="directory-group__empty">
                  {group.id === 'unplaced'
                    ? '还没有未定位的角色草稿。'
                    : '这片星域还没有留下任何名字。'}
                </p>
              )}
            </section>
          ))
        )}
      </div>
    </div>
  )
}
