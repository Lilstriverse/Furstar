import { useEffect, useMemo, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import type { PlaceId, RealmCode } from '@shared/contracts'
import { useArchiveSnapshot } from '@renderer/data/use-archive-data'
import { useAppUiStore } from '@renderer/ui/app-ui-store'
import type { AtlasMarker, PlacementPick } from '../../atlas-stage/atlas-stage-contract'
import { FourDBackdrop } from '../components/FourDBackdrop'
import { FourDCenterCore } from '../components/FourDCenterCore'
import { FourDOrbitalField } from '../components/FourDOrbitalField'
import { FourDPlanet } from '../components/FourDPlanet'
import { FourDPlanetRenameDialog } from '../components/FourDPlanetRenameDialog'
import { FourDRibbons } from '../components/FourDRibbons'
import { FourDStarDust } from '../components/FourDStarDust'
import { FourDTesseract } from '../components/FourDTesseract'
import { CinematicPostFx } from '../components/PostFx'
import { PlaceMarkerList } from '../components/PlaceOverlays'
import { useDocumentVisible } from '../hooks/use-document-visible'
import { resolveAtlasTheme, type AtlasTheme } from '../config/atlas-theme'
import { FOUR_D_CAMERA } from '../config/universe-layout'
import { resolveFourDPlanets, type FourDPlanetModel } from '../lib/atlas-data'
import { createFourDSelectionRingTexture } from '../lib/four-d-textures'

interface FourDOverviewSceneProps {
  markers: AtlasMarker[]
  realmMode: RealmCode
  realmId: string
  selectedCharacterId: string | null
  onSelectCharacter: (characterId: AtlasMarker['characterId']) => void
  onSelectPlace: (placeId: PlaceId) => void
  placementMode?: boolean
  onPickPlacement?: (pick: PlacementPick) => void
}

const GL_OPTIONS = {
  antialias: true,
  alpha: false,
  powerPreference: 'high-performance'
} as const

function FourDContent({
  planets,
  theme,
  selectedPlanetId,
  selectedCharacterId,
  placementMode,
  onPickPlacement,
  onSelectPlanet,
  onSelectCharacter
}: {
  planets: FourDPlanetModel[]
  theme: AtlasTheme
  selectedPlanetId: string | null
  selectedCharacterId: string | null
  placementMode?: boolean
  onPickPlacement?: (pick: PlacementPick) => void
  onSelectPlanet: (planet: FourDPlanetModel) => void
  onSelectCharacter: (characterId: AtlasMarker['characterId']) => void
}): React.JSX.Element {
  const sphereGeometry = useMemo(() => new THREE.SphereGeometry(1, 96, 64), [])
  const selectionRingTexture = useMemo(() => createFourDSelectionRingTexture(), [])

  useEffect(
    () => () => {
      sphereGeometry.dispose()
      selectionRingTexture.dispose()
    },
    [selectionRingTexture, sphereGeometry]
  )

  return (
    <>
      <color attach="background" args={[theme.background]} />
      <FourDBackdrop />
      <ambientLight intensity={theme.fourD.ambient} />
      <directionalLight
        position={[5, 7, 6]}
        intensity={theme.fourD.keyIntensity}
        color={theme.fourD.keyColor}
      />
      <directionalLight
        position={[-5, -2, -4]}
        intensity={theme.fourD.fillIntensity}
        color={theme.fourD.fillColor}
      />

      <FourDStarDust />
      <FourDRibbons />
      <FourDOrbitalField />
      <FourDCenterCore />
      <FourDTesseract />

      {planets.map((planet, index) => (
        <FourDPlanet
          key={planet.placeId}
          planet={planet}
          index={index}
          theme={theme}
          selected={planet.placeId === selectedPlanetId}
          selectedCharacterId={selectedCharacterId}
          totalPlanets={planets.length}
          sphereGeometry={sphereGeometry}
          selectionRingTexture={selectionRingTexture}
          placementMode={placementMode}
          onPickPlacement={onPickPlacement}
          onSelectPlanet={onSelectPlanet}
          onSelectCharacter={onSelectCharacter}
        />
      ))}

      <CinematicPostFx
        bloomThreshold={0.84}
        bloomSmoothing={0.24}
        bloomIntensity={0.3}
        bloomRadius={0.5}
        bloomLevels={5}
        resolutionScale={1}
      />

      <OrbitControls
        makeDefault
        enableDamping
        dampingFactor={0.08}
        enablePan={false}
        minDistance={FOUR_D_CAMERA.minDistance}
        maxDistance={FOUR_D_CAMERA.maxDistance}
        minPolarAngle={FOUR_D_CAMERA.minPolarAngle}
        maxPolarAngle={FOUR_D_CAMERA.maxPolarAngle}
        minAzimuthAngle={FOUR_D_CAMERA.minAzimuthAngle}
        maxAzimuthAngle={FOUR_D_CAMERA.maxAzimuthAngle}
        rotateSpeed={0.34}
        zoomSpeed={0.55}
      />
    </>
  )
}

export function FourDOverviewScene({
  markers,
  realmMode,
  realmId,
  selectedCharacterId,
  onSelectCharacter,
  onSelectPlace,
  placementMode,
  onPickPlacement
}: FourDOverviewSceneProps): React.JSX.Element {
  const visible = useDocumentVisible()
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

  return (
    <div
      className={`fa-scene fa-scene--${theme.key} fa-4d`}
      data-theme={theme.key}
      data-realm={realmMode}
    >
      <Canvas
        className="furstar-atlas__canvas"
        dpr={[1.5, 2]}
        frameloop={visible ? 'always' : 'never'}
        gl={GL_OPTIONS}
        camera={{
          position: FOUR_D_CAMERA.position,
          fov: FOUR_D_CAMERA.fov,
          near: 0.1,
          far: 360
        }}
      >
        <FourDContent
          planets={planets}
          theme={theme}
          selectedPlanetId={selectedPlanetId}
          selectedCharacterId={selectedCharacterId}
          placementMode={placementMode}
          onPickPlacement={onPickPlacement}
          onSelectPlanet={selectPlanet}
          onSelectCharacter={onSelectCharacter}
        />
      </Canvas>

      <div className="fa-4d__overlay">
        <aside className="fa-panel fa-4d__legend" aria-label="四维星球列表">
          <h2 className="fa-panel__title">四维星球</h2>
          {planets.length > 0 ? (
            <ul className="fa-4d__planet-list">
              {planets.map((planet) => {
                const selected = planet.placeId === selectedPlanetId
                return (
                  <li key={planet.placeId} className="fa-4d__planet-row">
                    <button
                      type="button"
                      className={
                        selected
                          ? 'fa-4d__planet-button fa-4d__planet-button--selected'
                          : 'fa-4d__planet-button'
                      }
                      aria-label={planet.name}
                      aria-pressed={selected}
                      data-place-id={planet.placeId}
                      data-place-code={planet.placeCode}
                      onClick={() => selectPlanet(planet)}
                    >
                      <span
                        className="fa-total__dot"
                        style={{ backgroundColor: planet.color }}
                        aria-hidden="true"
                      />
                      <span className="fa-4d__planet-name">{planet.name}</span>
                      {planet.markers.length > 0 && (
                        <span className="fa-4d__count" aria-hidden="true">
                          {planet.markers.length}
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      className="fa-4d__planet-edit"
                      aria-label={`重命名 ${planet.name}`}
                      title="重命名星球"
                      onClick={() => setRenamingPlanetId(planet.placeId)}
                    >
                      <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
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
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="fa-panel__empty">暂无四维星球。</p>
          )}
        </aside>

        {selectedPlanet && (
          <section className="fa-panel fa-4d__selection" aria-label="地点角色列表">
            <h2 className="fa-panel__title">{selectedPlanet.name} · 角色列表</h2>
            <button
              type="button"
              className="fa-button fa-button--primary fa-4d__create"
              onClick={() =>
                useAppUiStore.getState().beginPlacementMode({
                  preferredPlaceId: selectedPlanet.placeId,
                  preferredPlaceCode: selectedPlanet.placeCode
                })
              }
            >
              在该星球创造角色
            </button>
            <PlaceMarkerList
              markers={selectedPlanet.markers}
              selectedCharacterId={selectedCharacterId}
              onSelectCharacter={onSelectCharacter}
              label={`${selectedPlanet.name} 角色`}
            />
          </section>
        )}

        <div
          className="fa-scene-corner-label fa-scene-corner-label--four-d"
          aria-label="四维宇宙 3D"
        >
          <span className="fa-scene-corner-label__dot" aria-hidden="true" />
          <span>四维宇宙 · 高维星图</span>
        </div>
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
