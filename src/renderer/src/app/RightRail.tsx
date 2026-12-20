import { useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { INITIAL_SCENE_CODE } from '@shared/contracts'
import { BrightnessIcon, HomeIcon, MusicIcon, SettingsIcon } from '@renderer/components/icons'
import { useAppUiStore } from '@renderer/ui/app-ui-store'

type RailPanel = 'music' | 'brightness' | null

function railLinkClass({ isActive }: { isActive: boolean }): string {
  return isActive ? 'rail__item rail__item--active' : 'rail__item'
}

interface RightRailProps {
  hidden?: boolean
}

export function RightRail({ hidden = false }: RightRailProps): React.JSX.Element {
  const navigate = useNavigate()
  const [panel, setPanel] = useState<RailPanel>(null)

  const musicMuted = useAppUiStore((state) => state.musicMuted)
  const toggleMusicMuted = useAppUiStore((state) => state.toggleMusicMuted)
  const musicVolume = useAppUiStore((state) => state.musicVolume)
  const setMusicVolume = useAppUiStore((state) => state.setMusicVolume)
  const uiBrightness = useAppUiStore((state) => state.uiBrightness)
  const setUiBrightness = useAppUiStore((state) => state.setUiBrightness)
  const setAtlasSceneCode = useAppUiStore((state) => state.setAtlasSceneCode)
  const setViewMode = useAppUiStore((state) => state.setViewMode)
  const pushToast = useAppUiStore((state) => state.pushToast)

  const togglePanel = (next: Exclude<RailPanel, null>): void => {
    setPanel((current) => (current === next ? null : next))
  }

  return (
    <nav className="rail rail--right" aria-label="环境工具栏" hidden={hidden}>
      <button
        type="button"
        className="rail__item"
        title="回到当前宇宙的默认视角"
        onClick={() => {
          setPanel(null)
          setAtlasSceneCode(INITIAL_SCENE_CODE)
          setViewMode('3d')
          navigate('/atlas')
          pushToast('已回到太阳系默认视角。')
        }}
      >
        <span className="rail__icon">
          <HomeIcon />
        </span>
        <span>家</span>
      </button>

      <button
        type="button"
        className="rail__item"
        title="音乐"
        aria-expanded={panel === 'music'}
        onClick={() => togglePanel('music')}
      >
        <span className="rail__icon">
          <MusicIcon />
        </span>
        <span>音乐</span>
      </button>

      <button
        type="button"
        className="rail__item"
        title="亮度"
        aria-expanded={panel === 'brightness'}
        onClick={() => togglePanel('brightness')}
      >
        <span className="rail__icon">
          <BrightnessIcon />
        </span>
        <span>亮度</span>
      </button>

      <NavLink to="/settings" className={railLinkClass} title="设置" onClick={() => setPanel(null)}>
        <span className="rail__icon">
          <SettingsIcon />
        </span>
        <span>设置</span>
      </NavLink>

      {panel === 'music' ? (
        <div className="rail-popover" role="dialog" aria-label="音乐">
          <p className="rail-popover__title">音乐</p>
          <div className="settings-row">
            <span className="settings-row__label">状态</span>
            <span className="settings-row__value">{musicMuted ? '静音' : '待播放'}</span>
          </div>
          <label className="field">
            <span className="field__label">音量 {musicVolume}</span>
            <input
              className="slider"
              type="range"
              min={0}
              max={100}
              value={musicVolume}
              onChange={(event) => setMusicVolume(Number(event.target.value))}
            />
          </label>
          <div className="rail-popover__actions">
            <button type="button" className="btn btn--sm" onClick={toggleMusicMuted}>
              {musicMuted ? '取消静音' : '静音'}
            </button>
          </div>
          <p className="rail-popover__note">音乐模块后续接入；本次只保留音量与状态控件。</p>
        </div>
      ) : null}

      {panel === 'brightness' ? (
        <div className="rail-popover" role="dialog" aria-label="亮度">
          <p className="rail-popover__title">界面亮度</p>
          <label className="field">
            <span className="field__label">{uiBrightness}</span>
            <input
              className="slider"
              type="range"
              min={0}
              max={100}
              value={uiBrightness}
              onChange={(event) => setUiBrightness(Number(event.target.value))}
            />
          </label>
          <p className="rail-popover__note">场景亮度在设置页单独调节；本次只影响界面亮度。</p>
        </div>
      ) : null}
    </nav>
  )
}
