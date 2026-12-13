import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  PLACE_CODES,
  REALM_CODES,
  SCENE_CODES,
  createCharacterInputSchema,
  type PlacementCoordinateInput
} from '@shared/contracts'
import { countActivePlacementsAt, getPlaceCapacity } from '@shared/domain'
import { useArchiveSnapshot } from '@renderer/data/use-archive-data'
import { useArchiveStore } from '@renderer/data/archive-store'
import { describeArchiveError } from '@renderer/data/ipc/furstar-client'
import { useAppUiStore } from '@renderer/ui/app-ui-store'
import { AvatarField } from '@renderer/components/AvatarField'
import { CloseIcon } from '@renderer/components/icons'

type LocationCode = typeof PLACE_CODES.earth | typeof PLACE_CODES.solarSystemSpace

interface CreateFormState {
  name: string
  species: string
  statusId: string
  age: string
  birthday: string
  message: string
}

interface SurfaceDraft {
  latitude: string
  longitude: string
}

interface SpaceDraft {
  x: string
  y: string
  z: string
}

const INITIAL_FORM: CreateFormState = {
  name: '',
  species: '',
  statusId: '',
  age: '',
  birthday: '',
  message: ''
}

/**
 * 只开放两个合法落点：地球表面与太阳系空间。
 * 其他太阳系行星（例如火星）allow_character_creation = false，不在选项内。
 */
const LOCATION_OPTIONS: readonly { code: LocationCode; label: string; hint: string }[] = [
  {
    code: PLACE_CODES.earth,
    label: '地球表面',
    hint: '生成 surface_latlon 坐标，角色会出现在可旋转的地球 3D 球面。'
  },
  {
    code: PLACE_CODES.solarSystemSpace,
    label: '太阳系空间',
    hint: '生成 space_xyz 归一化坐标，角色会出现在太阳系 3D 空间。'
  }
]

const round2 = (value: number): number => Math.round(value * 100) / 100
const randomBetween = (min: number, max: number): number => min + Math.random() * (max - min)

function randomSurface(): SurfaceDraft {
  return {
    latitude: String(round2(randomBetween(-55, 55))),
    longitude: String(round2(randomBetween(-170, 170)))
  }
}

function randomSpace(): SpaceDraft {
  return {
    x: String(round2(randomBetween(-0.72, 0.72))),
    y: String(round2(randomBetween(-0.5, 0.5))),
    z: String(round2(randomBetween(-0.72, 0.72)))
  }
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

  const realmMode = useAppUiStore((state) => state.realmMode)
  const closeCreate = useAppUiStore((state) => state.closeCreate)
  const openInspector = useAppUiStore((state) => state.openInspector)
  const setViewMode = useAppUiStore((state) => state.setViewMode)
  const setAtlasSceneCode = useAppUiStore((state) => state.setAtlasSceneCode)
  const pushToast = useAppUiStore((state) => state.pushToast)

  const [form, setForm] = useState<CreateFormState>(INITIAL_FORM)
  const [locationCode, setLocationCode] = useState<LocationCode>(PLACE_CODES.solarSystemSpace)
  const [surface, setSurface] = useState<SurfaceDraft>(randomSurface)
  const [space, setSpace] = useState<SpaceDraft>(randomSpace)
  const [avatarMediaId, setAvatarMediaId] = useState<string | null>(null)
  const [error, setError] = useState<{ message: string; code?: string } | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const realmCode = realmMode === 'dark' ? REALM_CODES.dark : REALM_CODES.real
  const realm = snapshot?.realms.find((item) => item.code === realmCode) ?? null
  const place = snapshot?.places.find((item) => item.code === locationCode) ?? null
  const solarSceneId =
    snapshot?.scenes.find((scene) => scene.code === SCENE_CODES.realSolarSystem3D)?.id ?? null

  const isEarth = locationCode === PLACE_CODES.earth
  const isDirty =
    Object.values(form).some((value) => value.trim().length > 0) ||
    avatarMediaId !== null ||
    locationCode !== PLACE_CODES.solarSystemSpace

  const capacityLabel = useMemo(() => {
    if (!snapshot || !place || !realm) return '不限'
    const active = countActivePlacementsAt(snapshot.placements, realm.id, place.id)
    const capacity = getPlaceCapacity(place.code, place.maxActiveCharacters)
    return capacity === null ? `不限（当前 ${active}）` : `${active} / ${capacity}`
  }, [snapshot, place, realm])

  const coordinateLabel = isEarth
    ? `纬度 ${surface.latitude || '—'}° · 经度 ${surface.longitude || '—'}°`
    : `X ${space.x || '—'} · Y ${space.y || '—'} · Z ${space.z || '—'}`

  const updateField = <Key extends keyof CreateFormState>(
    key: Key,
    value: CreateFormState[Key]
  ): void => {
    setForm((current) => ({ ...current, [key]: value }))
  }

  const randomizeCoordinate = (): void => {
    setError(null)
    if (isEarth) setSurface(randomSurface())
    else setSpace(randomSpace())
  }

  const requestClose = (): void => {
    if (isDirty && !window.confirm('创建表单还有未保存的内容，确定要关闭吗？')) return
    closeCreate()
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault()
    if (!realm || !place) {
      setError({ message: '当前位置信息缺失，无法创建角色。' })
      return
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

    let coordinate: PlacementCoordinateInput
    if (isEarth) {
      const latitude = parseNumber(surface.latitude)
      const longitude = parseNumber(surface.longitude)
      if (latitude === null || longitude === null) {
        setError({ message: '地球落点需要填写有效经纬度。' })
        return
      }
      coordinate = { kind: 'surface_latlon', latitude, longitude, altitudeKm: 0 }
    } else {
      const x = parseNumber(space.x)
      const y = parseNumber(space.y)
      const z = parseNumber(space.z)
      if (x === null || y === null || z === null || !solarSceneId) {
        setError({ message: '太阳系空间落点需要有效的 X/Y/Z 坐标。' })
        return
      }
      coordinate = { kind: 'space_xyz', sceneId: solarSceneId, x, y, z }
    }

    const parsed = createCharacterInputSchema.safeParse({
      name: trimmedName,
      species: form.species.trim() || undefined,
      avatarMediaId: avatarMediaId ?? undefined,
      ageNumber: ageNumber === null ? null : Math.floor(ageNumber),
      birthdayText: form.birthday.trim() || null,
      message: form.message.trim() || null,
      statusId: form.statusId || undefined,
      realmId: realm.id,
      placeId: place.id,
      coordinate,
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
      closeCreate()
      // 创建成功后直接落在对应场景：地球角色进入地球 3D，空间角色留在太阳系 3D。
      setViewMode('3d')
      setAtlasSceneCode(isEarth ? SCENE_CODES.realEarth3D : SCENE_CODES.realSolarSystem3D)
      navigate('/atlas')
      openInspector(summary.id)
      pushToast(`已在${isEarth ? '地球表面' : '太阳系空间'}创建「${summary.name}」。`)
    } catch (submitError) {
      const view = describeArchiveError(submitError)
      setError({ message: view.message, code: view.code })
    } finally {
      setSubmitting(false)
    }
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
            <p className="overlay__subtitle">
              当前场景：{realm?.name ?? '现实宇宙'} · {place?.name ?? '太阳系空间'}
            </p>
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
            <div
              className={
                isEarth
                  ? 'create-preview__orb create-preview__orb--earth'
                  : 'create-preview__orb create-preview__orb--space'
              }
            >
              <span>{isEarth ? 'EARTH SURFACE' : 'SOLAR SYSTEM SPACE'}</span>
            </div>
            <div>
              <p className="create-preview__caption">当前位置预览</p>
              <p className="create-preview__place">{place?.name ?? '太阳系空间'}</p>
            </div>
            <div className="create-preview__meta">
              <span>宇宙层：{realm?.name ?? '现实宇宙'}（自动）</span>
              <span>坐标：{isEarth ? '经纬度 surface_latlon' : '归一化 space_xyz'}（自动）</span>
              <span>落点：{coordinateLabel}</span>
              <span>活动角色：{capacityLabel}</span>
            </div>
            <button type="button" className="btn btn--sm" onClick={randomizeCoordinate}>
              换一个落点
            </button>
            <p className="create-preview__note">
              创建会写入当前打开的本地资料库。其他太阳系行星（如火星）暂不开放创建。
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

                <label className="field">
                  <span className="field__label">宇宙层（自动）</span>
                  <input className="input" value={realm?.name ?? '现实宇宙'} readOnly />
                </label>

                <label className="field">
                  <span className="field__label">落点地点（必选）</span>
                  <select
                    className="select"
                    value={locationCode}
                    onChange={(event) => {
                      setLocationCode(event.target.value as LocationCode)
                      setError(null)
                    }}
                  >
                    {LOCATION_OPTIONS.map((option) => (
                      <option key={option.code} value={option.code}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>

                {isEarth ? (
                  <>
                    <label className="field">
                      <span className="field__label">纬度（-90 ~ 90）</span>
                      <input
                        className="input"
                        inputMode="decimal"
                        value={surface.latitude}
                        onChange={(event) =>
                          setSurface((current) => ({ ...current, latitude: event.target.value }))
                        }
                      />
                    </label>
                    <label className="field">
                      <span className="field__label">经度（-180 ~ 180）</span>
                      <input
                        className="input"
                        inputMode="decimal"
                        value={surface.longitude}
                        onChange={(event) =>
                          setSurface((current) => ({ ...current, longitude: event.target.value }))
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
                        value={space.x}
                        onChange={(event) =>
                          setSpace((current) => ({ ...current, x: event.target.value }))
                        }
                      />
                    </label>
                    <label className="field">
                      <span className="field__label">Y（-1 ~ 1）</span>
                      <input
                        className="input"
                        inputMode="decimal"
                        value={space.y}
                        onChange={(event) =>
                          setSpace((current) => ({ ...current, y: event.target.value }))
                        }
                      />
                    </label>
                    <label className="field">
                      <span className="field__label">Z（-1 ~ 1）</span>
                      <input
                        className="input"
                        inputMode="decimal"
                        value={space.z}
                        onChange={(event) =>
                          setSpace((current) => ({ ...current, z: event.target.value }))
                        }
                      />
                    </label>
                  </div>
                )}

                <p className="field field--full field__hint">
                  {LOCATION_OPTIONS.find((option) => option.code === locationCode)?.hint}
                </p>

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
