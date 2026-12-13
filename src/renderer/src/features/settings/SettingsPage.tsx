import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { BackupKind, BackupRun } from '@shared/contracts'
import { useArchiveSnapshot } from '@renderer/data/use-archive-data'
import { useArchiveStore, archiveErrorView } from '@renderer/data/archive-store'
import { describeArchiveError, shortVaultLabel } from '@renderer/data/ipc/furstar-client'
import {
  createBackup,
  listBackups,
  pickDirectory,
  previewRestore,
  restoreBackup
} from '@renderer/data/ipc/furstar-services'
import { useAppUiStore } from '@renderer/ui/app-ui-store'
import { AvatarField } from '@renderer/components/AvatarField'
import { ArrowLeftIcon } from '@renderer/components/icons'
import { VaultSwitchDialog } from '@renderer/features/vault/VaultSwitchDialog'

const MUSIC_CATEGORIES = ['太阳系', 'J0040+41', '玫瑰星云', '暗宇宙', '平行宇宙', '其它'] as const

interface ProfileDraft {
  displayName: string
  signature: string
  bio: string
  avatarMediaId: string | null
}

const BACKUP_KIND_LABELS: Record<BackupKind, string> = {
  database_snapshot: '数据库快照',
  full_export: '完整导出'
}

const BACKUP_STATUS_LABELS: Record<BackupRun['status'], string> = {
  running: '进行中',
  completed: '已完成',
  failed: '失败'
}

export function SettingsPage(): React.JSX.Element {
  const navigate = useNavigate()
  const snapshot = useArchiveSnapshot()
  const updateProfile = useArchiveStore((state) => state.updateProfile)
  const updateSettings = useArchiveStore((state) => state.updateSettings)
  const dataSource = useArchiveStore((state) => state.dataSource)
  const vaultStatus = useArchiveStore((state) => state.vaultStatus)
  const storeError = useArchiveStore((state) => state.error)
  const appInfo = useArchiveStore((state) => state.appInfo)

  const uiBrightness = useAppUiStore((state) => state.uiBrightness)
  const sceneBrightness = useAppUiStore((state) => state.sceneBrightness)
  const musicVolume = useAppUiStore((state) => state.musicVolume)
  const setUiBrightness = useAppUiStore((state) => state.setUiBrightness)
  const setSceneBrightness = useAppUiStore((state) => state.setSceneBrightness)
  const setMusicVolume = useAppUiStore((state) => state.setMusicVolume)
  const pushToast = useAppUiStore((state) => state.pushToast)
  const openSearch = useAppUiStore((state) => state.openSearch)

  const profile = snapshot?.settings.profile
  const canUseBackup = dataSource === 'ipc'

  // 页面在快照就绪后才会挂载，因此这里只用一次初始化，编辑期间以本地草稿为准。
  const [draft, setDraft] = useState<ProfileDraft>(() => ({
    displayName: profile?.displayName ?? '',
    signature: profile?.signature ?? '',
    bio: profile?.bio ?? '',
    avatarMediaId: profile?.avatarMediaId ?? null
  }))
  const [category, setCategory] = useState<(typeof MUSIC_CATEGORIES)[number]>('太阳系')
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<{ message: string; code: string } | null>(null)
  const [switchOpen, setSwitchOpen] = useState(false)

  const [backups, setBackups] = useState<BackupRun[]>([])
  const [backupBusy, setBackupBusy] = useState(false)
  const [backupError, setBackupError] = useState<{ message: string; code: string } | null>(null)
  const [restoreTarget, setRestoreTarget] = useState<string | null>(null)
  const [restoreSource, setRestoreSource] = useState<string | null>(null)

  const updateDraft = <Key extends keyof ProfileDraft>(
    key: Key,
    value: ProfileDraft[Key]
  ): void => {
    setDraft((current) => ({ ...current, [key]: value }))
  }

  const loadBackups = async (): Promise<void> => {
    if (!canUseBackup) return
    try {
      setBackups(await listBackups())
    } catch (error) {
      setBackupError(describeArchiveError(error))
    }
  }

  useEffect(() => {
    if (!canUseBackup) return
    let active = true
    listBackups()
      .then((runs) => {
        if (active) setBackups(runs)
      })
      .catch((error: unknown) => {
        if (active) setBackupError(describeArchiveError(error))
      })
    return () => {
      active = false
    }
  }, [canUseBackup])

  const handleSave = async (): Promise<void> => {
    setSaving(true)
    setSaveError(null)
    try {
      await updateProfile({
        displayName: draft.displayName.trim() || '未命名旅人',
        signature: draft.signature.trim(),
        bio: draft.bio.trim(),
        avatarMediaId: draft.avatarMediaId
      })
      await updateSettings({ uiBrightness, sceneBrightness, musicVolume })
      pushToast('设置已保存。')
    } catch (error) {
      const view = describeArchiveError(error)
      setSaveError(view)
    } finally {
      setSaving(false)
    }
  }

  const handleBackup = async (kind: BackupKind): Promise<void> => {
    setBackupBusy(true)
    setBackupError(null)
    try {
      const run = await createBackup(kind)
      pushToast(`${BACKUP_KIND_LABELS[kind]}已创建：${BACKUP_STATUS_LABELS[run.status]}。`)
      await loadBackups()
    } catch (error) {
      setBackupError(describeArchiveError(error))
    } finally {
      setBackupBusy(false)
    }
  }

  const handlePickRestoreSource = (run: BackupRun): void => {
    if (!run.outputPath) {
      setBackupError({ message: '这个备份没有可用的输出路径。', code: 'NOT_FOUND' })
      return
    }
    setRestoreSource(run.outputPath)
    setRestoreTarget(null)
  }

  const handlePickRestoreTarget = async (): Promise<void> => {
    setBackupError(null)
    try {
      const path = await pickDirectory('create')
      if (!path) return
      setRestoreTarget(path)
    } catch (error) {
      setBackupError(describeArchiveError(error))
    }
  }

  const handleRestore = async (): Promise<void> => {
    if (!restoreSource || !restoreTarget) return
    setBackupBusy(true)
    setBackupError(null)
    try {
      const preview = await previewRestore(restoreSource)
      const detail = `${preview.fileCount} 个文件 · ${Math.round(preview.totalBytes / 1024)} KB`
      const confirmed = window.confirm(
        `将把备份恢复到新目录：\n${shortVaultLabel(restoreTarget)}\n（${detail}）\n\n这会写入一个全新的资料库目录，不会覆盖当前资料库。继续吗？`
      )
      if (!confirmed) return

      await restoreBackup(restoreSource, restoreTarget)
      pushToast(`已恢复到 ${shortVaultLabel(restoreTarget)}，可在「切换资料库」中打开。`)
      setRestoreSource(null)
      setRestoreTarget(null)
      await loadBackups()
    } catch (error) {
      setBackupError(describeArchiveError(error))
    } finally {
      setBackupBusy(false)
    }
  }

  return (
    <div className="page">
      <header className="page__header">
        <button type="button" className="btn btn--ghost btn--sm" onClick={() => navigate('/atlas')}>
          <ArrowLeftIcon size={14} />
          返回
        </button>
        <div className="page__heading">
          <h1 className="page__title">设置</h1>
          <p className="page__subtitle">个人资料 · 亮度 · 音乐 · 资料库与备份</p>
        </div>
        <div className="page__controls">
          <button
            type="button"
            className="btn btn--sm"
            onClick={() => openSearch('')}
            title="打开全局搜索"
          >
            搜索
          </button>
          <button
            type="button"
            className="btn btn--primary btn--sm"
            onClick={handleSave}
            disabled={saving}
          >
            {saving ? '保存中…' : '保存设置'}
          </button>
        </div>
      </header>

      <div className="page__scroll scroll-area">
        {saveError ? (
          <p className="create-form__error" role="alert">
            {saveError.message}
            <span className="error-code">（{saveError.code}）</span>
          </p>
        ) : null}
        {storeError ? (
          <p className="create-form__error" role="alert">
            {archiveErrorView(storeError).message}
            <span className="error-code">（{archiveErrorView(storeError).code}）</span>
          </p>
        ) : null}

        <div className="settings-grid">
          <section className="panel" aria-label="个人资料">
            <h2 className="panel__title">个人资料</h2>
            <AvatarField
              name={draft.displayName || '？'}
              mediaId={draft.avatarMediaId}
              onChange={(mediaId) => updateDraft('avatarMediaId', mediaId)}
              disabled={saving}
              hint="仅本机显示，无登录、无密码。"
            />

            <label className="field">
              <span className="field__label">本地用户名</span>
              <input
                className="input"
                value={draft.displayName}
                onChange={(event) => updateDraft('displayName', event.target.value)}
                maxLength={80}
              />
            </label>

            <label className="field">
              <span className="field__label">签名</span>
              <input
                className="input"
                value={draft.signature}
                onChange={(event) => updateDraft('signature', event.target.value)}
                maxLength={200}
              />
            </label>

            <label className="field">
              <span className="field__label">介绍</span>
              <textarea
                className="textarea"
                rows={3}
                value={draft.bio}
                onChange={(event) => updateDraft('bio', event.target.value)}
                maxLength={2000}
              />
            </label>
          </section>

          <section className="panel" aria-label="亮度">
            <h2 className="panel__title">亮度</h2>

            <div className="settings-row">
              <span className="settings-row__label">界面亮度</span>
              <span className="settings-row__value">{uiBrightness}</span>
            </div>
            <input
              className="slider"
              type="range"
              min={0}
              max={100}
              value={uiBrightness}
              onChange={(event) => setUiBrightness(Number(event.target.value))}
              aria-label="界面亮度"
            />

            <div className="settings-row">
              <span className="settings-row__label">场景亮度</span>
              <span className="settings-row__value">{sceneBrightness}</span>
            </div>
            <input
              className="slider"
              type="range"
              min={0}
              max={100}
              value={sceneBrightness}
              onChange={(event) => setSceneBrightness(Number(event.target.value))}
              aria-label="场景亮度"
            />

            <p className="panel__hint">
              界面亮度即时生效；场景亮度保存到资料库，默认窗口 1440×810，最小 1280×720。
            </p>
          </section>

          <section className="panel" aria-label="音乐">
            <h2 className="panel__title">音乐</h2>

            <div className="settings-row">
              <span className="settings-row__label">音乐音量</span>
              <span className="settings-row__value">{musicVolume}</span>
            </div>
            <input
              className="slider"
              type="range"
              min={0}
              max={100}
              value={musicVolume}
              onChange={(event) => setMusicVolume(Number(event.target.value))}
              aria-label="音乐音量"
            />

            <div className="category-chips" role="group" aria-label="音乐分类">
              {MUSIC_CATEGORIES.map((item) => (
                <button
                  key={item}
                  type="button"
                  className={item === category ? 'chip chip--active' : 'chip'}
                  aria-pressed={item === category}
                  onClick={() => setCategory(item)}
                >
                  {item}
                </button>
              ))}
            </div>

            <p className="panel__hint">
              音乐资源与播放器将在后续版本接入；本次只保存音量与分类界面状态。
            </p>
          </section>

          <section className="panel" aria-label="资料库">
            <h2 className="panel__title">资料库</h2>
            <div className="settings-row">
              <span className="settings-row__label">当前资料库</span>
              <span className="settings-row__value">
                {vaultStatus?.open ? shortVaultLabel(vaultStatus.vaultPath) : '未打开'}
              </span>
            </div>
            <div className="settings-row">
              <span className="settings-row__label">模式</span>
              <span className="settings-row__value">
                {appInfo?.vault.mode === 'development' ? '开发（仅测试资料库）' : '正式'}
              </span>
            </div>
            <div className="panel__actions">
              <button
                type="button"
                className="btn btn--sm"
                onClick={() => setSwitchOpen(true)}
                disabled={dataSource === 'mock'}
              >
                切换资料库
              </button>
            </div>
            <p className="panel__hint">
              切换资料库会清空界面快照与图片缓存；开发模式只允许打开测试资料库。
            </p>
          </section>

          <section className="panel panel--wide" aria-label="备份与恢复">
            <h2 className="panel__title">备份与恢复</h2>
            {backupError ? (
              <p className="create-form__error" role="alert">
                {backupError.message}
                <span className="error-code">（{backupError.code}）</span>
              </p>
            ) : null}

            {!canUseBackup ? (
              <p className="panel__hint">离线演示模式没有资料库，无法创建或恢复备份。</p>
            ) : (
              <>
                <div className="panel__actions panel__actions--start">
                  <button
                    type="button"
                    className="btn btn--sm"
                    onClick={() => void handleBackup('database_snapshot')}
                    disabled={backupBusy}
                  >
                    创建数据库快照
                  </button>
                  <button
                    type="button"
                    className="btn btn--sm"
                    onClick={() => void handleBackup('full_export')}
                    disabled={backupBusy}
                  >
                    创建完整导出
                  </button>
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={() => void loadBackups()}
                    disabled={backupBusy}
                  >
                    刷新列表
                  </button>
                </div>

                {backups.length === 0 ? (
                  <p className="panel__hint">还没有备份记录。</p>
                ) : (
                  <ul className="backup-list">
                    {backups.map((run) => (
                      <li className="backup-row" key={run.id}>
                        <span className="backup-row__kind">{BACKUP_KIND_LABELS[run.kind]}</span>
                        <span className="backup-row__meta">
                          {BACKUP_STATUS_LABELS[run.status]} ·{' '}
                          {new Date(run.startedAt).toLocaleString('zh-CN')}
                        </span>
                        <button
                          type="button"
                          className={
                            restoreSource === run.outputPath
                              ? 'btn btn--sm btn--primary'
                              : 'btn btn--sm'
                          }
                          onClick={() => handlePickRestoreSource(run)}
                          disabled={backupBusy || run.status !== 'completed' || !run.outputPath}
                        >
                          选择恢复
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                {restoreSource ? (
                  <div className="restore-box">
                    <p className="panel__hint">
                      已选择备份：{shortVaultLabel(restoreSource)}
                      {restoreTarget ? ` · 目标目录：${shortVaultLabel(restoreTarget)}` : ''}
                    </p>
                    <div className="panel__actions">
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm"
                        onClick={() => {
                          setRestoreSource(null)
                          setRestoreTarget(null)
                        }}
                        disabled={backupBusy}
                      >
                        取消恢复
                      </button>
                      {restoreTarget ? (
                        <button
                          type="button"
                          className="btn btn--primary btn--sm"
                          onClick={() => void handleRestore()}
                          disabled={backupBusy}
                        >
                          {backupBusy ? '恢复中…' : '确认恢复'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn btn--sm"
                          onClick={() => void handlePickRestoreTarget()}
                          disabled={backupBusy}
                        >
                          选择新目录
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <p className="panel__hint">
                    恢复总是写入一个全新的目录，不会覆盖当前资料库；请先选择一个已完成的备份。
                  </p>
                )}
              </>
            )}
          </section>

          <section className="panel panel--wide" aria-label="本机信息">
            <h2 className="panel__title">本机信息</h2>
            <dl className="info-grid">
              <div>
                <dt>版本</dt>
                <dd>{appInfo ? appInfo.version : '读取中…'}</dd>
              </div>
              <div>
                <dt>Electron</dt>
                <dd>{appInfo ? appInfo.electron : '读取中…'}</dd>
              </div>
              <div>
                <dt>契约版本</dt>
                <dd>{appInfo ? appInfo.contractVersion : '读取中…'}</dd>
              </div>
              <div>
                <dt>SQLite</dt>
                <dd>{appInfo ? (appInfo.capabilities.sqlite ? '可用' : '不可用') : '读取中…'}</dd>
              </div>
              <div>
                <dt>Sharp</dt>
                <dd>{appInfo ? (appInfo.capabilities.sharp ? '可用' : '不可用') : '读取中…'}</dd>
              </div>
              <div>
                <dt>资料库</dt>
                <dd>{vaultStatus?.open ? '已连接' : '未连接'}</dd>
              </div>
            </dl>
            <p className="panel__hint">
              这里只读取 app.info；渲染层不会直接访问数据库、文件系统或主进程内部服务。
            </p>
          </section>
        </div>
      </div>

      {switchOpen ? <VaultSwitchDialog onClose={() => setSwitchOpen(false)} /> : null}
    </div>
  )
}
