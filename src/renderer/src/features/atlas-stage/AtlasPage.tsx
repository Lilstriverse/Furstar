import { useMemo } from 'react'
import { REALM_CODES, SCENE_CODES } from '@shared/contracts'
import { getSceneDefinition } from '@shared/domain'
import { getPlaceDisplayName } from '@renderer/data/archive-view'
import { useArchiveSnapshot, useCharacterRows } from '@renderer/data/use-archive-data'
import { useAppUiStore } from '@renderer/ui/app-ui-store'
import { resolveSceneRealmCode } from '@renderer/ui/scene-display'
import { AtlasStage } from '@renderer/features/atlas/AtlasStage'
import type { AtlasMarker, AtlasStageEvents, PlacementPick } from './atlas-stage-contract'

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
  const placementMode = useAppUiStore((state) => state.placementMode)
  const openCreateWithTarget = useAppUiStore((state) => state.openCreateWithTarget)
  const cancelPlacementMode = useAppUiStore((state) => state.cancelPlacementMode)

  const scene = getSceneDefinition(atlasSceneCode)
  // 四维场景使用自己的独立宇宙层；其余场景再按现实/暗宇宙开关映射。
  const activeRealmCode = resolveSceneRealmCode(atlasSceneCode, realmMode)
  const realmId = snapshot?.realms.find((realm) => realm.code === activeRealmCode)?.id ?? ''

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
      onPlacementPick: (pick: PlacementPick) => {
        const realm = snapshot?.realms.find((item) => item.code === activeRealmCode) ?? null
        if (!realm) {
          pushToast('未找到落点所属宇宙，无法创建角色。', 'warning')
          return
        }
        const place =
          snapshot?.places.find(
            (item) =>
              !item.deletedAt &&
              item.code === pick.placeCode &&
              (activeRealmCode === REALM_CODES.dark || item.realmId === realm.id)
          ) ??
          snapshot?.places.find((item) => !item.deletedAt && item.code === pick.placeCode) ??
          null
        if (!place) {
          pushToast(`未找到落点地点「${pick.placeCode}」，请重新选择。`, 'warning')
          return
        }
        openCreateWithTarget({
          realmId: realm.id,
          realmCode: activeRealmCode,
          placeId: place.id,
          placeCode: place.code,
          placeName: place.name,
          coordinate: pick.coordinate,
          sceneCode: atlasSceneCode
        })
      },
      onBackToOverview: () => {
        // A3 只回报“回到总览”，场景状态由外壳统一维护，避免两边各自重置。
        setAtlasSceneCode(
          viewMode === '2d' ? SCENE_CODES.realSolarSystem2D : SCENE_CODES.realSolarSystem3D
        )
        pushToast('已回到太阳系总览。')
      }
    }),
    [
      activeRealmCode,
      atlasSceneCode,
      openCreateWithTarget,
      openInspector,
      pushToast,
      setAtlasSceneCode,
      setViewMode,
      snapshot,
      viewMode
    ]
  )

  return (
    <div className="page page--atlas">
      <AtlasStage
        sceneCode={scene?.code ?? atlasSceneCode}
        realmId={realmId}
        realmMode={activeRealmCode}
        viewMode={viewMode}
        selectedCharacterId={selectedCharacterId}
        markers={markers}
        events={events}
        placementMode={placementMode !== null}
      />
      {placementMode ? (
        <div className="atlas-placement-hint" role="status">
          <span>创造模式：点击星球表面选择落点；按 Esc 取消</span>
          <button
            type="button"
            className="btn btn--sm"
            onClick={cancelPlacementMode}
            aria-label="取消选点"
          >
            取消选点
          </button>
        </div>
      ) : null}
    </div>
  )
}
