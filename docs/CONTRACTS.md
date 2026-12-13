# Furstar 共享契约（v1.1.0，A0 冻结）

> 真实路径：`src/shared/contracts/**`（旧提示词中的 `packages/contracts`）。  
> 所有权：A0 独占。A1/A2/A3 不得自行新增同名类型或修改通道；需要变更时按第 9 节流程提交请求。  
> 当前契约版本：`CONTRACT_VERSION = '1.1.0'`（Wave 3-P）。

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
├── music.ts          # AudioTrack / Playlist / PlaylistTrack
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
- `AudioTrack`、`PlaylistTrack`、`Tag`、`Artist`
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
| `FOUR_D_PLACEHOLDER_PLANETS` | 占位星球：洄梦、镜潮、弦庭、无岸（可改名/增删，页面不得写死） |
| `CHARACTER_CREATION_RULES` | 默认 `fixed` / `draft`、名称与留言长度、地点容量覆盖 |
| `APP_SHELL` | 1600×900 设计画布、1440×810 默认窗口、1280×720 最小窗口、16:9、`#05070D` |
| `CONTRACT_VERSION` | `1.1.0` |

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
| 应用 | `app.info`、`app.quit` |
| 资料库 | `vault.open`、`vault.create`、`vault.status`、`vault.pickDirectory`、`vault.export`、`vault.restore` |
| 媒体 | `media.pickImage`、`media.import` |
| 宇宙层 | `realm.list` |
| 场景 | `scene.list`、`scene.get`、`scene.getMarkers` |
| 地点 | `place.tree`、`place.get`、`place.create`、`place.update` |
| 角色 | `character.list`、`character.get`、`character.create`、`character.update`、`character.softDelete`、`character.setPlacement`、`character.getQuotes` |
| 状态 | `status.list`、`status.setCurrent` |
| 故事 | `story.listByCharacter`、`story.create`、`story.update`、`story.reorder` |
| 生命线 | `timeline.listByCharacter`、`timeline.create`、`timeline.update`、`timeline.reorder`、`timeline.attachMedia` |
| 稿件 | `artwork.listByCharacter`、`artwork.create`、`artwork.update`、`artwork.attachMedia` |
| 关系 | `relationship.list`、`relationship.create`、`relationship.update` |
| 搜索 | `search.query`、`search.rebuildIndex` |
| 设置 | `settings.get`、`settings.updateProfile`、`settings.updateDisplay`、`settings.updateMusic` |
| 备份 | `backup.create`、`backup.list`、`backup.restorePreview`、`backup.restore` |

实现状态（Wave 3-P）：

- 主进程已实现 25 个通道：`app.*`、`vault.open/create/status`、`scene.*`、`place.*`、`character.*`、`status.*`、`backup.*`。
- `app.info` 返回 `capabilities: { sqlite, sharp }`，由 Electron 主进程真实加载并执行原生模块后填充；`vault` 字段新增 `mode` 与 `testVaultPath`，启动时 `configured` 为 false。
- Wave 3 新增但待 A1 实现：`realm.list`、`vault.pickDirectory`、`media.pickImage`、`media.import`。
- 待 A1 实现：`search.*`、`settings.*`，以及 `backup.create('full_export')` 与恢复目录包。
- 冻结不实现：`vault.export`、`vault.restore`（由 `backup.*` 取代）、`story.*`、`timeline.*`、`artwork.*`、`relationship.*`（Wave 4）。
- Preload 暴露完整 `window.furstar`（`src/shared/contracts/api.ts` 的 `FurstarApi`），不暴露 `ipcRenderer`；每个方法返回 `ApiResult<T>`，`media.url()` 是唯一同步构造器。

## 6. Zod 输入校验

`inputs.ts` 至少包含：

- `placementCoordinateSchema`：`surface_latlon`（纬度 -90..90、经度 -180..180、非负高度）、`space_xyz`（场景 ID + 归一化 [-1,1]）、`anchor`。
- `createCharacterInputSchema` / `updateCharacterInputSchema` / `setPlacementInputSchema` / `listCharactersInputSchema`
- `createPlaceInputSchema` / `updatePlaceInputSchema`
- `sceneMarkersQuerySchema`
- 故事、生命线、稿件、媒体关联输入
- `searchQuerySchema`
- `updateProfileInputSchema` / `updateDisplaySettingsInputSchema` / `updateMusicSettingsInputSchema`
- `pickDirectoryInputSchema`（`mode: open | create`）、`pickImageInputSchema`（`purpose: avatar | artwork | timeline`）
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
