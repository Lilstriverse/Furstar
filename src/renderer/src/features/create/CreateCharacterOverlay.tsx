import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ERROR_CODES,
  PLACE_CODES,
  SCENE_CODES,
  createCharacterInputSchema,
  type PlacementCoordinateInput
} from '@shared/contracts'
import { checkPlaceCapacity, countActivePlacementsAt, getPlaceCapacity } from '@shared/domain'
import { useArchiveSnapshot } from '@renderer/data/use-archive-data'
import { useArchiveStore } from '@renderer/data/archive-store'
import { describeArchiveError } from '@renderer/data/ipc/furstar-client'
import { useAppUiStore, type CreateTarget } from '@renderer/ui/app-ui-store'
import { isFourDSceneCode } from '@renderer/ui/scene-display'
import { AvatarField } from '@renderer/components/AvatarField'
import { CloseIcon } from '@renderer/components/icons'

interface CreateFormState {
  name: string
  species: string
  statusId: string
  age: string
  birthday: string
  message: string
}

interface ManualCoordinateDraft {
  latitude: string
  longitude: string
  x: string
  y: string
  z: string
}

type TargetKind = 'planet' | 'space' | 'anchor'

const INITIAL_FORM: CreateFormState = {
  name: '',
  species: '',
  statusId: '',
  age: '',
  birthday: '',
  message: ''
}

const EMPTY_COORDINATE_DRAFT: ManualCoordinateDraft = {
  latitude: '',
  longitude: '',
  x: '',
  y: '',
  z: ''
}

function resolveTargetKind(target: CreateTarget): TargetKind {
  if (target.coordinate.kind === 'surface_latlon') return 'planet'
  if (target.coordinate.kind === 'space_xyz') return 'space'
  if (target.coordinate.kind === 'anchor') return 'anchor'
  if (
    target.placeCode === PLACE_CODES.earth ||
    target.realmCode === 'four_d' ||
    target.placeCode.startsWith('four_d_planet_')
  ) {
    return 'planet'
  }
  if (target.placeCode === PLACE_CODES.solarSystemSpace) return 'space'
  return 'anchor'
}

function createCoordinateDraft(target: CreateTarget | null): ManualCoordinateDraft {
  if (!target) return EMPTY_COORDINATE_DRAFT
  const coordinate = target.coordinate
  if (coordinate.kind === 'surface_latlon') {
    return {
      latitude: String(coordinate.latitude),
      longitude: String(coordinate.longitude),
      x: '',
      y: '',
      z: ''
    }
  }
  if (coordinate.kind === 'space_xyz') {
    return {
      latitude: '',
      longitude: '',
      x: String(coordinate.x),
      y: String(coordinate.y),
      z: String(coordinate.z)
    }
  }
  return EMPTY_COORDINATE_DRAFT
}

function parseNumber(value: string): number | null {
  if (!value.trim()) return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

export function CreateCharacterOverlay(): React.JSX.Element {
  const navigate = useNavigate()
  const snapshot = useArchiveSnapshot()
  const createCharacter = useArchiveStore((state) => state.createCharacter)

  const createTarget = useAppUiStore((state) => state.createTarget)
  const closeCreate = useAppUiStore((state) => state.closeCreate)
  const reopenPlacementFromOverlay = useAppUiStore((state) => state.reopenPlacementFromOverlay)
  const openInspector = useAppUiStore((state) => state.openInspector)
  const setViewMode = useAppUiStore((state) => state.setViewMode)
  const setAtlasSceneCode = useAppUiStore((state) => state.setAtlasSceneCode)
  const pushToast = useAppUiStore((state) => state.pushToast)

  const [form, setForm] = useState<CreateFormState>(INITIAL_FORM)
  const [avatarMediaId, setAvatarMediaId] = useState<string | null>(null)
  const [coordinateDraft, setCoordinateDraft] = useState<ManualCoordinateDraft>(() =>
    createCoordinateDraft(createTarget)
  )
  const [coordinateEdited, setCoordinateEdited] = useState(false)
  const [error, setError] = useState<{ message: string; code?: string } | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const targetKind = createTarget ? resolveTargetKind(createTarget) : null
  const place = createTarget
    ? (snapshot?.places.find((item) => item.id === createTarget.placeId) ?? null)
    : null
  const realm = createTarget
    ? (snapshot?.realms.find((item) => item.id === createTarget.realmId) ??
      snapshot?.realms.find((item) => item.code === createTarget.realmCode) ??
      null)
    : null
  const realmDisplayName =
    realm?.name ??
    (createTarget?.realmCode === 'four_d'
      ? '四维宇宙'
      : createTarget?.realmCode === 'dark'
        ? '暗宇宙'
        : '现实宇宙')

  const capacityLabel = useMemo(() => {
    if (!createTarget || !snapshot || !place || !realm) return '不限'
    const active = countActivePlacementsAt(snapshot.placements, realm.id, place.id)
    const capacity = getPlaceCapacity(place.code, place.maxActiveCharacters)
    return capacity === null ? `不限（当前 ${active}）` : `${active} / ${capacity}`
  }, [createTarget, snapshot, place, realm])

  const coordinateSummary =
    targetKind === 'planet'
      ? '已选择星球表面落点'
      : targetKind === 'space'
        ? '已选择空间落点'
        : '固定锚点'

  const previewOrbClass =
    targetKind === 'planet'
      ? createTarget?.placeCode === PLACE_CODES.earth
        ? 'create-preview__orb create-preview__orb--earth'
        : 'create-preview__orb create-preview__orb--four-d'
      : targetKind === 'space'
        ? 'create-preview__orb create-preview__orb--space'
        : 'create-preview__orb create-preview__orb--space'

  const previewOrbLabel =
    targetKind === 'planet'
      ? createTarget?.placeCode === PLACE_CODES.earth
        ? 'EARTH SURFACE'
        : 'FOUR-D UNIVERSE'
      : targetKind === 'space'
        ? 'SOLAR SYSTEM SPACE'
        : 'FIXED ANCHOR'

  const placeName = place?.name ?? createTarget?.placeName ?? ''

  const isDirty =
    Object.values(form).some((value) => value.trim().length > 0) ||
    avatarMediaId !== null ||
    coordinateEdited

  const updateField = <Key extends keyof CreateFormState>(
    key: Key,
    value: CreateFormState[Key]
  ): void => {
    setForm((current) => ({ ...current, [key]: value }))
  }

  const updateCoordinate = (key: keyof ManualCoordinateDraft, value: string): void => {
    setCoordinateDraft((current) => ({ ...current, [key]: value }))
    setCoordinateEdited(true)
    setError(null)
  }

  const requestClose = (): void => {
    if (isDirty && !window.confirm('创建表单还有未保存的内容，确定要关闭吗？')) return
    closeCreate()
  }

  const resolveCoordinate = (): { coordinate: PlacementCoordinateInput } | { message: string } => {
    if (!createTarget || !targetKind) return { message: '请先在星图中点击选择落点。' }
    if (!coordinateEdited) return { coordinate: createTarget.coordinate }

    if (targetKind === 'planet') {
      const latitude = parseNumber(coordinateDraft.latitude)
      const longitude = parseNumber(coordinateDraft.longitude)
      if (latitude === null || longitude === null) {
        return { message: '星球表面落点需要填写有效经纬度。' }
      }
      return {
        coordinate: {
          kind: 'surface_latlon',
          latitude,
          longitude,
          altitudeKm: 0
        }
      }
    }

    if (targetKind === 'space') {
      const x = parseNumber(coordinateDraft.x)
      const y = parseNumber(coordinateDraft.y)
      const z = parseNumber(coordinateDraft.z)
      if (x === null || y === null || z === null) {
        return { message: '空间落点需要有效的 X/Y/Z 坐标。' }
      }
      const sceneId =
        (createTarget.coordinate.kind === 'space_xyz'
          ? createTarget.coordinate.sceneId
          : (snapshot?.scenes.find((scene) => scene.code === createTarget.sceneCode)?.id ??
            null)) ?? null
      if (!sceneId) return { message: '当前空间场景信息缺失，无法创建角色。' }
      return {
        coordinate: {
          kind: 'space_xyz',
          sceneId,
          x,
          y,
          z
        }
      }
    }

    return { coordinate: createTarget.coordinate }
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault()
    if (!createTarget) {
      setError({ message: '请先在星图中点击选择落点。' })
      return
    }
    if (!realm) {
      setError({ message: '当前宇宙层信息缺失，无法创建角色。' })
      return
    }
    if (!place || place.deletedAt) {
      setError({ message: '落点地点已不可用，请重新选点。' })
      return
    }
    if (!place.allowCharacterCreation) {
      setError({ message: '这个地点不允许创建角色。', code: ERROR_CODES.placeNotAllowed })
      return
    }
    if (snapshot) {
      const active = countActivePlacementsAt(snapshot.placements, realm.id, place.id)
      const capacity = checkPlaceCapacity(place.code, place.maxActiveCharacters, active)
      if (!capacity.ok) {
        const issue = capacity.issues[0]
        setError({
          message: issue?.message ?? '这个地点已经达到角色数量上限。',
          code: issue?.code
        })
        return
      }
    }

    const trimmedName = form.name.trim()
    if (!trimmedName) {
      setError({ message: '请填写设定名。' })
      return
    }

    const ageValue = form.age.trim()
    const ageNumber = ageValue === '' ? null : Number(ageValue)
    if (ageNumber !== null && (!Number.isFinite(ageNumber) || ageNumber < 0)) {
      setError({ message: '年龄需要是非负数字，或留空。' })
      return
    }

    const resolvedCoordinate = resolveCoordinate()
    if ('message' in resolvedCoordinate) {
      setError({ message: resolvedCoordinate.message })
      return
    }

    const parsed = createCharacterInputSchema.safeParse({
      name: trimmedName,
      species: form.species.trim() || undefined,
      avatarMediaId: avatarMediaId ?? undefined,
      ageNumber: ageNumber === null ? null : Math.floor(ageNumber),
      birthdayText: form.birthday.trim() || null,
      message: form.message.trim() || null,
      statusId: form.statusId || undefined,
      realmId: createTarget.realmId,
      placeId: createTarget.placeId,
      coordinate: resolvedCoordinate.coordinate,
      movementScope: 'fixed',
      canonState: 'draft'
    })

    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      setError({ message: issue ? `无法创建角色：${issue.message}。` : '表单内容不符合要求。' })
      return
    }

    setSubmitting(true)
    setError(null)

    try {
      const summary = await createCharacter(parsed.data)
      const nextSceneCode =
        createTarget.realmCode === 'four_d' || isFourDSceneCode(createTarget.sceneCode)
          ? SCENE_CODES.fourDOverview3D
          : createTarget.placeCode === PLACE_CODES.earth ||
              createTarget.sceneCode === SCENE_CODES.realEarth3D
            ? SCENE_CODES.realEarth3D
            : targetKind === 'anchor'
              ? createTarget.sceneCode
              : SCENE_CODES.realSolarSystem3D
      closeCreate()
      setViewMode('3d')
      setAtlasSceneCode(nextSceneCode)
      navigate('/atlas')
      openInspector(summary.id)
      pushToast(`已在${placeName}创建「${summary.name}」。`)
    } catch (submitError) {
      const view = describeArchiveError(submitError)
      setError({ message: view.message, code: view.code })
    } finally {
      setSubmitting(false)
    }
  }

  if (!createTarget) {
    return (
      <div className="overlay" role="presentation">
        <div
          className="overlay__panel"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-character-title"
        >
          <header className="overlay__header">
            <div>
              <h2 className="overlay__title" id="create-character-title">
                创造角色
              </h2>
              <p className="overlay__subtitle">尚未选择落点</p>
            </div>
            <button
              type="button"
              className="icon-button"
              onClick={closeCreate}
              aria-label="关闭创造面板"
              title="关闭"
            >
              <CloseIcon size={16} />
            </button>
          </header>
          <div className="overlay__body">
            <div className="create-placement-empty">
              <p className="create-placement-empty__title">请先在星图中点击选择落点</p>
              <p className="create-preview__note">
                关闭此面板后点击左侧“创造”，再在星图中点击星球表面或空间落点。
              </p>
            </div>
          </div>
          <footer className="create-form__footer">
            <button type="button" className="btn btn--primary" onClick={closeCreate}>
              关闭
            </button>
          </footer>
        </div>
      </div>
    )
  }

  return (
    <div className="overlay" role="presentation">
      <div
        className="overlay__panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-character-title"
      >
        <header className="overlay__header">
          <div>
            <h2 className="overlay__title" id="create-character-title">
              创造角色
            </h2>
            <p className="overlay__subtitle">当前宇宙：{realmDisplayName}</p>
          </div>
          <button
            type="button"
            className="icon-button"
            onClick={requestClose}
            aria-label="关闭创造面板"
            title="关闭"
          >
            <CloseIcon size={16} />
          </button>
        </header>

        <div className="overlay__body">
          <aside className="create-preview" aria-label="位置预览">
            <div className={previewOrbClass}>
              <span>{previewOrbLabel}</span>
            </div>
            <div>
              <p className="create-preview__caption">当前位置预览</p>
              <p className="create-preview__place">落点地点：{placeName}</p>
            </div>
            <div className="create-preview__meta">
              <span>宇宙层：{realmDisplayName}（自动）</span>
              <span>落点状态：已在地图上选择</span>
              <span>{coordinateSummary}</span>
              <span>活动角色：{capacityLabel}</span>
            </div>
            <button
              type="button"
              className="btn btn--sm"
              onClick={reopenPlacementFromOverlay}
              disabled={submitting}
            >
              重新选点
            </button>
            <p className="create-preview__note">
              创建会写入当前打开的本地资料库。落点坐标来自星图选择，可在高级选项中手动微调。
            </p>
          </aside>

          <form className="create-form" onSubmit={handleSubmit} noValidate>
            <div className="create-form__scroll scroll-area">
              {error ? (
                <p className="create-form__error" role="alert">
                  {error.message}
                  {error.code ? <span className="error-code">（{error.code}）</span> : null}
                </p>
              ) : null}

              <div className="create-form__grid">
                <div className="field field--full">
                  <span className="field__label">头像</span>
                  <AvatarField
                    name={form.name}
                    mediaId={avatarMediaId}
                    onChange={setAvatarMediaId}
                    disabled={submitting}
                  />
                </div>

                <label className="field">
                  <span className="field__label">设定名（必填）</span>
                  <input
                    className="input"
                    value={form.name}
                    onChange={(event) => updateField('name', event.target.value)}
                    placeholder="例如：夜弥"
                    maxLength={80}
                    required
                  />
                </label>

                <label className="field">
                  <span className="field__label">物种</span>
                  <input
                    className="input"
                    value={form.species}
                    onChange={(event) => updateField('species', event.target.value)}
                    placeholder="例如：星海游灵"
                    maxLength={80}
                  />
                </label>

                <label className="field">
                  <span className="field__label">状态</span>
                  <select
                    className="select"
                    value={form.statusId}
                    onChange={(event) => updateField('statusId', event.target.value)}
                  >
                    <option value="">默认状态（闲逛中）</option>
                    {(snapshot?.statuses ?? []).map((status) => (
                      <option key={status.id} value={status.id}>
                        {status.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="field">
                  <span className="field__label">年龄</span>
                  <input
                    className="input"
                    inputMode="numeric"
                    value={form.age}
                    onChange={(event) => updateField('age', event.target.value)}
                    placeholder="可留空"
                  />
                </label>

                <label className="field field--full">
                  <span className="field__label">生日</span>
                  <input
                    className="input"
                    value={form.birthday}
                    onChange={(event) => updateField('birthday', event.target.value)}
                    placeholder="支持虚构历法，例如：星历 218 年 4 月 12 日"
                    maxLength={120}
                  />
                </label>

                <label className="field field--full">
                  <span className="field__label">一句话简介</span>
                  <textarea
                    className="textarea"
                    rows={3}
                    value={form.message}
                    onChange={(event) => updateField('message', event.target.value)}
                    placeholder="会用于右侧摘要与搜索结果"
                    maxLength={2000}
                  />
                </label>

                <details className="create-advanced field--full">
                  <summary>高级：手动查看/修改坐标</summary>
                  {targetKind === 'planet' ? (
                    <div className="create-coord-row">
                      <label className="field">
                        <span className="field__label">纬度（-90 ~ 90）</span>
                        <input
                          className="input"
                          inputMode="decimal"
                          value={coordinateDraft.latitude}
                          onChange={(event) => updateCoordinate('latitude', event.target.value)}
                          disabled={submitting}
                        />
                      </label>
                      <label className="field">
                        <span className="field__label">经度（-180 ~ 180）</span>
                        <input
                          className="input"
                          inputMode="decimal"
                          value={coordinateDraft.longitude}
                          onChange={(event) => updateCoordinate('longitude', event.target.value)}
                          disabled={submitting}
                        />
                      </label>
                    </div>
                  ) : targetKind === 'space' ? (
                    <div className="create-coord-row">
                      <label className="field">
                        <span className="field__label">X（-1 ~ 1）</span>
                        <input
                          className="input"
                          inputMode="decimal"
                          value={coordinateDraft.x}
                          onChange={(event) => updateCoordinate('x', event.target.value)}
                          disabled={submitting}
                        />
                      </label>
                      <label className="field">
                        <span className="field__label">Y（-1 ~ 1）</span>
                        <input
                          className="input"
                          inputMode="decimal"
                          value={coordinateDraft.y}
                          onChange={(event) => updateCoordinate('y', event.target.value)}
                          disabled={submitting}
                        />
                      </label>
                      <label className="field">
                        <span className="field__label">Z（-1 ~ 1）</span>
                        <input
                          className="input"
                          inputMode="decimal"
                          value={coordinateDraft.z}
                          onChange={(event) => updateCoordinate('z', event.target.value)}
                          disabled={submitting}
                        />
                      </label>
                    </div>
                  ) : (
                    <p className="field__hint">固定锚点不需要手动坐标输入。</p>
                  )}
                </details>
              </div>
            </div>

            <footer className="create-form__footer">
              <button
                type="button"
                className="btn btn--ghost"
                onClick={requestClose}
                disabled={submitting}
              >
                取消
              </button>
              <button type="submit" className="btn btn--primary" disabled={submitting}>
                {submitting ? '正在创建…' : '创造并放置'}
              </button>
            </footer>
          </form>
        </div>
      </div>
    </div>
  )
}
