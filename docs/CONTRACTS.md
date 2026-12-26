# Furstar 共享契约（v1.5.0，A0 冻结）

> 真实路径：`src/shared/contracts/**`（旧提示词中的 `packages/contracts`）。  
> 所有权：A0 独占。A1/A2/A3 不得自行新增同名类型或修改通道；需要变更时按第 9 节流程提交请求。  
> 当前契约版本：`CONTRACT_VERSION = '1.5.0'`（Wave 10 本地音乐库契约，2026-12-26）。

## 1. 文件结构

```text
src/shared/contracts/
├── api.ts            # window.furstar 的 API 面
├── app.ts            # AppInfo
├── artwork.ts        # Artist / Artwork / ArtworkMedia / ArtworkCharacter
├── backup.ts         # BackupRun
├── character.ts      # Character / CharacterSummary / CharacterDetail
├── common.ts         # Timestamped / SoftDeletable / MoneyAmount
├── constants.ts      # 宇宙、地点、场景、状态、16:9、错误相关常量
├── errors.ts         # 错误码、中文文案、ApiResult
├── ids.ts            # 语义化 ID 别名
├── inputs.ts         # Zod 输入校验与输入类型
├── ipc.ts            # IpcContract、通道名、请求/响应类型
├── media.ts          # MediaAsset / MediaDerivative
├── music.ts          # AudioTrack / Playlist / PlaylistTrack / MusicLibrary 与音乐输入输出类型
├── place.ts          # Place / PlaceNode
├── placement.ts      # CharacterPlacement / PlacementCoordinate
├── quote.ts          # Quote
├── realm.ts          # Realm / RealmSeed
├── relationship.ts   # Relationship
├── scene.ts          # Scene / SceneDefinition / SceneMarker
├── search.ts         # 搜索查询与结果
├── settings.ts       # UserProfile / AppSettings / SettingsSnapshot
├── status.ts         # Status
├── story.ts          # StoryDocument
├── tag.ts            # Tag / CharacterTag
├── timeline.ts       # TimelineEvent / TimelineEventMedia
├── vault.ts          # VaultStatus / ExportResult / RestorePreview / RestoreResult
└── index.ts          # 统一导出
```

## 2. 领域类型（已冻结）

`Realm`、`Place`、`Scene`、`Character`、`CharacterPlacement`、`Status`、`StoryDocument`、`TimelineEvent`、`Artwork`、`Quote`、`MediaAsset`、`Playlist`、`AppSettings`、`UserProfile`、`Relationship`，以及辅助类型：

- `PlaceNode`、`SceneDefinition`、`SceneMarker`、`CharacterSummary`、`CharacterDetail`
- `TimelineEventMedia`、`ArtworkMedia`、`ArtworkCharacter`、`MediaDerivative`
- `AudioTrack`、`PlaylistTrack`、`MusicLibrary`、`PickAudioResult`、`ImportAudioInput`、`ImportAudioResult`、`AddTrackToPlaylistInput`、`RemoveTrackFromPlaylistInput`、`DeleteTrackInput`、`Tag`、`Artist`
- `SearchFilters`、`SearchQuery`、`SearchResultItem`、`SearchResponse`
- `VaultStatus`、`BackupRun`、`ExportResult`、`RestorePreview`、`RestoreResult`
- `AppInfo`、`NativeModuleCapabilities`

所有 ID 使用语义化字符串别名（UUID/ULID）。名称不承担身份作用。

## 3. 领域常量

| 常量 | 值 / 说明 |
|---|---|
| `REALM_CODES` | `real`、`dark`、`four_d` |
| `REALM_MODE_VALUES` | `base`、`mirror_overlay`、`independent` |
| `INITIAL_SCENE_CODE` | `real_solar_system_3d`（每次启动固定进入） |
| `SCENE_CODES` | 8 个场景代码，见 `constants.ts` |
| `PLACE_CODES` | 现实与四维根地点代码 |
| `ANDROMEDA_BLACK_HOLE_DISPLAY_NAME` | `J0040+41` |
| `STATUS_PRESETS` | 8 个初始状态（闲逛中、睡觉中、探索中、思考中、进食中、玩乐中、独处中、聚会中） |
| `PLACE_CAPACITY_BY_CODE` | 仙女座中心黑洞 = 1；玫瑰星云 = 1 |
| `FOUR_D_PLACEHOLDER_PLANETS` | 9 颗默认占位星球：洄梦、镜潮、弦庭、无岸、星汐、雾垠、岚隙、烛昼、弥光（名称可由用户在四维界面内重命名，页面不得写死） |
| `CHARACTER_CREATION_RULES` | 默认 `fixed` / `draft`、名称与留言长度、地点容量覆盖 |
| `APP_SHELL` | 1600×900 设计画布、1440×810 默认窗口、1280×720 最小窗口、16:9、`#05070D` |
| `CONTRACT_VERSION` | `1.5.0` |
| `ARTWORK_MEDIA_ROLE_VALUES` | `primary`、`attachment` |

规则：

- 页面不得写死状态文案、地点容量或场景分支；必须读取常量/数据。
- 主进程与渲染层共用同一组 16:9 数值。
- 暗宇宙复用现实地点，但角色过滤由 `placement.realmId` 决定。
- 四维宇宙是独立宇宙，只使用自己的地点。

## 4. 统一错误

`errors.ts` 定义：

- `ERROR_CODES`：`VALIDATION_FAILED`、`NOT_FOUND`、`CONFLICT`、`CAPACITY_EXCEEDED`、`PLACEMENT_CONFLICT`、`REALM_MISMATCH`、`PLACE_NOT_ALLOWED`、`COORDINATE_INVALID`、`VAULT_LOCKED`、`VAULT_NOT_FOUND`、`VAULT_INVALID`、`VAULT_PROTECTED`、`UNSUPPORTED_MEDIA`、`DATABASE_ERROR`、`MIGRATION_REQUIRED`、`BACKUP_FAILED`、`RESTORE_FAILED`、`NETWORK_FORBIDDEN`、`INTERNAL`。
- `ERROR_MESSAGES_ZH`：界面可显示的中文文案。
- `ApiResult<T>`：`{ ok: true, data, revision? }` 或 `{ ok: false, error }`。
- `isApiFailure()` 用于类型收窄。

约定：

- 不把堆栈直接暴露给界面。
- 写入操作返回更新后的数据（可带 revision）。
- 渲染层不得自行拼接数据库错误。
- **所有 IPC 方法统一返回 `ApiResult<T>`**；主进程 `IpcRouter` 负责把 `ServiceError` 转成失败信封，未知异常统一 `INTERNAL`。
- preload 对 `ipcRenderer.invoke` 的拒绝做兜底，同样返回 `INTERNAL` 信封。

## 5. IPC 通道与请求/响应

`ipc.ts` 的 `IpcContract` 是唯一真值；`IPC_CHANNELS` 通过 `satisfies Record<string, IpcChannel>` 与其绑定。

| 分组 | 通道 |
|---|---|
| 应用 | `app.info`、`app.quit`、`app.setFullscreen` |
| 资料库 | `vault.open`、`vault.create`、`vault.status`、`vault.pickDirectory`、`vault.export`、`vault.restore` |
| 媒体 | `media.pickImage`、`media.import` |
| 宇宙层 | `realm.list` |
| 场景 | `scene.list`、`scene.get`、`scene.getMarkers` |
| 地点 | `place.tree`、`place.get`、`place.create`、`place.update` |
| 角色 | `character.list`、`character.get`、`character.create`、`character.update`、`character.softDelete`、`character.setPlacement`、`character.getQuotes` |
| 状态 | `status.list`、`status.setCurrent` |
| 故事 | `story.listByCharacter`、`story.create`、`story.update`、`story.reorder`、`story.softDelete` |
| 生命线 | `timeline.listByCharacter`、`timeline.create`、`timeline.update`、`timeline.reorder`、`timeline.attachMedia`、`timeline.listMedia`、`timeline.detachMedia`、`timeline.softDelete` |
| 稿件 | `artwork.list`、`artwork.listByCharacter`、`artwork.create`、`artwork.update`、`artwork.attachMedia`、`artwork.listMedia`、`artwork.detachMedia`、`artwork.softDelete` |
| 画师 | `artist.list`、`artist.create`、`artist.update` |
| 心灵话语 | `quote.listByCharacter`、`quote.create`、`quote.update`、`quote.delete`、`quote.reorder` |
| 关系 | `relationship.list`、`relationship.create`、`relationship.update`、`relationship.delete` |
| 搜索 | `search.query`、`search.rebuildIndex` |
| 设置 | `settings.get`、`settings.updateProfile`、`settings.updateDisplay`、`settings.updateMusic` |
| 音乐 | `music.list`、`music.pickAudio`、`music.importAudio`、`music.addTrackToPlaylist`、`music.removeTrackFromPlaylist`、`music.deleteTrack` |
| 备份 | `backup.create`、`backup.list`、`backup.restorePreview`、`backup.restore` |

实现状态（Wave 4A-P）：

- 主进程已实现 35 个通道：`app.*`、`vault.open/create/status/pickDirectory`、`media.*`、`realm.list`、`scene.*`、`place.*`、`character.*`、`status.*`、`search.*`、`settings.*`、`backup.*`；其余业务通道待 A1。
- `app.info` 返回 `capabilities: { sqlite, sharp }`，由 Electron 主进程真实加载并执行原生模块后填充；`vault` 字段含 `mode` 与 `testVaultPath`，启动时 `configured` 为 false。
- Wave 4A 契约新增且待 A1 实现：
  - `story.softDelete`、`timeline.softDelete`、`timeline.listMedia`、`timeline.detachMedia`、`artwork.list`、`artwork.softDelete`、`artwork.listMedia`、`artwork.detachMedia`；
  - `artist.list`、`artist.create`、`artist.update`；
  - `quote.listByCharacter`、`quote.create`、`quote.update`、`quote.delete`、`quote.reorder`；
  - `relationship.delete`；
  - 既有 Wave 3 合同中的 `story.*`、`timeline.*`、`artwork.*`、`relationship.list/create/update` 转为 Wave 4A 的 A1 实现范围。
- 保存兼容：`character.getQuotes` 保留，语义等价于按角色读取心灵话语；A1 可复用同一仓储实现。
- 废弃但不删除：`vault.export`、`vault.restore`（由 `backup.*` 取代，2.0.0 再移除）。
- Wave 6 契约新增且待 A1 实现：`app.setFullscreen`（请求 `{ fullscreen: boolean }`，响应 `{ fullscreen: boolean }`），供沉浸式全屏星图切换主窗口全屏状态；输入由 `setFullscreenInputSchema` 校验，preload 已转发 `window.furstar.app.setFullscreen`。
- Wave 10 契约新增且已由 A1/A2 实现并合并：`music.list`、`music.pickAudio`、`music.importAudio`、`music.addTrackToPlaylist`、`music.removeTrackFromPlaylist`、`music.deleteTrack`（A1 主进程音乐后端 `32b0a33` / `94b6013`，A2 音乐界面 `e2d25e4` / `1ae18bd` / `207f9cf`）；preload 已转发 `window.furstar.music.*`，`music.url(trackId)` 为同步受控 URL 构造器；完整音乐库 mock 由 A2 补齐。
- Preload 暴露完整 `window.furstar`（`src/shared/contracts/api.ts` 的 `FurstarApi`），不暴露 `ipcRenderer`；每个方法返回 `ApiResult<T>`，`media.url()` 与 `music.url()` 是仅有的同步 URL 构造器。Wave 4A 的 API 分组为 `story`、`timeline`、`artwork`、`artist`、`relationship`、`quote`，全部通过 `ipcRenderer.invoke` 转发到对应通道，不接收任意文件系统路径，也不暴露数据库能力。
- **音频文件不通过 IPC 返回任意文件路径用于播放/读取**：导入后的曲目访问统一通过 `music.url(trackId)` 生成 `furstar-audio://track/<trackId>`。`music.pickAudio` 仅返回用户在原生对话框中选择的待导入源路径，`music.importAudio` 接收该源路径并由主进程校验与复制进资料库。

### 5.1 Wave 4A 新增通道细节

| 通道 | 请求（Zod 输入） | 响应 | 说明 |
|---|---|---|---|
| `story.listByCharacter` | `{ characterId }` | `StoryDocument[]` | 只返回未软删除文档，按 `sortOrder` 升序 |
| `story.create` | `CreateStoryDocumentInput` | `StoryDocument` | `contentJson` 默认空文档 JSON |
| `story.update` | `UpdateStoryDocumentInput` | `StoryDocument` | patch 至少一个字段 |
| `story.reorder` | `{ characterId, orderedIds }` | `StoryDocument[]` | 允许只传部分有序 ID；未列出的同角色未删除文档按原顺序追加；返回重排后的完整列表 |
| `story.softDelete` | `{ documentId }` | `{ documentId, deletedAt }` | 软删除；不级联清空生命线事件的 `storyDocumentId` |
| `timeline.listByCharacter` | `{ characterId }` | `TimelineEvent[]` | 只返回未软删除事件，按 `sortIndex` 升序 |
| `timeline.create` | `CreateTimelineEventInput` | `TimelineEvent` | 默认 `timeKind = 'unknown'` |
| `timeline.update` | `UpdateTimelineEventInput` | `TimelineEvent` | 可改地点与关联故事段 |
| `timeline.reorder` | `{ characterId, orderedIds }` | `TimelineEvent[]` | 允许只传部分有序 ID；未列出的同角色未删除事件按原顺序追加；返回重排后的完整列表 |
| `timeline.attachMedia` | `{ eventId, mediaId, caption?, sortOrder? }` | `TimelineEventMedia` | 媒体必须是已导入的媒体 ID |
| `timeline.listMedia` | `{ eventId }` | `TimelineEventMedia[]` | 读取事件已关联媒体，按 `sortOrder` 升序；供重启后恢复显示 |
| `timeline.detachMedia` | `{ eventId, mediaId }` | `{ eventId, mediaId }` | 解除关联，不删除媒体资产 |
| `timeline.softDelete` | `{ eventId }` | `{ eventId, deletedAt }` | 软删除 |
| `artwork.list` | `{ characterId?, includeDeleted? }` | `Artwork[]` | 资料库总览页使用；默认不返回已删除 |
| `artwork.listByCharacter` | `{ characterId }` | `Artwork[]` | 角色资料页稿件画廊 |
| `artwork.create` | `CreateArtworkInput` | `Artwork` | `characterIds` / `mediaIds` 默认空数组 |
| `artwork.update` | `UpdateArtworkInput` | `Artwork` | patch 至少一个字段 |
| `artwork.attachMedia` | `{ artworkId, mediaId, caption?, sortOrder?, role? }` | `ArtworkMedia` | `role` 省略时主进程按 `attachment` 处理；`primary` 需要调用方显式传入 |
| `artwork.listMedia` | `{ artworkId }` | `ArtworkMedia[]` | 读取稿件已关联媒体，含 `role`（`primary` / `attachment`）与 `sortOrder` |
| `artwork.detachMedia` | `{ artworkId, mediaId }` | `{ artworkId, mediaId }` | 解除关联，不删除媒体资产 |
| `artwork.softDelete` | `{ artworkId }` | `{ artworkId, deletedAt }` | 软删除 |
| `artist.list` | 无 | `Artist[]` | 画师列表 |
| `artist.create` | `{ name, contact?, notes? }` | `Artist` | 名称必填 |
| `artist.update` | `{ artistId, patch: { name?, contact?, notes? } }` | `Artist` | patch 至少一个字段 |
| `quote.listByCharacter` | `{ characterId }` | `Quote[]` | 按 `sortOrder` 升序 |
| `quote.create` | `{ characterId, content, sortOrder? }` | `Quote` | 内容必填、非空白 |
| `quote.update` | `{ quoteId, patch: { content?, sortOrder? } }` | `Quote` | patch 至少一个字段 |
| `quote.delete` | `{ quoteId }` | `{ quoteId }` | 硬删除（`quotes` 无 `deleted_at` 字段） |
| `quote.reorder` | `{ characterId, orderedIds }` | `Quote[]` | 允许只传部分有序 ID；未列出的同角色语录按原顺序追加；返回重排后的完整列表 |
| `relationship.list` | `{ characterId? }` | `Relationship[]` | 省略 `characterId` 返回全部关系 |
| `relationship.create` | `CreateRelationshipInput` | `Relationship` | 严格有向；禁止自指（Zod 拒绝） |
| `relationship.update` | `UpdateRelationshipInput` | `Relationship` | patch 至少一个字段 |
| `relationship.delete` | `{ relationshipId }` | `{ relationshipId }` | 硬删除（`relationships` 无 `deleted_at` 字段） |

约定：

- 上述所有请求均使用 `src/shared/contracts/inputs.ts` 中的 Zod schema；主进程必须再次校验，不能信任渲染层。
- 新通道只接受媒体 ID 或实体 ID，不接受绝对文件路径；媒体导入仍只能走 `media.pickImage` + `media.import`。
- 写入成功后返回更新后的实体或完整有序列表，便于渲染层直接刷新。
- 契约 1.2.1（加法）：`TimelineEvent` 与 `Artwork` 列表/详情响应不嵌入媒体数组；渲染层通过 `timeline.listMedia` / `artwork.listMedia` 读取关联媒体，并用 `ArtworkMedia.role` 识别主图。`detachMedia` 只解除关联，不删除媒体资产。既有请求/响应结构保持不变。
- 契约 1.3.0（加法/常量扩充）：`FOUR_D_PLACEHOLDER_PLANETS` 从 4 颗扩充为 9 颗，新增 `four_d_planet_xingxi`（星汐）、`four_d_planet_wuyin`（雾垠）、`four_d_planet_lanxi`（岚隙）、`four_d_planet_zhuzhou`（烛昼）、`four_d_planet_miguang`（弥光），保留原 4 个代码与名称及排序。IPC 通道与请求/响应结构不变。新资料库 seed 会插入 9 颗；已有资料库重新打开时，seed 的 `ensurePlace` 幂等补齐缺失星球，不覆盖已有名称、颜色、角色位置等用户数据。星球名称可在四维界面内重命名。
- `reorder` 语义：`orderedIds` 中的条目按给定顺序排在最前，同角色未列出的未删除条目保持原有相对顺序追加在其后；未知、已删除或跨角色的 ID 返回 `VALIDATION_FAILED`。A2 刷新列表时应尽量传完整顺序。
- 故事软删除后，生命线事件的 `storyDocumentId` 保留，不级联清空；渲染层在关联故事不存在或已软删除时显示「关联故事已删除/不可用」。
- Wave 4A 无新增数据库迁移；现有 schema 已覆盖全部字段与约束。
- `character.softDelete`（契约 1.4.0，未变更）：请求 `{ characterId }`，响应 `{ characterId, deletedAt }`。界面入口为角色完整资料页的「删除角色」按钮（二次确认）；语义为软删除：设置角色 `deleted_at`、结束当前活动出现记录、移除搜索索引文档，使角色从星图、角色目录和搜索结果中移除；不物理删除角色关联的图片/媒体文件，也不级联删除故事/生命线/稿件/语录等关联内容。当前暂无回收站/恢复界面。

### 5.2 Wave 10 音乐通道细节

契约 1.5.0（加法，版本保持不变）：既有通道、请求/响应语义与数据库结构均不变；已由 A1（主进程音乐后端与 `furstar-audio` 本地协议，`32b0a33` / `94b6013`）与 A2（全局音乐播放器、歌单管理与播放修复，`e2d25e4` / `1ae18bd` / `207f9cf`）实现并合并到 `main`。本地导入支持 mp3 / m4a / ogg / wav / flac，文件复制到 `<资料库>/audio/imported/`。

| 通道 | 请求（Zod 输入） | 响应 | 说明 |
|---|---|---|---|
| `music.list` | 无 | `MusicLibrary` | 返回 `{ playlists, tracks, playlistTracks }` 完整音乐库 |
| `music.pickAudio` | 无 | `PickAudioResult` | 原生音频文件选择；取消时返回 `{ path: null }` |
| `music.importAudio` | `ImportAudioInput`（`musicImportAudioInputSchema`） | `ImportAudioResult` | 导入音频到资料库并加入指定歌单，返回 `{ track, playlistTrack }` |
| `music.addTrackToPlaylist` | `AddTrackToPlaylistInput`（`musicAddTrackToPlaylistInputSchema`） | `PlaylistTrack` | 将已有曲目加入歌单 |
| `music.removeTrackFromPlaylist` | `RemoveTrackFromPlaylistInput`（`musicRemoveTrackFromPlaylistInputSchema`） | `{ playlistId, trackId }` | 仅解除歌单关联 |
| `music.deleteTrack` | `DeleteTrackInput`（`musicDeleteTrackInputSchema`） | `{ trackId }` | 删除曲目 |

约定：

- `FurstarApi.music.url(trackId)` 为同步方法：传入空值返回 `null`，否则返回 `furstar-audio://track/${encodeURIComponent(trackId)}`；不接受路径，不通过 IPC 返回绝对文件路径。音频协议 `furstar-audio` 的解析与文件读取已由 A1 在主进程实现：仅接受 `furstar-audio://track/<uuid>`，拒绝查询串、hash 与额外路径段，storage key 限制在资料库 `audio` 目录内并支持 Range 请求；主进程 CSP 与 `index.html` 静态 CSP 的 `media-src` 均允许 `furstar-audio:`。
- 输入 schema 位于 `src/shared/contracts/inputs.ts`：`musicImportAudioInputSchema`（`sourcePath`、`playlistId`、可选 `title` 1–160 字）、`musicAddTrackToPlaylistInputSchema`、`musicRemoveTrackFromPlaylistInputSchema`、`musicDeleteTrackInputSchema`。
- 曲目字段沿用 `AudioTrack`（`storageKey` 为相对存储键）、`Playlist`（v1 固定 `sequential` 循环）与 `PlaylistTrack`（`sortOrder`）。

## 6. Zod 输入校验

`inputs.ts` 至少包含：

- `placementCoordinateSchema`：`surface_latlon`（纬度 -90..90、经度 -180..180、非负高度）、`space_xyz`（场景 ID + 归一化 [-1,1]）、`anchor`。
- `createCharacterInputSchema` / `updateCharacterInputSchema` / `setPlacementInputSchema` / `listCharactersInputSchema`
- `createPlaceInputSchema` / `updatePlaceInputSchema`
- `sceneMarkersQuerySchema`
- 故事、生命线、稿件、媒体关联输入：`createStoryDocumentInputSchema`、`updateStoryDocumentInputSchema`、`reorderInputSchema`、`createTimelineEventInputSchema`、`updateTimelineEventInputSchema`、`attachMediaInputSchema`、`createArtworkInputSchema`、`updateArtworkInputSchema`
- Wave 4A 输入：`characterIdInputSchema`、`storyDocumentIdInputSchema`、`timelineEventIdInputSchema`、`artworkIdInputSchema`、`quoteIdInputSchema`、`relationshipIdInputSchema`、`listArtworksInputSchema`、`attachTimelineMediaInputSchema`、`attachArtworkMediaInputSchema`、`detachTimelineMediaInputSchema`、`detachArtworkMediaInputSchema`、`createArtistInputSchema`、`updateArtistInputSchema`、`createQuoteInputSchema`、`updateQuoteInputSchema`、`createRelationshipInputSchema`、`updateRelationshipInputSchema`、`listRelationshipsInputSchema`
- `searchQuerySchema`
- `updateProfileInputSchema` / `updateDisplaySettingsInputSchema` / `updateMusicSettingsInputSchema`
- Wave 10 音乐输入：`musicImportAudioInputSchema`、`musicAddTrackToPlaylistInputSchema`、`musicRemoveTrackFromPlaylistInputSchema`、`musicDeleteTrackInputSchema`
- `pickDirectoryInputSchema`（`mode: open | create`）、`pickImageInputSchema`（`purpose: avatar | artwork | timeline`）、`setFullscreenInputSchema`（`fullscreen: boolean`）
- 资料库打开/创建/恢复路径输入

约定：

- 表单提交前可用共享 schema 预校验，但**主进程校验为准**。
- 所有 IPC 输入必须在主进程再次校验。
- 名称必填；位置必须允许创建；容量已满必须返回 `CAPACITY_EXCEEDED`。

## 7. Shared Domain（`src/shared/domain/**`，A1 归属、A0 已建基线）

| 文件 | 内容 |
|---|---|
| `capacity.ts` | 地点容量解析、活动出现记录计数、容量检查 |
| `character.ts` | 跨宇宙能力判断、状态预设解析 |
| `money.ts` | 金额转最小单位与格式化 |
| `placement.ts` | 坐标校验、创建/移动校验、构造与结束出现记录 |
| `realm.ts` | 暗宇宙镜像规则、地点与宇宙层兼容性 |
| `result.ts` | `DomainCheck` 与问题合并 |
| `scene-registry.ts` | 8 个场景的数据驱动注册表、初始场景 |
| `sorting.ts` | 故事/生命线排序、下一个排序值 |
| `visibility.ts` | 按宇宙层过滤活动记录、按地点分组 |

这些函数必须保持纯函数、无 Electron/React/SQLite 依赖。

## 8. 测试与原生模块

- 单元测试：Vitest + Testing Library（开发依赖）。
- `npm test` 运行 `vitest run`；渲染层测试使用 jsdom。
- `npm run typecheck` 同时检查 node、web 与测试项目。
- 原生模块（`better-sqlite3`、`sharp`）不得只依赖 Node 测试：主进程启动时会实际打开内存数据库并完成一次 Sharp PNG 编码，结果通过 `app.info.capabilities` 暴露。
- 渲染进程不得直接调用 Sharp 或数据库；只能通过主进程 IPC。

## 9. 契约变更流程

1. 子 AI 在完成报告中说明需要的字段或通道变更及原因。
2. A0 更新 `src/shared/contracts/**` 与本文档。
3. A0 运行 `npm run typecheck`、`npm test`、`npm run build`。
4. A0 通知受影响的 A1/A2/A3。
5. 变更记录写入 `docs/DECISIONS.md`。

禁止：

- A1/A2/A3 自行新增或修改共享类型。
- 两套同名但结构不同的类型。
- 在渲染层直接访问文件系统、数据库或 `ipcRenderer`。
