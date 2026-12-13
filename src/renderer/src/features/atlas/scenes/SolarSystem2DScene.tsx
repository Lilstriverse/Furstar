import { useMemo } from 'react'
import { PLACE_CODES, type PlaceId } from '@shared/contracts'
import type { AtlasMarker } from '../../atlas-stage/atlas-stage-contract'
import {
  SOLAR_BODIES,
  SOLAR_MAP_RADIUS_PERCENT,
  SOLAR_SYSTEM_ART
} from '../config/solar-system-layout'

interface SolarSystem2DSceneProps {
  markers: AtlasMarker[]
  selectedCharacterId: string | null
  onSelectCharacter: (characterId: AtlasMarker['characterId']) => void
  onSelectPlace: (placeId: PlaceId) => void
  onEnterEarth: () => void
}

type MarkerGroups = Map<string, AtlasMarker[]>

function groupMarkersByPlace(markers: AtlasMarker[]): MarkerGroups {
  const groups: MarkerGroups = new Map()
  for (const marker of markers) {
    const list = groups.get(marker.placeCode)
    if (list) list.push(marker)
    else groups.set(marker.placeCode, [marker])
  }
  return groups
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

export function SolarSystem2DScene({
  markers,
  selectedCharacterId,
  onSelectCharacter,
  onSelectPlace,
  onEnterEarth
}: SolarSystem2DSceneProps): React.JSX.Element {
  const groups = useMemo(() => groupMarkersByPlace(markers), [markers])
  const spaceMarkers = groups.get(PLACE_CODES.solarSystemSpace) ?? []
  const spacePlaceId = spaceMarkers[0]?.placeId ?? null
  const earthMarkers = groups.get(PLACE_CODES.earth) ?? []
  const earthPlaceId = earthMarkers[0]?.placeId ?? null

  return (
    <div className="fa-2d">
      <div className="fa-2d__map">
        <svg className="fa-2d__orbits" viewBox="0 0 100 100" aria-hidden="true">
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

        {SOLAR_BODIES.map((body) => {
          const position = bodyPosition(body.orbitRadius, body.angleDeg)
          const bodyMarkers = groups.get(body.placeCode) ?? []
          const placeId = bodyMarkers[0]?.placeId ?? null
          const names = bodyMarkers.map((marker) => marker.name).join('、')

          const selectPlace = (): void => {
            if (placeId) onSelectPlace(placeId)
          }

          return (
            <div
              key={body.placeCode}
              className="fa-2d__body"
              style={{ left: `${position.x}%`, top: `${position.y}%` }}
            >
              <button
                type="button"
                className="fa-2d__planet"
                disabled={!placeId}
                onClick={selectPlace}
                title={
                  bodyMarkers.length > 0
                    ? `${body.name} · ${bodyMarkers.length} 位角色：${names}`
                    : `${body.name} · 暂无角色`
                }
                aria-label={`${body.name}${bodyMarkers.length > 0 ? `，${bodyMarkers.length} 位角色` : '，暂无角色'}`}
              >
                <span
                  className="fa-2d__dot"
                  style={{ backgroundColor: body.color }}
                  aria-hidden="true"
                />
                <span className="fa-2d__name">{body.name}</span>
              </button>

              {bodyMarkers.length > 0 && (
                <span className="fa-2d__badge" aria-hidden="true">
                  {bodyMarkers.length}
                </span>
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

        <p className="fa-2d__hint">2D 用于浏览与聚合；放置角色请切回 3D 视图。</p>
      </aside>
    </div>
  )
}
