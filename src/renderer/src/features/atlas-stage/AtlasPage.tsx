import { useMemo } from 'react'
import { SCENE_CODES, REALM_CODES } from '@shared/contracts'
import { getSceneDefinition } from '@shared/domain'
import { getPlaceDisplayName } from '@renderer/data/archive-view'
import { useArchiveSnapshot, useCharacterRows } from '@renderer/data/use-archive-data'
import { useAppUiStore } from '@renderer/ui/app-ui-store'
import { AtlasStage } from '@renderer/features/atlas/AtlasStage'
import type { AtlasMarker, AtlasStageEvents } from './atlas-stage-contract'

export function AtlasPage(): React.JSX.Element {
  const snapshot = useArchiveSnapshot()
  const rows = useCharacterRows()

  const viewMode = useAppUiStore((state) => state.viewMode)
  const atlasSceneCode = useAppUiStore((state) => state.atlasSceneCode)
  const realmMode = useAppUiStore((state) => state.realmMode)
  const selectedCharacterId = useAppUiStore((state) => state.inspectorCharacterId)
  const setViewMode = useAppUiStore((state) => state.setViewMode)
  const setAtlasSceneCode = useAppUiStore((state) => state.setAtlasSceneCode)
  const openInspector = useAppUiStore((state) => state.openInspector)
  const pushToast = useAppUiStore((state) => state.pushToast)

  const scene = getSceneDefinition(atlasSceneCode)
  const realmCode = realmMode === 'dark' ? REALM_CODES.dark : REALM_CODES.real
  const realmId = snapshot?.realms.find((realm) => realm.code === realmCode)?.id ?? ''

  const markers = useMemo<AtlasMarker[]>(
    () =>
      rows.flatMap((row) => {
        const { character, summary, placement, place } = row
        if (!placement || !place) return []

        return [
          {
            characterId: character.id,
            name: character.name,
            avatarMediaId: character.avatarMediaId,
            statusId: summary.statusId,
            statusLabel: summary.statusLabel,
            statusColor: summary.statusColor,
            realmId: placement.realmId,
            placeId: placement.placeId,
            placeName: summary.placeName,
            latitude: placement.latitude,
            longitude: placement.longitude,
            positionX: placement.positionX,
            positionY: placement.positionY,
            positionZ: placement.positionZ,
            placeCode: place.code
          }
        ]
      }),
    [rows]
  )

  const events = useMemo<AtlasStageEvents>(
    () => ({
      onSelectCharacter: (characterId) => openInspector(characterId),
      onSelectPlace: (placeId) => {
        const place = snapshot?.places.find((item) => item.id === placeId)
        pushToast(place ? `已在星图中选中地点：${getPlaceDisplayName(place)}` : '已选中地点。')
      },
      onViewModeChange: (mode) => setViewMode(mode),
      onSceneChange: (sceneCode) => setAtlasSceneCode(sceneCode),
      onBackToOverview: () => {
        // A3 只回报“回到总览”，场景状态由外壳统一维护，避免两边各自重置。
        setAtlasSceneCode(
          viewMode === '2d' ? SCENE_CODES.realSolarSystem2D : SCENE_CODES.realSolarSystem3D
        )
        pushToast('已回到太阳系总览。')
      }
    }),
    [openInspector, pushToast, setAtlasSceneCode, setViewMode, snapshot, viewMode]
  )

  return (
    <div className="page page--atlas">
      <AtlasStage
        sceneCode={scene?.code ?? atlasSceneCode}
        realmId={realmId}
        realmMode={realmMode}
        viewMode={viewMode}
        selectedCharacterId={selectedCharacterId}
        markers={markers}
        events={events}
      />
    </div>
  )
}
