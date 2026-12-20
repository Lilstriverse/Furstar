# Furstar 数据模型（v1，从 ARCHITECTURE v1.1 第 10 章提取）

> 本文件是 `docs/ARCHITECTURE.md` 第 10 章的派生摘要，用于 A1/A4 快速查阅。  
> 如与 `ARCHITECTURE.md` 冲突，以架构文档为准，并把冲突记录到 `docs/DECISIONS.md`。

## 1. 基本规则

- 引擎：SQLite，文件 `FurstarVault/db/furstar.sqlite3`。
- 主进程单连接；所有写操作使用事务；启用外键；使用 WAL。
- 所有表包含 `created_at`、`updated_at`；需要保护的实体使用 `deleted_at` 软删除。
- 所有 ID 使用 UUID/ULID；名称不承担身份作用。
- 结构版本记录在 `schema_migrations`。
- 时间统一存 ISO 8601；虚构时间使用文本字段，不强行转成日期。
- 备份使用 SQLite backup API 或 `VACUUM INTO`，不直接复制正在写入的 WAL 文件。
- 金额使用整数最小货币单位（如分）+ 币种，不使用浮点数。
- 原始媒体只读；缩略图、展示图、头像属于可重建派生文件。
- 数据库不保存机器专属绝对路径。

## 2. 核心表

### `realms` 宇宙层

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | TEXT PK | 稳定 ID |
| `code` | TEXT UNIQUE | `real` / `dark` / `four_d` |
| `name` | TEXT | 显示名称 |
| `mode` | TEXT | `base` / `mirror_overlay` / `independent` |
| `base_realm_id` | TEXT NULL | 暗宇宙指向现实层 |
| `theme_key` | TEXT | 视觉主题 |
| `default_playlist_id` | TEXT NULL | 默认歌单 |
| `description` | TEXT | 说明 |
| `sort_order` | INTEGER | 显示顺序 |
| `created_at` / `updated_at` | TEXT | 时间 |

约束：`dark` 必须是 `mirror_overlay` 且 `base_realm_id = real`；四维宇宙是 `independent`；三个默认宇宙不可删除。

### `places` 地点

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | TEXT PK | 稳定 ID |
| `realm_id` | TEXT FK | 所属宇宙层；现实地点属于 `real` |
| `parent_id` | TEXT NULL FK | 自引用地点树 |
| `code` | TEXT | 稳定代码，例如 `earth` |
| `name` / `name_en` | TEXT | 显示名称 |
| `place_type` | TEXT | universe / galaxy / constellation / nebula / star_system / star / planet / black_hole / space_zone / other |
| `description` | TEXT | 设定说明 |
| `allow_character_creation` | INTEGER | 0/1 |
| `max_active_characters` | INTEGER NULL | NULL 表示不限 |
| `display_color` | TEXT NULL | 星图配色 |
| `icon_media_id` | TEXT NULL | 图标 |
| `map_config_json` | TEXT | 轨道、锚点、显示比例等 |
| `sort_order` | INTEGER | 排序 |
| `created_at` / `updated_at` / `deleted_at` | TEXT | 生命周期 |

关键规则：

- 太阳系其他行星 `allow_character_creation = 0`；地球、太阳系空间、四维星球允许创建。
- 仙女座中心黑洞、玫瑰星云当前上限为 1（配置值，不写死在页面）。
- 容量计数范围是“当前宇宙层 + 地点”。
- 暗宇宙复用现实地点，以 `character_placements.realm_id = dark` 区分角色。
- 未来暗宇宙专属地点通过 `places.realm_id = dark` 扩展。

### `scenes` 场景与 `scene_places` / `scene_highlights`

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | TEXT PK | 场景 ID |
| `code` | TEXT UNIQUE | 例如 `real_solar_system_3d` |
| `name` | TEXT | 显示名 |
| `view_kind` | TEXT | `3d_immersive` / `3d_globe` / `2d_topdown` |
| `root_place_id` | TEXT NULL | 场景主要地点 |
| `is_initial` | INTEGER | 初始场景 |
| `supports_dark_theme` | INTEGER | 支持暗宇宙主题 |
| `camera_config_json` | TEXT | 初始角度、缩放、旋转限制 |
| `visual_config_json` | TEXT | 背景、比例、光效、星座高亮 |
| `sort_order` / `enabled` | INTEGER | 导航顺序与开关 |

- `scene_places`：场景显示哪些地点、显示位置覆盖、标签、是否可点击。
- `scene_highlights`：总宇宙视角的星座/星云高亮，字段包含场景、可选地点、标签、颜色、锚点、点击目标场景、排序。
- 2D 数字徽标由活动出现记录按地点聚合，不单独存储。

### `portals` 传送入口

| 字段 | 说明 |
|---|---|
| `id` | 入口 ID |
| `source_place_id` / `source_scene_id` | 仙女座中心黑洞及其场景 |
| `target_realm_id` / `target_scene_id` | 四维宇宙与四维总览 |
| `interaction_kind` | v1 固定为点击黑洞 |
| `label` / `confirmation_text` | 提示与确认文案 |
| `enabled` | 开关 |

第一版只有现实层入口；暗宇宙不复制入口。

### `characters` 角色主档案

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | TEXT PK | 角色 ID |
| `name` | TEXT | 必填；不要求全局唯一 |
| `species` | TEXT | 自由文本 |
| `avatar_media_id` | TEXT NULL | 头像引用 |
| `age_number` | INTEGER NULL | 年龄 |
| `birthday_text` | TEXT NULL | 自由文本，支持虚构历法 |
| `message` | TEXT NULL | 仅一条留言 |
| `current_status_id` | TEXT FK | 当前生命状态 |
| `home_realm_id` | TEXT FK | 所属宇宙层 |
| `movement_scope` | TEXT | `fixed` / `cross_realm` |
| `canon_state` | TEXT | `draft` / `provisional` / `canon` / `retired` |
| `created_at` / `updated_at` / `deleted_at` | TEXT | 生命周期 |

- 当前位置不存于角色表，统一放在出现记录。
- 探索者通过 `movement_scope = cross_realm` 获得跨宇宙能力，不依赖特定名字。
- 心灵话语使用独立 `quotes` 表，不混入 `message`。

### `character_placements` 出现记录

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | TEXT PK | 记录 ID |
| `character_id` | TEXT FK | 角色 |
| `realm_id` | TEXT FK | 当前宇宙层 |
| `place_id` | TEXT FK | 当前地点 |
| `coordinate_kind` | TEXT | `surface_latlon` / `space_xyz` / `anchor` |
| `latitude` / `longitude` / `altitude_km` | REAL NULL | 球面坐标 |
| `scene_id` | TEXT NULL | 太空坐标所属场景 |
| `position_x` / `position_y` / `position_z` | REAL NULL | 归一化场景坐标，范围 [-1, 1] |
| `created_at` | TEXT | 放置时间 |
| `ended_at` | TEXT NULL | NULL 表示当前有效 |

约束：

- 同一角色最多一条 `ended_at IS NULL` 的活动记录；使用部分唯一索引保障。
- 移动时结束旧记录并创建新记录。
- 2D 数字徽标只统计活动记录。
- 不保存屏幕像素坐标。

### `statuses` 与 `character_status_history`

- 初始状态：闲逛中、睡觉中、探索中、思考中、进食中、玩乐中、独处中、聚会中。
- 字段：`label`、`icon_key`、`color`、`sort_order`、`enabled`。
- `character_status_history` 记录状态变更时间；详情页当前只显示当前状态。

### `story_documents` 故事文档

| 字段 | 说明 |
|---|---|
| `id` / `character_id` | 文档与所属角色 |
| `title` / `stage_label` | 标题与阶段标签 |
| `content_json` | 受限富文本 JSON；禁止 HTML/iframe |
| `sort_order` | 阶段顺序 |
| `created_at` / `updated_at` / `deleted_at` | 生命周期 |

故事与生命线并列，不互相替代。

### `timeline_events` 与 `event_media`

- `title`、`description`、`time_display`、`time_kind`（exact/approximate/unknown）、`sort_index`、可选 `place_id`、可选 `story_document_id`。
- `event_media`：事件与媒体多对多，含排序与说明。

### `quotes` 心灵话语

- `character_id`、`content`、`sort_order`；一个角色可有多条。
- 详情页默认折叠，展开显示全部。

### `artists` / `artworks` / `artwork_media` / `artwork_characters`

- `artworks`：`title`、`artist_id`、`date_display`、`price_minor`、`currency_code`、`license_text`、`commission_status`、`notes`。
- `artwork_media`：媒体角色 `primary` / `attachment`，含排序。
- `artwork_characters`：一张稿件可关联多个角色。

### `relationships`（第一版页面延后）

- `source_character_id`、`target_character_id`、`label`、`note`、`sort_order`。
- 箭头严格有向；禁止自指。A → B 与 B → A 是两条不同关系。

### `tags` 与 `character_tags`

- 标签名全局唯一，可带颜色；与角色多对多。

### `media_assets` 与 `media_derivatives`

- `media_assets`：`sha256`、`original_filename`、`mime_type`、`byte_size`、`width`、`height`、`storage_key`、`status`（active/trashed）、`created_at`。
- `media_derivatives`：媒体 ID、类型（thumbnail/display/avatar/artwork_preview）、相对路径、尺寸、生成版本。
- 派生文件可重建；原始文件不可覆盖。

### 设置与音乐

- `user_profile`：单行；`display_name`、`signature`、`avatar_media_id`；无密码、无账号。
- `app_settings`：界面亮度、场景亮度、音乐音量、当前歌单、最近曲目等。
- `audio_tracks`：标题、时长、文件引用、`source_kind`（bundled/imported）。
- `playlists`：名称、所属宇宙层、顺序循环。
- `playlist_tracks`：排序关系。

### 备份与迁移

- `backup_runs`：时间、类型、路径、结果、错误摘要。
- `schema_migrations`：版本、执行时间、校验信息。
- `app_meta`：资料库 ID、数据库版本、创建时间。

## 3. 领域不变量

1. 一个角色同时只有一条活动出现记录。
2. 普通角色不能跨宇宙；探索者可跨层移动但不能同时存在。
3. 暗宇宙角色不出现在现实层；现实层角色不出现在暗宇宙层。
4. 仙女座中心黑洞、玫瑰星云的活动角色上限为配置值 1，由服务层与共享领域规则校验。
5. 地面坐标必须是合法经纬度；太空坐标必须落在场景归一化范围。
6. 总宇宙视角不是地点，不承载角色放置。
7. 2D 视图不保存屏幕坐标；2D 创建必须转到 3D 完成放置。
8. 关系有向且禁止自指。
9. 原始媒体不可就地修改。
10. 删除角色为软删除；不立即物理删除媒体。
11. 状态与创作状态不混用。
12. 生日与年龄允许未知，不强制公历。

## 4. 初始种子

- 宇宙层：`real`（现实可观测宇宙）、`dark`（暗宇宙）、`four_d`（四维平行宇宙）。
- 现实地点：现实可观测宇宙、银河系、太阳系、太阳、水星、金星、地球、火星、木星、土星、天王星、海王星、太阳系空间、仙女座星系、仙女座中心黑洞、麒麟座、玫瑰星云。
- 四维宇宙：根地点 + 9 颗默认占位星球（洄梦、镜潮、弦庭、无岸、星汐、雾垠、岚隙、烛昼、弥光）。名称可由用户在四维界面内重命名或增删；数据来自 `FOUR_D_PLACEHOLDER_PLANETS`，页面不得写死。已有资料库重新打开时会幂等补齐缺失的默认星球，不覆盖用户数据。
- 场景：`real_solar_system_3d`（初始）、`real_solar_system_2d`、`real_earth_3d`、`real_total_universe_3d`、`real_andromeda_black_hole_3d`、`real_rosette_nebula_3d`、`four_d_overview_3d`、`four_d_overview_2d`。
- 状态：见 2.6。
