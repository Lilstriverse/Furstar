import { useMemo, useState, type CSSProperties } from 'react'
import type { PlaceId, RealmCode } from '@shared/contracts'
import { useArchiveSnapshot } from '@renderer/data/use-archive-data'
import type { AtlasMarker } from '../../atlas-stage/atlas-stage-contract'
import { PlaceMarkerList } from '../components/PlaceOverlays'
import { FourDPlanetRenameDialog } from '../components/FourDPlanetRenameDialog'
import { resolveAtlasTheme } from '../config/atlas-theme'
import { resolveFourDPlanets, type FourDPlanetModel } from '../lib/atlas-data'
import { FOUR_D_BACKDROP_URL } from '../lib/atlas-assets'

interface FourDOverview2DSceneProps {
  markers: AtlasMarker[]
  realmMode: RealmCode
  realmId: string
  selectedCharacterId: string | null
  onSelectCharacter: (characterId: AtlasMarker['characterId']) => void
  onSelectPlace: (placeId: PlaceId) => void
}

interface ChartStar {
  x: number
  y: number
  size: number
  color: string
  opacity: number
}

interface ChartOrbit {
  rx: number
  ry: number
  rotate: number
  color: string
  opacity: number
  width: number
  dash?: string
}

const CHART_ORBITS: readonly ChartOrbit[] = [
  { rx: 9.6, ry: 9.6, rotate: 0, color: '#E8CD9C', opacity: 0.22, width: 0.12, dash: '0.3 1.1' },
  { rx: 12.5, ry: 12.5, rotate: 0, color: '#F0D29B', opacity: 0.32, width: 0.16 },
  { rx: 18, ry: 18, rotate: 0, color: '#E9DFC9', opacity: 0.24, width: 0.14, dash: '0.35 1.25' },
  { rx: 21, ry: 21, rotate: 0, color: '#EBD2A1', opacity: 0.18, width: 0.11, dash: '0.3 1.3' },
  { rx: 23.5, ry: 23.5, rotate: 0, color: '#F0D29B', opacity: 0.28, width: 0.16 },
  { rx: 29, ry: 29, rotate: 0, color: '#B8CFE6', opacity: 0.22, width: 0.12 },
  { rx: 32, ry: 32, rotate: 0, color: '#E8CE9E', opacity: 0.16, width: 0.1, dash: '0.35 1.4' },
  { rx: 34.5, ry: 34.5, rotate: 0, color: '#F0D29B', opacity: 0.24, width: 0.14 },
  { rx: 37, ry: 37, rotate: 0, color: '#E9DFC9', opacity: 0.15, width: 0.1, dash: '0.28 1.2' },
  { rx: 39.5, ry: 39.5, rotate: 0, color: '#E9DFC9', opacity: 0.2, width: 0.12, dash: '0.45 1.4' },
  { rx: 44, ry: 44, rotate: 0, color: '#E6C88F', opacity: 0.2, width: 0.14 },
  { rx: 42, ry: 15, rotate: -24, color: '#F2D5A0', opacity: 0.24, width: 0.15 },
  { rx: 40, ry: 11.5, rotate: 32, color: '#E8DFCB', opacity: 0.2, width: 0.13, dash: '0.4 1.2' },
  { rx: 45, ry: 17, rotate: 68, color: '#BBD4EA', opacity: 0.2, width: 0.12 },
  { rx: 37, ry: 13, rotate: -58, color: '#C9B4E2', opacity: 0.14, width: 0.12 },
  { rx: 46, ry: 21, rotate: 10, color: '#EECB8F', opacity: 0.14, width: 0.12, dash: '1.4 2.4' }
]

const CHART_STARS: readonly ChartStar[] = Array.from({ length: 86 }, (_, index) => {
  const seed = (index * 2654435761) >>> 0
  const x = ((seed % 10000) / 10000) * 96 + 2
  const y = (((seed >>> 13) % 10000) / 10000) * 96 + 2
  const tone = index % 7
  return {
    x,
    y,
    size: 0.12 + (index % 5) * 0.045,
    color: tone === 0 ? '#9FCFE4' : tone === 1 ? '#E6C38A' : tone === 2 ? '#F4EAD8' : '#EFE6D4',
    opacity: 0.22 + ((index * 37) % 50) / 100
  }
})

const CHART_STAR_MARKS: readonly { x: number; y: number; size: number; opacity: number }[] = [
  { x: 12, y: 24, size: 1.4, opacity: 0.68 },
  { x: 84, y: 18, size: 1.1, opacity: 0.58 },
  { x: 20, y: 76, size: 1.25, opacity: 0.55 },
  { x: 78, y: 78, size: 1.5, opacity: 0.64 },
  { x: 46, y: 11, size: 1.0, opacity: 0.52 },
  { x: 10, y: 50, size: 1.1, opacity: 0.5 },
  { x: 90, y: 54, size: 1.0, opacity: 0.5 },
  { x: 54, y: 90, size: 1.2, opacity: 0.56 }
]

const CHART_CONSTELLATIONS: readonly [readonly [number, number], readonly [number, number]][] = [
  [
    [8, 18],
    [12, 24]
  ],
  [
    [12, 24],
    [19, 20]
  ],
  [
    [19, 20],
    [24, 27]
  ],
  [
    [80, 14],
    [84, 18]
  ],
  [
    [84, 18],
    [90, 22]
  ],
  [
    [16, 80],
    [20, 76]
  ],
  [
    [20, 76],
    [25, 81]
  ],
  [
    [74, 74],
    [78, 78]
  ],
  [
    [78, 78],
    [84, 75]
  ]
]

const CHART_TICKS = Array.from({ length: 96 }, (_, index) => {
  const angle = (index / 96) * Math.PI * 2
  const major = index % 8 === 0
  const inner = major ? 44.8 : 45.8
  const outer = major ? 47.3 : 46.7
  return {
    x1: 50 + Math.cos(angle) * inner,
    y1: 50 + Math.sin(angle) * inner,
    x2: 50 + Math.cos(angle) * outer,
    y2: 50 + Math.sin(angle) * outer,
    major,
    index
  }
})

function starPath(x: number, y: number, size: number): string {
  return `M ${x} ${y - size} Q ${x} ${y} ${x + size} ${y} Q ${x} ${y} ${x} ${y + size} Q ${x} ${y} ${x - size} ${y} Q ${x} ${y} ${x} ${y - size} Z`
}

export function FourDOverview2DScene({
  markers,
  realmMode,
  realmId,
  selectedCharacterId,
  onSelectCharacter,
  onSelectPlace
}: FourDOverview2DSceneProps): React.JSX.Element {
  const snapshot = useArchiveSnapshot()
  const theme = resolveAtlasTheme(realmMode)
  const [selectedPlanetId, setSelectedPlanetId] = useState<string | null>(null)
  const [renamingPlanetId, setRenamingPlanetId] = useState<string | null>(null)

  const planets = useMemo(
    () => resolveFourDPlanets(snapshot, markers, realmId),
    [markers, realmId, snapshot]
  )
  const selectedPlanet = planets.find((planet) => planet.placeId === selectedPlanetId) ?? null
  const renamingPlanet = planets.find((planet) => planet.placeId === renamingPlanetId) ?? null

  const selectPlanet = (planet: FourDPlanetModel): void => {
    setSelectedPlanetId(planet.placeId)
    if (planet.placeId) onSelectPlace(planet.placeId)
  }

  const backdropStyle: CSSProperties = {
    backgroundImage: `linear-gradient(180deg, rgba(4, 8, 20, 0.2), rgba(4, 8, 20, 0.52)), url("${FOUR_D_BACKDROP_URL}")`,
    backgroundSize: 'cover',
    backgroundPosition: 'center'
  }

  return (
    <div
      className={`fa-2d fa-2d--${theme.key} fa-2d--four-d`}
      data-theme={theme.key}
      data-realm={realmMode}
      style={backdropStyle}
    >
      <div className="fa-2d__map fa-2d__map--four-d">
        <svg
          className="fa-2d__orbits fa-2d__orbits--four-d"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <defs>
            <radialGradient id="fourD2dCoreGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FFF5DF" stopOpacity="0.92" />
              <stop offset="28%" stopColor="#F0CE92" stopOpacity="0.58" />
              <stop offset="65%" stopColor="#D4A961" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#D4A961" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="fourD2dCoreHalo" cx="50%" cy="50%" r="50%">
              <stop offset="62%" stopColor="#F2D6A4" stopOpacity="0" />
              <stop offset="86%" stopColor="#F2D6A4" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#9ED8E4" stopOpacity="0" />
            </radialGradient>
          </defs>

          <g className="fa-2d__four-d-chart-outer">
            {CHART_ORBITS.map((orbit, index) => (
              <ellipse
                key={`four-d-orbit-${index}`}
                cx="50"
                cy="50"
                rx={orbit.rx}
                ry={orbit.ry}
                transform={`rotate(${orbit.rotate} 50 50)`}
                fill="none"
                stroke={orbit.color}
                strokeOpacity={orbit.opacity}
                strokeWidth={orbit.width}
                strokeDasharray={orbit.dash}
              />
            ))}
          </g>

          <g className="fa-2d__four-d-chart-lines">
            {CHART_TICKS.map((tick) => (
              <line
                key={`four-d-tick-${tick.index}`}
                x1={tick.x1}
                y1={tick.y1}
                x2={tick.x2}
                y2={tick.y2}
                stroke="#F1D6A4"
                strokeOpacity={tick.major ? 0.46 : 0.26}
                strokeWidth={tick.major ? 0.22 : 0.12}
              />
            ))}
            {CHART_CONSTELLATIONS.map(([from, to], index) => (
              <line
                key={`four-d-constellation-${index}`}
                x1={from[0]}
                y1={from[1]}
                x2={to[0]}
                y2={to[1]}
                stroke="#EBD3A4"
                strokeOpacity="0.26"
                strokeWidth="0.14"
              />
            ))}
            {CHART_STARS.map((star, index) => (
              <circle
                key={`four-d-star-${index}`}
                cx={star.x}
                cy={star.y}
                r={star.size}
                fill={star.color}
                fillOpacity={star.opacity}
              />
            ))}
            {CHART_STAR_MARKS.map((mark, index) => (
              <path
                key={`four-d-star-mark-${index}`}
                d={starPath(mark.x, mark.y, mark.size)}
                fill="#F4DDAF"
                fillOpacity={mark.opacity}
              />
            ))}
          </g>

          <g className="fa-2d__four-d-chart-core">
            <circle cx="50" cy="50" r="13.5" fill="url(#fourD2dCoreHalo)" />
            <circle cx="50" cy="50" r="8.5" fill="url(#fourD2dCoreGlow)" />
            <circle
              cx="50"
              cy="50"
              r="6.2"
              fill="none"
              stroke="#F1D29D"
              strokeOpacity="0.48"
              strokeWidth="0.18"
            />
            <circle
              cx="50"
              cy="50"
              r="8.2"
              fill="none"
              stroke="#F1D29D"
              strokeOpacity="0.34"
              strokeWidth="0.16"
              strokeDasharray="0.3 1.1"
            />
            <circle
              cx="50"
              cy="50"
              r="10.6"
              fill="none"
              stroke="#BFD6E8"
              strokeOpacity="0.24"
              strokeWidth="0.14"
            />
            {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => (
              <line
                key={`four-d-core-ray-${angle}`}
                x1={50 + Math.cos((angle * Math.PI) / 180) * 5.2}
                y1={50 + Math.sin((angle * Math.PI) / 180) * 5.2}
                x2={50 + Math.cos((angle * Math.PI) / 180) * (angle % 90 === 0 ? 11.6 : 8.6)}
                y2={50 + Math.sin((angle * Math.PI) / 180) * (angle % 90 === 0 ? 11.6 : 8.6)}
                stroke={angle % 90 === 0 ? '#F3D9A8' : '#D9C9AE'}
                strokeOpacity={angle % 90 === 0 ? 0.38 : 0.24}
                strokeWidth="0.14"
              />
            ))}
            <path
              d="M 50 43.2 Q 50 50 56.8 50 Q 50 50 50 56.8 Q 50 50 43.2 50 Q 50 50 50 43.2 Z"
              fill="#FFF4D8"
              fillOpacity="0.86"
            />
          </g>
        </svg>

        <div className="fa-2d__four-d-core" aria-hidden="true">
          <span className="fa-2d__sun-dot fa-2d__sun-dot--four-d" />
        </div>

        {planets.map((planet, index) => {
          const selected = planet.placeId === selectedPlanetId
          const planetStyle = {
            '--planet-color': planet.color,
            '--planet-size': `${22 + (index % 3) * 4}px`
          } as CSSProperties
          return (
            <div
              key={planet.placeId}
              className="fa-2d__body fa-2d__body--four-d"
              data-place-id={planet.placeId}
              data-place-code={planet.placeCode}
              style={{ left: `${planet.position2d.x}%`, top: `${planet.position2d.y}%` }}
            >
              <button
                type="button"
                className={selected ? 'fa-2d__planet fa-2d__planet--selected' : 'fa-2d__planet'}
                aria-label={planet.name}
                aria-pressed={selected}
                onClick={() => selectPlanet(planet)}
                title={
                  planet.markers.length > 0
                    ? `${planet.name} · ${planet.markers.length} 位角色`
                    : `${planet.name} · 暂无角色`
                }
              >
                <span
                  className={
                    index % 4 === 1
                      ? 'fa-2d__dot fa-2d__dot--four-d fa-2d__dot--four-d-ringed'
                      : 'fa-2d__dot fa-2d__dot--four-d'
                  }
                  style={planetStyle}
                  aria-hidden="true"
                />
                <span className="fa-2d__name">{planet.name}</span>
              </button>
              <button
                type="button"
                className="fa-2d__planet-edit"
                aria-label={`重命名 ${planet.name}`}
                title="重命名星球"
                onClick={(event) => {
                  event.stopPropagation()
                  setRenamingPlanetId(planet.placeId)
                }}
              >
                <svg viewBox="0 0 16 16" width="11" height="11" aria-hidden="true">
                  <path
                    d="M3 13l2.7-.6 7.2-7.2-2.1-2.1L3.6 10.3 3 13z"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>

              {planet.markers.length > 0 && (
                <button
                  type="button"
                  className="fa-2d__badge"
                  title={`${planet.name} · ${planet.markers.length} 位角色`}
                  data-badge-count={planet.markers.length}
                  onClick={(event) => {
                    event.stopPropagation()
                    selectPlanet(planet)
                  }}
                >
                  {planet.markers.length}
                </button>
              )}
            </div>
          )
        })}
      </div>

      <aside className="fa-2d__panel" aria-label="四维宇宙地点摘要">
        <section className="fa-2d__card fa-2d__card--four-d">
          <div className="fa-2d__selection-head">
            <span className="fa-2d__space-title">四维宇宙</span>
            <span className="fa-2d__space-count">{planets.length} 颗星球</span>
          </div>
          <p className="fa-2d__hint">四维宇宙没有星系或区域层级；星球名称与位置来自地点数据。</p>
        </section>

        {selectedPlanet ? (
          <section
            className="fa-2d__card fa-2d__selection fa-2d__card--four-d"
            aria-label="地点角色列表"
          >
            <div className="fa-2d__selection-head">
              <span className="fa-2d__space-title">{selectedPlanet.name} · 角色列表</span>
              <span className="fa-2d__space-count">
                {selectedPlanet.markers.length > 0
                  ? `${selectedPlanet.markers.length} 位角色`
                  : '暂无角色'}
              </span>
            </div>
            <PlaceMarkerList
              markers={selectedPlanet.markers}
              selectedCharacterId={selectedCharacterId}
              onSelectCharacter={onSelectCharacter}
              label={`${selectedPlanet.name} 角色`}
            />
          </section>
        ) : (
          <section className="fa-2d__card fa-2d__card--four-d">
            <p className="fa-2d__hint">点击星球或数字徽标查看该地点的角色列表。</p>
          </section>
        )}
      </aside>

      <div
        className="fa-scene-corner-label fa-scene-corner-label--four-d fa-scene-corner-label--2d"
        aria-label="四维宇宙 2D 星图"
      >
        <span className="fa-scene-corner-label__dot" aria-hidden="true" />
        <span>四维宇宙 · 水彩星图</span>
      </div>

      {renamingPlanet && (
        <FourDPlanetRenameDialog
          key={renamingPlanet.placeId}
          planet={renamingPlanet}
          realmId={realmId}
          onClose={() => setRenamingPlanetId(null)}
        />
      )}
    </div>
  )
}
