import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import {
  CANON_STATE_LABELS_ZH,
  PLACE_CODES,
  SCENE_CODES,
  createCharacterInputSchema,
  type PlacementCoordinateInput,
  type UpdateCharacterInput
} from '@shared/contracts'
import {
  collectCharacterArtworks,
  collectCharacterQuotes,
  collectCharacterStories,
  collectCharacterTimeline,
  findArtistName,
  plainTextFromContentJson
} from '@renderer/data/archive-view'
import { useArchiveSnapshot, useCharacterRow } from '@renderer/data/use-archive-data'
import { useArchiveStore } from '@renderer/data/archive-store'
import { describeArchiveError } from '@renderer/data/ipc/furstar-client'
import { useAppUiStore } from '@renderer/ui/app-ui-store'
import { Avatar } from '@renderer/components/Avatar'
import { AvatarField } from '@renderer/components/AvatarField'
import { avatarPalette } from '@renderer/components/avatar-utils'
import { EmptyState } from '@renderer/components/EmptyState'
import { StatusPill } from '@renderer/components/StatusPill'
import { ArrowLeftIcon } from '@renderer/components/icons'
import type { CharacterRow } from '@renderer/data/archive-view'

interface ProfileLocationState {
  from?: 'atlas' | 'archive' | 'search'
}

interface ProfileDraft {
  name: string
  species: string
  age: string
  birthday: string
  message: string
  statusId: string
  avatarMediaId: string | null
}

interface MoveDraft {
  code: string
  latitude: string
  longitude: string
  x: string
  y: string
  z: string
}

function draftFromRow(row: CharacterRow): ProfileDraft {
  return {
    name: row.character.name,
    species: row.character.species,
    age: row.character.ageNumber === null ? '' : String(row.character.ageNumber),
    birthday: row.character.birthdayText ?? '',
    message: row.character.message ?? '',
    statusId: row.character.currentStatusId,
    avatarMediaId: row.character.avatarMediaId
  }
}

const round2 = (value: number): number => Math.round(value * 100) / 100
const randomBetween = (min: number, max: number): number => min + Math.random() * (max - min)

function freshMoveDraft(): MoveDraft {
  return {
    code: PLACE_CODES.solarSystemSpace,
    latitude: String(round2(randomBetween(-55, 55))),
    longitude: String(round2(randomBetween(-170, 170))),
    x: String(round2(randomBetween(-0.7, 0.7))),
    y: String(round2(randomBetween(-0.45, 0.45))),
    z: String(round2(randomBetween(-0.7, 0.7)))
  }
}

function parseNumber(value: string): number | null {
  if (!value.trim()) return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

export function CharacterProfilePage(): React.JSX.Element {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const row = useCharacterRow(id)
  const snapshot = useArchiveSnapshot()
  const updateCharacter = useArchiveStore((state) => state.updateCharacter)
  const moveCharacter = useArchiveStore((state) => state.moveCharacter)
  const pushToast = useAppUiStore((state) => state.pushToast)

  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState<ProfileDraft | null>(null)
  const [error, setError] = useState<{ message: string; code?: string } | null>(null)
  const [saving, setSaving] = useState(false)
  const [quotesExpanded, setQuotesExpanded] = useState(false)
  const [moveOpen, setMoveOpen] = useState(false)
  const [moveDraft, setMoveDraft] = useState<MoveDraft>(freshMoveDraft)
  const [moveError, setMoveError] = useState<{ message: string; code?: string } | null>(null)
  const [moving, setMoving] = useState(false)

  const quotes = useMemo(
    () => (snapshot && id ? collectCharacterQuotes(snapshot, id) : []),
    [snapshot, id]
  )
  const stories = useMemo(
    () => (snapshot && id ? collectCharacterStories(snapshot, id) : []),
    [snapshot, id]
  )
  const timeline = useMemo(
    () => (snapshot && id ? collectCharacterTimeline(snapshot, id) : []),
    [snapshot, id]
  )
  const artworks = useMemo(
    () => (snapshot && id ? collectCharacterArtworks(snapshot, id) : []),
    [snapshot, id]
  )

  const from = (location.state as ProfileLocationState | null)?.from
  const backTarget = from === 'atlas' || from === 'search' ? '/atlas' : '/archive'
  const backLabel = backTarget === '/atlas' ? '返回星图' : '返回角色目录'

  const isDirty = useMemo(() => {
    if (!editing || !draft || !row) return false
    const original = draftFromRow(row)
    return (Object.keys(original) as (keyof ProfileDraft)[]).some(
      (key) => original[key] !== draft[key]
    )
  }, [editing, draft, row])

  useEffect(() => {
    if (!isDirty) return
    const onBeforeUnload = (event: BeforeUnloadEvent): void => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [isDirty])

  if (!row) {
    return (
      <div className="page">
        <header className="page__header">
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => navigate('/archive')}
          >
            <ArrowLeftIcon size={14} />
            返回角色目录
          </button>
          <div className="page__heading">
            <h1 className="page__title">角色资料</h1>
          </div>
        </header>
        <div className="page__scroll scroll-area">
          <EmptyState
            title="没有找到这位角色"
            description="资料可能已被移除，或链接来自旧版本。"
            action={
              <Link className="btn btn--sm" to="/archive">
                打开角色目录
              </Link>
            }
          />
        </div>
      </div>
    )
  }

  const displayName = editing && draft ? draft.name : row.character.name

  const startEditing = (): void => {
    setDraft(draftFromRow(row))
    setError(null)
    setEditing(true)
  }

  const cancelEditing = (): void => {
    setDraft(null)
    setError(null)
    setEditing(false)
  }

  const requestBack = (): void => {
    if (isDirty && !window.confirm('资料还有未保存的修改，确定要离开吗？')) return
    cancelEditing()
    navigate(backTarget)
  }

  const updateDraft = <Key extends keyof ProfileDraft>(
    key: Key,
    value: ProfileDraft[Key]
  ): void => {
    setDraft((current) => (current ? { ...current, [key]: value } : current))
  }

  const handleSave = async (): Promise<void> => {
    if (!draft) return

    const trimmedName = draft.name.trim()
    if (!trimmedName) {
      setError({ message: '设定名不能为空。' })
      return
    }

    const ageValue = draft.age.trim()
    const ageNumber = ageValue === '' ? null : Number(ageValue)
    if (ageNumber !== null && (!Number.isFinite(ageNumber) || ageNumber < 0)) {
      setError({ message: '年龄需要是非负数字，或留空。' })
      return
    }

    const input: UpdateCharacterInput = {
      characterId: row.character.id,
      patch: {
        name: trimmedName,
        species: draft.species.trim(),
        avatarMediaId: draft.avatarMediaId,
        ageNumber: ageNumber === null ? null : Math.floor(ageNumber),
        birthdayText: draft.birthday.trim() || null,
        message: draft.message.trim() || null,
        statusId: draft.statusId
      }
    }

    setSaving(true)
    setError(null)
    try {
      await updateCharacter(input)
      setDraft(null)
      setEditing(false)
      pushToast(`「${trimmedName}」的资料已保存。`)
    } catch (saveError) {
      const view = describeArchiveError(saveError)
      setError({ message: view.message, code: view.code })
    } finally {
      setSaving(false)
    }
  }

  const openMove = (): void => {
    setMoveError(null)
    setMoveDraft(freshMoveDraft())
    setMoveOpen(true)
  }

  const handleMove = async (): Promise<void> => {
    const realmId = row.realm?.id ?? row.character.homeRealmId
    const isEarth = moveDraft.code === PLACE_CODES.earth
    const place = snapshot?.places.find((item) => item.code === moveDraft.code)
    if (!place) {
      setMoveError({ message: '目标地点信息缺失，无法移动。' })
      return
    }

    let coordinate: PlacementCoordinateInput
    if (isEarth) {
      const latitude = parseNumber(moveDraft.latitude)
      const longitude = parseNumber(moveDraft.longitude)
      if (latitude === null || longitude === null) {
        setMoveError({ message: '地球落点需要填写有效经纬度。' })
        return
      }
      coordinate = { kind: 'surface_latlon', latitude, longitude, altitudeKm: 0 }
    } else {
      const x = parseNumber(moveDraft.x)
      const y = parseNumber(moveDraft.y)
      const z = parseNumber(moveDraft.z)
      const sceneId = snapshot?.scenes.find(
        (scene) => scene.code === SCENE_CODES.realSolarSystem3D
      )?.id
      if (x === null || y === null || z === null || !sceneId) {
        setMoveError({ message: '太阳系空间落点需要有效的 X/Y/Z 坐标。' })
        return
      }
      coordinate = { kind: 'space_xyz', sceneId, x, y, z }
    }

    // 复用创建时的坐标校验，避免界面与共享契约出现两套规则。
    const parsed = createCharacterInputSchema.safeParse({
      name: row.character.name,
      realmId,
      placeId: place.id,
      coordinate
    })
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      setMoveError({ message: issue ? `坐标无效：${issue.message}。` : '坐标无效。' })
      return
    }

    setMoving(true)
    setMoveError(null)
    try {
      await moveCharacter({ characterId: row.character.id, realmId, placeId: place.id, coordinate })
      setMoveOpen(false)
      pushToast(`已把「${row.character.name}」移动到${place.name}。`)
    } catch (moveFailure) {
      const view = describeArchiveError(moveFailure)
      setMoveError({ message: view.message, code: view.code })
    } finally {
      setMoving(false)
    }
  }

  return (
    <div className="page">
      <header className="page__header">
        <button type="button" className="btn btn--ghost btn--sm" onClick={requestBack}>
          <ArrowLeftIcon size={14} />
          {backLabel}
        </button>
        <div className="page__heading">
          <h1 className="page__title">{displayName}</h1>
          <p className="page__subtitle">
            {editing ? '编辑中 · 保存后退出编辑态' : '角色完整资料 · 阅读态'}
          </p>
        </div>
        <div className="page__controls">
          {editing ? (
            <>
              <button
                type="button"
                className="btn btn--sm"
                onClick={cancelEditing}
                disabled={saving}
              >
                取消修改
              </button>
              <button
                type="button"
                className="btn btn--primary btn--sm"
                onClick={handleSave}
                disabled={saving}
              >
                {saving ? '保存中…' : '保存'}
              </button>
            </>
          ) : (
            <>
              <button type="button" className="btn btn--sm" onClick={openMove}>
                移动位置
              </button>
              <button type="button" className="btn btn--sm" onClick={startEditing}>
                编辑资料
              </button>
            </>
          )}
        </div>
      </header>

      <div className="page__scroll scroll-area">
        {error ? (
          <p className="create-form__error" role="alert">
            {error.message}
            {error.code ? <span className="error-code">（{error.code}）</span> : null}
          </p>
        ) : null}

        <section className="profile-hero" aria-label="角色资料头部">
          <Avatar
            name={displayName}
            size={96}
            mediaId={editing && draft ? draft.avatarMediaId : row.character.avatarMediaId}
          />
          <div className="profile-hero__identity">
            {editing && draft ? (
              <div className="profile-edit-grid">
                <div className="field profile-edit-grid__full">
                  <span className="field__label">头像</span>
                  <AvatarField
                    name={draft.name}
                    mediaId={draft.avatarMediaId}
                    onChange={(mediaId) => updateDraft('avatarMediaId', mediaId)}
                    disabled={saving}
                  />
                </div>
                <label className="field">
                  <span className="field__label">设定名（必填）</span>
                  <input
                    className="input"
                    value={draft.name}
                    onChange={(event) => updateDraft('name', event.target.value)}
                    maxLength={80}
                  />
                </label>
                <label className="field">
                  <span className="field__label">物种</span>
                  <input
                    className="input"
                    value={draft.species}
                    onChange={(event) => updateDraft('species', event.target.value)}
                    maxLength={80}
                  />
                </label>
                <label className="field">
                  <span className="field__label">年龄</span>
                  <input
                    className="input"
                    inputMode="numeric"
                    value={draft.age}
                    onChange={(event) => updateDraft('age', event.target.value)}
                    placeholder="可留空"
                  />
                </label>
                <label className="field">
                  <span className="field__label">生日</span>
                  <input
                    className="input"
                    value={draft.birthday}
                    onChange={(event) => updateDraft('birthday', event.target.value)}
                    maxLength={120}
                  />
                </label>
                <label className="field">
                  <span className="field__label">状态</span>
                  <select
                    className="select"
                    value={draft.statusId}
                    onChange={(event) => updateDraft('statusId', event.target.value)}
                  >
                    {(snapshot?.statuses ?? []).map((status) => (
                      <option key={status.id} value={status.id}>
                        {status.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span className="field__label">当前位置（自动）</span>
                  <input className="input" value={row.placeLabel} readOnly />
                </label>
                <label className="field profile-edit-grid__full">
                  <span className="field__label">留言</span>
                  <textarea
                    className="textarea"
                    rows={2}
                    value={draft.message}
                    onChange={(event) => updateDraft('message', event.target.value)}
                    maxLength={2000}
                  />
                </label>
              </div>
            ) : (
              <>
                <div className="profile-hero__name-row">
                  <h2 className="profile-hero__name">{row.character.name}</h2>
                  <StatusPill label={row.summary.statusLabel} color={row.summary.statusColor} />
                  <span className="badge">{CANON_STATE_LABELS_ZH[row.character.canonState]}</span>
                </div>
                <p className="profile-hero__species">{row.character.species || '物种未设定'}</p>

                <dl className="profile-hero__meta">
                  <div>
                    <dt>年龄</dt>
                    <dd>{row.character.ageNumber === null ? '未设定' : row.character.ageNumber}</dd>
                  </div>
                  <div>
                    <dt>生日</dt>
                    <dd>{row.character.birthdayText ?? '未设定'}</dd>
                  </div>
                  <div>
                    <dt>宇宙层</dt>
                    <dd>{row.realm?.name ?? '未定位'}</dd>
                  </div>
                  <div>
                    <dt>当前位置</dt>
                    <dd>{row.placeLabel}</dd>
                  </div>
                  <div>
                    <dt>跨宇宙</dt>
                    <dd>{row.character.movementScope === 'cross_realm' ? '探索者' : '固定位置'}</dd>
                  </div>
                </dl>

                {row.character.message ? (
                  <p className="profile-hero__message">「{row.character.message}」</p>
                ) : null}
              </>
            )}
          </div>
        </section>

        {moveOpen ? (
          <section className="profile-section" aria-label="移动位置">
            <div className="panel">
              <h2 className="panel__title">移动到</h2>
              <p className="panel__hint">
                只允许地球表面与太阳系空间；移动会结束旧的出现记录并写入新的位置。
              </p>
              {moveError ? (
                <p className="create-form__error" role="alert">
                  {moveError.message}
                  {moveError.code ? <span className="error-code">（{moveError.code}）</span> : null}
                </p>
              ) : null}
              <div className="create-form__grid">
                <label className="field">
                  <span className="field__label">目标地点</span>
                  <select
                    className="select"
                    value={moveDraft.code}
                    onChange={(event) =>
                      setMoveDraft((current) => ({ ...current, code: event.target.value }))
                    }
                  >
                    <option value={PLACE_CODES.earth}>地球表面</option>
                    <option value={PLACE_CODES.solarSystemSpace}>太阳系空间</option>
                  </select>
                </label>
                {moveDraft.code === PLACE_CODES.earth ? (
                  <>
                    <label className="field">
                      <span className="field__label">纬度（-90 ~ 90）</span>
                      <input
                        className="input"
                        inputMode="decimal"
                        value={moveDraft.latitude}
                        onChange={(event) =>
                          setMoveDraft((current) => ({ ...current, latitude: event.target.value }))
                        }
                      />
                    </label>
                    <label className="field">
                      <span className="field__label">经度（-180 ~ 180）</span>
                      <input
                        className="input"
                        inputMode="decimal"
                        value={moveDraft.longitude}
                        onChange={(event) =>
                          setMoveDraft((current) => ({ ...current, longitude: event.target.value }))
                        }
                      />
                    </label>
                  </>
                ) : (
                  <div className="create-coord-row field--full">
                    <label className="field">
                      <span className="field__label">X（-1 ~ 1）</span>
                      <input
                        className="input"
                        inputMode="decimal"
                        value={moveDraft.x}
                        onChange={(event) =>
                          setMoveDraft((current) => ({ ...current, x: event.target.value }))
                        }
                      />
                    </label>
                    <label className="field">
                      <span className="field__label">Y（-1 ~ 1）</span>
                      <input
                        className="input"
                        inputMode="decimal"
                        value={moveDraft.y}
                        onChange={(event) =>
                          setMoveDraft((current) => ({ ...current, y: event.target.value }))
                        }
                      />
                    </label>
                    <label className="field">
                      <span className="field__label">Z（-1 ~ 1）</span>
                      <input
                        className="input"
                        inputMode="decimal"
                        value={moveDraft.z}
                        onChange={(event) =>
                          setMoveDraft((current) => ({ ...current, z: event.target.value }))
                        }
                      />
                    </label>
                  </div>
                )}
              </div>
              <div className="panel__actions">
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={() => setMoveOpen(false)}
                  disabled={moving}
                >
                  取消
                </button>
                <button
                  type="button"
                  className="btn btn--primary btn--sm"
                  onClick={() => void handleMove()}
                  disabled={moving}
                >
                  {moving ? '移动中…' : '确认移动'}
                </button>
              </div>
            </div>
          </section>
        ) : null}

        <section className="profile-section" aria-label="稿件">
          <header className="profile-section__head">
            <h2 className="profile-section__title">
              稿件
              <span className="badge">{artworks.length}</span>
            </h2>
            <span className="profile-section__hint">横向条带 · 左右滚动查看更多</span>
          </header>
          <div className="strip scroll-x" tabIndex={0} aria-label="稿件条带">
            {artworks.length === 0 ? (
              <div className="strip__card strip__card--quiet">
                <span>还没有与这个角色相关的画面。</span>
              </div>
            ) : (
              artworks.map((artwork) => {
                const palette = avatarPalette(artwork.title)
                return (
                  <article className="strip__card artwork-card" key={artwork.id}>
                    <div
                      className="artwork-card__thumb"
                      style={{
                        backgroundImage: `linear-gradient(150deg, ${palette.from}, ${palette.to})`
                      }}
                      aria-hidden="true"
                    >
                      <span>{artwork.title}</span>
                    </div>
                    <span className="strip__card-title">{artwork.title}</span>
                    <span className="strip__card-meta">
                      {artwork.dateDisplay || '日期未记录'} ·{' '}
                      {findArtistName(snapshot, artwork.artistId)}
                    </span>
                  </article>
                )
              })
            )}
          </div>
        </section>

        <section className="profile-section" aria-label="生命线">
          <header className="profile-section__head">
            <h2 className="profile-section__title">
              生命线
              <span className="badge">{timeline.length}</span>
            </h2>
            <span className="profile-section__hint">横向时间轴 · 左右滚动查看更多</span>
          </header>
          <div className="strip scroll-x" tabIndex={0} aria-label="生命线条带">
            {timeline.length === 0 ? (
              <div className="strip__card strip__card--quiet">
                <span>从一个重要时刻开始记录。</span>
              </div>
            ) : (
              timeline.map((event) => (
                <article className="strip__card timeline-card" key={event.id}>
                  <span className="timeline-card__dot" aria-hidden="true" />
                  <span className="strip__card-meta">{event.timeDisplay || '时间未记录'}</span>
                  <span className="strip__card-title">{event.title}</span>
                  <span className="strip__card-text">{event.description}</span>
                </article>
              ))
            )}
          </div>
        </section>

        <section className="profile-section" aria-label="故事">
          <header className="profile-section__head">
            <h2 className="profile-section__title">
              故事
              <span className="badge">{stories.length}</span>
            </h2>
            <span className="profile-section__hint">按阶段横向排列 · 左右滚动查看更多</span>
          </header>
          <div className="strip scroll-x" tabIndex={0} aria-label="故事条带">
            {stories.length === 0 ? (
              <div className="strip__card strip__card--quiet">
                <span>故事分段会在这里横向排列。</span>
              </div>
            ) : (
              stories.map((story, index) => (
                <article className="strip__card story-card" key={story.id}>
                  <span className="story-card__part">Part {index + 1}</span>
                  <span className="strip__card-title">{story.title}</span>
                  <span className="strip__card-meta">
                    {story.stageLabel ?? '未分阶段'} ·{' '}
                    {plainTextFromContentJson(story.contentJson).length} 字
                  </span>
                </article>
              ))
            )}
          </div>
        </section>

        <section className="profile-section" aria-label="心灵话语">
          <header className="profile-section__head">
            <h2 className="profile-section__title">
              心灵话语
              <span className="badge">{quotes.length}</span>
            </h2>
            {quotes.length > 1 ? (
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                aria-expanded={quotesExpanded}
                onClick={() => setQuotesExpanded((current) => !current)}
              >
                {quotesExpanded ? '收起' : `展开全部 ${quotes.length} 条`}
              </button>
            ) : null}
          </header>
          {quotes.length > 0 ? (
            <div className="quote-list">
              {(quotesExpanded ? quotes : quotes.slice(0, 1)).map((quote) => (
                <blockquote className="quote-item" key={quote.id}>
                  「{quote.content}」
                </blockquote>
              ))}
            </div>
          ) : (
            <div className="strip scroll-x" tabIndex={0} aria-label="心灵话语条带">
              <div className="strip__card strip__card--quiet">
                <span>还没有写下想说的话。</span>
              </div>
            </div>
          )}
        </section>

        <section className="profile-section" aria-label="关系">
          <div className="relationship-entry">
            <div>
              <p className="relationship-entry__title">
                关系图
                <span className="badge">后续开放</span>
              </p>
              <p className="relationship-entry__text">
                关系数据与入口已预留；第一版不渲染完整关系图，也不会进入空白页。
              </p>
            </div>
            <button type="button" className="btn btn--sm" disabled>
              后续开放
            </button>
          </div>
        </section>
      </div>
    </div>
  )
}
