import { useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { INITIAL_SCENE_CODE } from '@shared/contracts'
import { BrightnessIcon, HomeIcon, MusicIcon, SettingsIcon } from '@renderer/components/icons'
import { useAppUiStore } from '@renderer/ui/app-ui-store'
import {
  findCurrentTrack,
  findPlaylist,
  getPlaylistTracks,
  useMusicStore
} from '@renderer/features/music/music-store'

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

  const musicLibrary = useMusicStore((state) => state.library)
  const currentPlaylistId = useMusicStore((state) => state.currentPlaylistId)
  const currentTrackId = useMusicStore((state) => state.currentTrackId)
  const isPlaying = useMusicStore((state) => state.isPlaying)
  const musicError = useMusicStore((state) => state.error)
  const togglePlay = useMusicStore((state) => state.togglePlay)
  const nextTrack = useMusicStore((state) => state.next)
  const prevTrack = useMusicStore((state) => state.prev)
  const currentPlaylist = findPlaylist(musicLibrary, currentPlaylistId)
  const currentTrack = findCurrentTrack(musicLibrary, currentPlaylistId, currentTrackId)
  const playlistTracks = getPlaylistTracks(musicLibrary, currentPlaylistId)
  const hasTracks = playlistTracks.length > 0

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
        <div className="rail-popover rail-popover--music" role="dialog" aria-label="音乐">
          <p className="rail-popover__title">音乐</p>
          <div className="music-mini">
            <p className="music-mini__playlist">{currentPlaylist?.name ?? '未选择歌单'}</p>
            <p className="music-mini__track">
              {currentTrack ? currentTrack.title : '当前歌单暂无曲目，请到设置页导入本地音乐。'}
            </p>

            <div className="music-mini__controls">
              <button
                type="button"
                className="icon-button music-mini__control"
                onClick={prevTrack}
                disabled={!hasTracks}
                aria-label="上一首"
                title="上一首"
              >
                ⏮
              </button>
              <button
                type="button"
                className="icon-button music-mini__control music-mini__control--primary"
                onClick={togglePlay}
                disabled={!currentTrack}
                aria-label={isPlaying ? '暂停' : '播放'}
                title={isPlaying ? '暂停' : '播放'}
              >
                {isPlaying ? '⏸' : '▶'}
              </button>
              <button
                type="button"
                className="icon-button music-mini__control"
                onClick={nextTrack}
                disabled={!hasTracks}
                aria-label="下一首"
                title="下一首"
              >
                ⏭
              </button>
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
                aria-label="音乐音量"
              />
            </label>

            {musicError ? <p className="rail-popover__note">{musicError}</p> : null}

            <div className="music-mini__actions">
              <button
                type="button"
                className="btn btn--sm"
                onClick={toggleMusicMuted}
                aria-pressed={musicMuted}
              >
                {musicMuted ? '取消静音' : '静音'}
              </button>
              <button
                type="button"
                className="btn btn--sm btn--primary"
                onClick={() => {
                  setPanel(null)
                  navigate('/settings')
                }}
              >
                管理音乐
              </button>
            </div>
          </div>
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
