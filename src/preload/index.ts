import { contextBridge, ipcRenderer } from 'electron'
import type { FurstarApi } from '../shared/contracts/api'
import { CONTRACT_VERSION } from '../shared/contracts/constants'
import { ERROR_CODES, ERROR_MESSAGES_ZH, type ApiResult } from '../shared/contracts/errors'
import type { IpcChannel, IpcRequest, IpcResponse } from '../shared/contracts/ipc'
import { buildAudioTrackUrl } from '../shared/contracts/music'

async function invoke<K extends IpcChannel>(
  channel: K,
  request?: IpcRequest<K>
): Promise<ApiResult<IpcResponse<K>>> {
  try {
    return (await ipcRenderer.invoke(channel, request)) as ApiResult<IpcResponse<K>>
  } catch {
    // 主进程崩溃或通道未注册时的兜底；正常业务错误由主进程返回失败信封。
    return {
      ok: false,
      error: { code: ERROR_CODES.internal, message: ERROR_MESSAGES_ZH.INTERNAL }
    }
  }
}

const api: FurstarApi = {
  contractVersion: CONTRACT_VERSION,
  app: {
    info: () => invoke('app.info'),
    quit: () => invoke('app.quit'),
    setFullscreen: (input) => invoke('app.setFullscreen', input)
  },
  vault: {
    status: () => invoke('vault.status'),
    pickDirectory: (input) => invoke('vault.pickDirectory', input),
    open: (input) => invoke('vault.open', input),
    create: (input) => invoke('vault.create', input)
  },
  media: {
    pickImage: (input) => invoke('media.pickImage', input),
    importImage: (input) => invoke('media.import', input),
    url: (mediaId, variant = 'display') =>
      mediaId ? `furstar-media://asset/${encodeURIComponent(mediaId)}/${variant}` : null
  },
  realm: {
    list: () => invoke('realm.list')
  },
  scene: {
    list: () => invoke('scene.list'),
    get: (input) => invoke('scene.get', input),
    getMarkers: (input) => invoke('scene.getMarkers', input)
  },
  place: {
    tree: (input) => invoke('place.tree', input),
    get: (input) => invoke('place.get', input),
    create: (input) => invoke('place.create', input),
    update: (input) => invoke('place.update', input)
  },
  character: {
    list: (input) => invoke('character.list', input),
    get: (input) => invoke('character.get', input),
    create: (input) => invoke('character.create', input),
    update: (input) => invoke('character.update', input),
    softDelete: (input) => invoke('character.softDelete', input),
    setPlacement: (input) => invoke('character.setPlacement', input),
    getQuotes: (input) => invoke('character.getQuotes', input)
  },
  status: {
    list: () => invoke('status.list'),
    setCurrent: (input) => invoke('status.setCurrent', input)
  },
  story: {
    listByCharacter: (input) => invoke('story.listByCharacter', input),
    create: (input) => invoke('story.create', input),
    update: (input) => invoke('story.update', input),
    reorder: (input) => invoke('story.reorder', input),
    softDelete: (input) => invoke('story.softDelete', input)
  },
  timeline: {
    listByCharacter: (input) => invoke('timeline.listByCharacter', input),
    create: (input) => invoke('timeline.create', input),
    update: (input) => invoke('timeline.update', input),
    reorder: (input) => invoke('timeline.reorder', input),
    attachMedia: (input) => invoke('timeline.attachMedia', input),
    listMedia: (input) => invoke('timeline.listMedia', input),
    detachMedia: (input) => invoke('timeline.detachMedia', input),
    softDelete: (input) => invoke('timeline.softDelete', input)
  },
  artwork: {
    list: (input) => invoke('artwork.list', input),
    listByCharacter: (input) => invoke('artwork.listByCharacter', input),
    create: (input) => invoke('artwork.create', input),
    update: (input) => invoke('artwork.update', input),
    attachMedia: (input) => invoke('artwork.attachMedia', input),
    listMedia: (input) => invoke('artwork.listMedia', input),
    detachMedia: (input) => invoke('artwork.detachMedia', input),
    softDelete: (input) => invoke('artwork.softDelete', input)
  },
  artist: {
    list: () => invoke('artist.list'),
    create: (input) => invoke('artist.create', input),
    update: (input) => invoke('artist.update', input)
  },
  relationship: {
    list: (input) => invoke('relationship.list', input),
    create: (input) => invoke('relationship.create', input),
    update: (input) => invoke('relationship.update', input),
    delete: (input) => invoke('relationship.delete', input)
  },
  quote: {
    listByCharacter: (input) => invoke('quote.listByCharacter', input),
    create: (input) => invoke('quote.create', input),
    update: (input) => invoke('quote.update', input),
    delete: (input) => invoke('quote.delete', input),
    reorder: (input) => invoke('quote.reorder', input)
  },
  search: {
    query: (input) => invoke('search.query', input),
    rebuildIndex: () => invoke('search.rebuildIndex')
  },
  settings: {
    get: () => invoke('settings.get'),
    updateProfile: (input) => invoke('settings.updateProfile', input),
    updateDisplay: (input) => invoke('settings.updateDisplay', input),
    updateMusic: (input) => invoke('settings.updateMusic', input)
  },
  music: {
    list: () => invoke('music.list'),
    pickAudio: () => invoke('music.pickAudio'),
    importAudio: (input) => invoke('music.importAudio', input),
    addTrackToPlaylist: (input) => invoke('music.addTrackToPlaylist', input),
    removeTrackFromPlaylist: (input) => invoke('music.removeTrackFromPlaylist', input),
    deleteTrack: (input) => invoke('music.deleteTrack', input),
    url: (trackId) => buildAudioTrackUrl(trackId)
  },
  backup: {
    create: (input) => invoke('backup.create', input),
    list: () => invoke('backup.list'),
    restorePreview: (input) => invoke('backup.restorePreview', input),
    restore: (input) => invoke('backup.restore', input)
  }
}

contextBridge.exposeInMainWorld('furstar', api)
