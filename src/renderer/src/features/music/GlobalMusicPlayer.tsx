import { useEffect, useRef } from 'react'
import { useAppUiStore } from '@renderer/ui/app-ui-store'
import { resolveSceneRealmCode } from '@renderer/ui/scene-display'
import { findCurrentTrack, resolveAudioTrackUrl, useMusicStore } from './music-store'

function playbackErrorMessage(error: unknown): string {
  const candidate = error as { name?: unknown; message?: unknown } | null | undefined
  const raw = typeof error === 'string' ? error : ''
  const name = typeof candidate?.name === 'string' ? candidate.name : ''
  const message = typeof candidate?.message === 'string' ? candidate.message : ''
  const signature = `${raw} ${name} ${message}`.toLowerCase()
  if (signature.includes('notallowed') || signature.includes('not allowed')) {
    return '浏览器拒绝自动播放。'
  }
  if (
    signature.includes('notsupported') ||
    signature.includes('not supported') ||
    signature.includes('unsupported')
  ) {
    return '音频格式或协议无法播放。'
  }
  return '无法播放当前曲目。'
}

function safePlay(audio: HTMLAudioElement): void {
  try {
    const result: unknown = audio.play()
    if (result && typeof (result as Promise<void>).then === 'function') {
      const promise = result as Promise<void>
      void promise
        .then(() => {
          useMusicStore.setState({ error: null })
        })
        .catch((error: unknown) => {
          useMusicStore.getState().handlePlaybackFailure(playbackErrorMessage(error))
        })
    } else {
      useMusicStore.getState().handlePlaybackFailure()
    }
  } catch (error) {
    useMusicStore.getState().handlePlaybackFailure(playbackErrorMessage(error))
  }
}

function safePause(audio: HTMLAudioElement): void {
  try {
    audio.pause()
  } catch {
    // 缺少音频能力的环境里安全忽略。
  }
}

/** 全局音频控制器：常驻 AppShell，切换页面不中断播放。 */
export function GlobalMusicPlayer(): React.JSX.Element {
  const audioRef = useRef<HTMLAudioElement>(null)
  const library = useMusicStore((state) => state.library)
  const currentPlaylistId = useMusicStore((state) => state.currentPlaylistId)
  const currentTrackId = useMusicStore((state) => state.currentTrackId)
  const isPlaying = useMusicStore((state) => state.isPlaying)
  const musicVolume = useAppUiStore((state) => state.musicVolume)
  const musicMuted = useAppUiStore((state) => state.musicMuted)
  const atlasSceneCode = useAppUiStore((state) => state.atlasSceneCode)
  const realmMode = useAppUiStore((state) => state.realmMode)
  const previousTrackUrlRef = useRef<string | null>(null)
  const wasPlayingRef = useRef(false)

  const realmCode = resolveSceneRealmCode(atlasSceneCode, realmMode)
  const currentTrack = findCurrentTrack(library, currentPlaylistId, currentTrackId)
  const trackUrl = resolveAudioTrackUrl(currentTrack?.id)

  useEffect(() => {
    useMusicStore.getState().syncRealm(realmCode)
  }, [realmCode, library])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    if (!trackUrl) {
      if (previousTrackUrlRef.current) {
        try {
          audio.removeAttribute('src')
        } catch {
          // 忽略受限环境的属性清理失败。
        }
      }
      previousTrackUrlRef.current = null
      return
    }
    if (audio.getAttribute('src') !== trackUrl) {
      audio.src = trackUrl
    }
    previousTrackUrlRef.current = trackUrl
  }, [trackUrl])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    if (!trackUrl || !isPlaying) {
      if (wasPlayingRef.current) {
        safePause(audio)
        wasPlayingRef.current = false
      }
      return
    }
    wasPlayingRef.current = true
    safePlay(audio)
  }, [isPlaying, trackUrl])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    const volume = Math.min(1, Math.max(0, musicVolume / 100))
    try {
      audio.volume = volume
    } catch {
      // 只读音量或受限环境安全忽略。
    }
    try {
      audio.muted = musicMuted
    } catch {
      // 只读静音或受限环境安全忽略。
    }
  }, [musicVolume, musicMuted])

  const handleEnded = (): void => {
    const state = useMusicStore.getState()
    const endedTrackId = state.currentTrackId
    state.next()
    const nextState = useMusicStore.getState()
    if (!nextState.isPlaying) return
    // 单曲歌单会回到同一首，需要手动从头重播。
    if (nextState.currentTrackId === endedTrackId) {
      const audio = audioRef.current
      if (!audio) return
      try {
        audio.currentTime = 0
      } catch {
        // jsdom 等环境不支持 currentTime 时忽略。
      }
      safePlay(audio)
    }
  }

  const handleError = (): void => {
    useMusicStore.getState().handlePlaybackFailure('无法加载音频文件。')
  }

  return (
    <audio
      ref={audioRef}
      className="global-music-player__audio"
      preload="metadata"
      onEnded={handleEnded}
      onError={handleError}
      aria-hidden="true"
    />
  )
}
