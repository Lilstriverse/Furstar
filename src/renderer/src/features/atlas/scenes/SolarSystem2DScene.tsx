import { useMemo, useState } from 'react'
import { PLACE_CODES, type PlaceId, type RealmCode } from '@shared/contracts'
import { useArchiveSnapshot } from '@renderer/data/use-archive-data'
import type { AtlasMarker } from '../../atlas-stage/atlas-stage-contract'
import {
  SOLAR_BODIES,
  SOLAR_MAP_RADIUS_PERCENT,
  SOLAR_SYSTEM_ART
} from '../config/solar-system-layout'
import { resolveAtlasTheme } from '../config/atlas-theme'
import { findPlaceByCode, markersForPlace } from '../lib/atlas-data'

interface SolarSystem2DSceneProps {
  markers: AtlasMarker[]
  realmMode: RealmCode
  selectedCharacterId: string | null
  onSelectCharacter: (characterId: AtlasMarker['characterId']) => void
  onSelectPlace: (placeId: PlaceId) => void
  onEnterEarth: () => void
}

function bodyPosition(
  orbitRadius: number,
  angleDeg: number
): { x: number; y: number; radius: number } {
  const radius = (orbitRadius / SOLAR_SYSTEM_ART.maxOrbitRadius) * SOLAR_MAP_RADIUS_PERCENT
  const angle = (angleDeg * Math.PI) / 180
  return {
    radius,
    x: 50 + Math.cos(angle) * radius,
    y: 50 + Math.sin(angle) * radius
  }
}

/** 用程序化径向渐变模拟行星受光面与球体体积，不引入图片素材。 */
function planetDotBackground(color: string): string {
  return `radial-gradient(circle at 32% 27%, rgba(255, 255, 255, 0.96), ${color} 46%, #05070d 118%)`
}

export function SolarSystem2DScene({
  markers,
  realmMode,
  selectedCharacterId,
  onSelectCharacter,
  onSelectPlace,
  onEnterEarth
}: SolarSystem2DSceneProps): React.JSX.Element {
  const snapshot = useArchiveSnapshot()
  const theme = resolveAtlasTheme(realmMode)
  const [selectedCode, setSelectedCode] = useState<string | null>(null)

  const placesByCode = useMemo(() => {
    const map = new Map<string, { id: string; name: string }>()
    for (const body of SOLAR_BODIES) {
      const place = findPlaceByCode(snapshot, body.placeCode)
      if (place) map.set(body.placeCode, { id: place.id, name: place.name })
    }
    const spacePlace = findPlaceByCode(snapshot, PLACE_CODES.solarSystemSpace)
    if (spacePlace)
      map.set(PLACE_CODES.solarSystemSpace, { id: spacePlace.id, name: spacePlace.name })
    const earthPlace = findPlaceByCode(snapshot, PLACE_CODES.earth)
    if (earthPlace) map.set(PLACE_CODES.earth, { id: earthPlace.id, name: earthPlace.name })
    return map
  }, [snapshot])

  const bodyModels = useMemo(
    () =>
      SOLAR_BODIES.map((body) => {
        const place = placesByCode.get(body.placeCode)
        const bodyMarkers = markersForPlace(markers, place?.id ?? null, body.placeCode)
        const placeId = bodyMarkers[0]?.placeId ?? place?.id ?? null
        return { body, placeId, markers: bodyMarkers }
      }),
    [markers, placesByCode]
  )

  const spacePlace = placesByCode.get(PLACE_CODES.solarSystemSpace)
  const spaceMarkers = markersForPlace(
    markers,
    spacePlace?.id ?? null,
    PLACE_CODES.solarSystemSpace
  )
  const spacePlaceId = spaceMarkers[0]?.placeId ?? spacePlace?.id ?? null

  const earthPlace = placesByCode.get(PLACE_CODES.earth)
  const earthMarkers = markersForPlace(markers, earthPlace?.id ?? null, PLACE_CODES.earth)
  const earthPlaceId = earthMarkers[0]?.placeId ?? earthPlace?.id ?? null

  const selectedBody =
    selectedCode && selectedCode !== PLACE_CODES.solarSystemSpace
      ? (bodyModels.find((item) => item.body.placeCode === selectedCode) ?? null)
      : null

  const selectBody = (placeCode: string, placeId: string | null): void => {
    setSelectedCode(placeCode)
    if (placeId) onSelectPlace(placeId)
  }

  return (
    <div className={`fa-2d fa-2d--${theme.key}`} data-theme={theme.key} data-realm={realmMode}>
      <div className="fa-2d__map">
        <svg
          className="fa-2d__orbits"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {SOLAR_BODIES.map((body) => (
            <circle
              key={`orbit-${body.placeCode}`}
              cx="50"
              cy="50"
              r={bodyPosition(body.orbitRadius, body.angleDeg).radius}
              className={body.entersEarth ? 'fa-2d__orbit fa-2d__orbit--earth' : 'fa-2d__orbit'}
            />
          ))}
          <circle cx="50" cy="50" r="2.6" className="fa-2d__orbit fa-2d__orbit--sun" />
        </svg>

        <div className="fa-2d__sun">
          <span className="fa-2d__sun-dot" aria-hidden="true" />
          <span className="fa-2d__sun-name">太阳</span>
        </div>

        {bodyModels.map(({ body, placeId, markers: bodyMarkers }) => {
          const position = bodyPosition(body.orbitRadius, body.angleDeg)
          const names = bodyMarkers.map((marker) => marker.name).join('、')
          const isSelected = selectedCode === body.placeCode

          return (
            <div
              key={body.placeCode}
              className={`fa-2d__body fa-2d__body--${body.placeCode}`}
              data-place-code={body.placeCode}
              data-place-id={placeId ?? undefined}
              style={{ left: `${position.x}%`, top: `${position.y}%` }}
            >
              <button
                type="button"
                className={isSelected ? 'fa-2d__planet fa-2d__planet--selected' : 'fa-2d__planet'}
                disabled={!placeId}
                onClick={() => selectBody(body.placeCode, placeId)}
                title={
                  bodyMarkers.length > 0
                    ? `${body.name} · ${bodyMarkers.length} 位角色：${names}`
                    : `${body.name} · 暂无角色`
                }
                aria-label={`${body.name}${bodyMarkers.length > 0 ? `，${bodyMarkers.length} 位角色` : '，暂无角色'}`}
              >
                <span
                  className={`fa-2d__dot fa-2d__dot--${body.placeCode}`}
                  style={{
                    background: planetDotBackground(body.color),
                    boxShadow: `0 0 14px ${body.color}66`
                  }}
                  aria-hidden="true"
                />
                <span className="fa-2d__name">{body.name}</span>
              </button>

              {bodyMarkers.length > 0 && (
                <button
                  type="button"
                  className="fa-2d__badge"
                  title={`${body.name} · ${bodyMarkers.length} 位角色`}
                  data-badge-count={bodyMarkers.length}
                  onClick={(event) => {
                    event.stopPropagation()
                    selectBody(body.placeCode, placeId)
                  }}
                >
                  {bodyMarkers.length}
                </button>
              )}
            </div>
          )
        })}
      </div>

      <aside className="fa-2d__panel" aria-label="太阳系地点摘要">
        <section className="fa-2d__card">
          <button
            type="button"
            className="fa-2d__space-head"
            disabled={!spacePlaceId}
            onClick={() => {
              setSelectedCode(PLACE_CODES.solarSystemSpace)
              if (spacePlaceId) onSelectPlace(spacePlaceId)
            }}
          >
            <span className="fa-2d__space-title">太阳系空间</span>
            <span className="fa-2d__space-count">
              {spaceMarkers.length > 0 ? `${spaceMarkers.length} 位角色` : '暂无角色'}
            </span>
          </button>

          {spaceMarkers.length > 0 && (
            <ul className="fa-2d__space-list">
              {spaceMarkers.slice(0, 3).map((marker) => (
                <li key={marker.characterId}>
                  <button
                    type="button"
                    className={
                      marker.characterId === selectedCharacterId
                        ? 'fa-2d__space-character fa-2d__space-character--selected'
                        : 'fa-2d__space-character'
                    }
                    aria-label={marker.name}
                    onClick={() => onSelectCharacter(marker.characterId)}
                  >
                    <span>{marker.name}</span>
                    <span className="fa-2d__space-status" style={{ color: marker.statusColor }}>
                      {marker.statusLabel}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          {spaceMarkers.length > 3 && (
            <p className="fa-2d__space-more">还有 {spaceMarkers.length - 3} 位角色</p>
          )}
        </section>

        <section className="fa-2d__card">
          <button
            type="button"
            className="fa-2d__space-head"
            disabled={!earthPlaceId}
            onClick={() => {
              setSelectedCode(PLACE_CODES.earth)
              if (earthPlaceId) onSelectPlace(earthPlaceId)
            }}
          >
            <span className="fa-2d__space-title">地球</span>
            <span className="fa-2d__space-count">
              {earthMarkers.length > 0 ? `${earthMarkers.length} 位角色` : '暂无角色'}
            </span>
          </button>
          <button type="button" className="fa-2d__enter" onClick={onEnterEarth}>
            进入地球 3D
          </button>
        </section>

        {selectedBody && (
          <section className="fa-2d__card fa-2d__selection" aria-label="地点角色列表">
            <div className="fa-2d__selection-head">
              <span className="fa-2d__space-title">{selectedBody.body.name} · 角色列表</span>
              <span className="fa-2d__space-count">
                {selectedBody.markers.length > 0
                  ? `${selectedBody.markers.length} 位角色`
                  : '暂无角色'}
              </span>
            </div>
            {selectedBody.markers.length > 0 ? (
              <ul className="fa-2d__space-list">
                {selectedBody.markers.map((marker) => (
                  <li key={marker.characterId}>
                    <button
                      type="button"
                      className={
                        marker.characterId === selectedCharacterId
                          ? 'fa-2d__space-character fa-2d__space-character--selected'
                          : 'fa-2d__space-character'
                      }
                      aria-label={marker.name}
                      onClick={() => onSelectCharacter(marker.characterId)}
                    >
                      <span>{marker.name}</span>
                      <span className="fa-2d__space-status" style={{ color: marker.statusColor }}>
                        {marker.statusLabel}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="fa-2d__empty">这个地点暂无角色。</p>
            )}
          </section>
        )}

        <p className="fa-2d__hint">2D 用于浏览与聚合；放置角色请切回 3D 视图。</p>
      </aside>
    </div>
  )
}
