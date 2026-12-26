import { app, BrowserWindow, protocol, session, shell } from 'electron'
import { readFile } from 'node:fs/promises'
import { join } from 'path'
import { createRequire } from 'node:module'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import { APP_SHELL } from '../shared/contracts/constants'
import type { NativeModuleCapabilities } from '../shared/contracts/app'
import icon from '../../resources/icon.png?asset'
import { pickAudioFile, pickImageFile, pickVaultDirectory } from './ipc/dialogs'
import { ServiceError } from './errors'
import { registerIpcHandlers } from './ipc/register'
import { IpcRouter } from './ipc/router'
import { installApplicationMenu, installEditableContextMenu } from './menu'
import { contentSecurityPolicy, isRequestAllowed } from './security/network-policy'
import { buildAppInfo } from './services/app-info'
import { BackupService } from './services/backup/backup-service'
import { resolveMediaRequest } from './services/media/media-protocol'
import { MediaService } from './services/media/media-service'
import { MediaPickerGate } from './services/media/picker-gate'
import { buildAudioResponse, resolveAudioRequest } from './services/music/audio-protocol'
import { MusicService } from './services/music/music-service'
import { configureVaultAccess } from './services/vault/paths'
import { VaultService } from './services/vault/vault-service'

/** 必须在 app ready 之前注册，媒体与音频 URL 才能在 CSP 与 fetch 中作为安全来源。 */
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'furstar-media',
    privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true }
  },
  {
    scheme: 'furstar-audio',
    privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true }
  }
])

interface SqliteStatement {
  get(): unknown
  run(...params: unknown[]): unknown
}

interface SqliteDatabase {
  exec(sql: string): unknown
  prepare(sql: string): SqliteStatement
  close(): void
}

type SqliteConstructor = new (filename: string) => SqliteDatabase

interface SharpFactory {
  (input: { create: { width: number; height: number; channels: number; background: string } }): {
    png(): { toBuffer(): Promise<Uint8Array> }
  }
}

let nativeCapabilities: NativeModuleCapabilities = { sqlite: false, sharp: false }

/** 原生模块必须在 Electron 主进程中真实加载并执行，不能只依赖 Node 测试。 */
async function probeNativeModules(): Promise<NativeModuleCapabilities> {
  const capabilities: NativeModuleCapabilities = { sqlite: false, sharp: false }
  const nodeRequire = createRequire(__filename)

  try {
    const Database = nodeRequire('better-sqlite3') as SqliteConstructor
    const db = new Database(':memory:')
    db.exec('CREATE TABLE native_probe (id INTEGER PRIMARY KEY, value TEXT NOT NULL)')
    db.prepare('INSERT INTO native_probe (value) VALUES (?)').run('ok')
    const row = db.prepare('SELECT value FROM native_probe WHERE id = 1').get() as
      { value?: string } | undefined
    db.close()
    capabilities.sqlite = row?.value === 'ok'
  } catch (error) {
    console.error('[furstar] better-sqlite3 主进程加载失败', error)
  }

  try {
    const sharp = nodeRequire('sharp') as SharpFactory
    const png = await sharp({
      create: { width: 1, height: 1, channels: 3, background: '#000000' }
    })
      .png()
      .toBuffer()
    capabilities.sharp = png.byteLength > 0
  } catch (error) {
    console.error('[furstar] sharp 主进程加载失败', error)
  }

  return capabilities
}

/** 媒体协议响应：白名单 MIME + 长度 + nosniff + no-store；任何异常统一 404。 */
function notFoundResponse(): Response {
  return new Response('Not Found', {
    status: 404,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-store'
    }
  })
}

function installMediaProtocol(vault: VaultService): void {
  protocol.handle('furstar-media', async (request) => {
    const resolved = resolveMediaRequest(vault.databaseOrNull, vault.layoutOrNull, request.url)
    if (!resolved) return notFoundResponse()

    try {
      const bytes = await readFile(resolved.absolutePath)
      return new Response(new Uint8Array(bytes), {
        status: 200,
        headers: {
          'Content-Type': resolved.mimeType,
          'Content-Length': String(resolved.byteSize),
          'X-Content-Type-Options': 'nosniff',
          'Cache-Control': 'no-store'
        }
      })
    } catch {
      return notFoundResponse()
    }
  })
}

function installAudioProtocol(vault: VaultService): void {
  protocol.handle('furstar-audio', async (request) => {
    const resolved = resolveAudioRequest(vault.databaseOrNull, vault.layoutOrNull, request.url)
    if (!resolved) return notFoundResponse()
    return buildAudioResponse(resolved, request.headers.get('range'))
  })
}

/** 响应头注入 CSP，作为静态 meta 之外的兜底；开发模式保留 Vite HMR。 */
function installContentSecurityPolicy(packaged: boolean): void {
  const policy = contentSecurityPolicy(packaged)
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [policy]
      }
    })
  })
}

/** 正式包阻断全部 http(s)；开发模式只放行 Vite 源与本地 HMR。 */
function installNetworkGuard(packaged: boolean): void {
  const policy = { packaged, devServerUrl: process.env['ELECTRON_RENDERER_URL'] }
  session.defaultSession.webRequest.onBeforeRequest((details, callback) => {
    const allowed = isRequestAllowed(details.url, policy)
    if (!allowed) {
      console.warn(`[furstar] blocked network request: ${details.url}`)
    }
    callback({ cancel: !allowed })
  })
}

function hardenContents(contents: Electron.WebContents): void {
  contents.setWindowOpenHandler(() => ({ action: 'deny' }))
  contents.on('will-navigate', (event, url) => {
    const devUrl = process.env['ELECTRON_RENDERER_URL']
    if (is.dev && devUrl && url.startsWith(devUrl)) return
    event.preventDefault()
  })
  contents.on('will-attach-webview', (event) => {
    event.preventDefault()
  })
}

function createWindow(): void {
  const mainWindow = new BrowserWindow({
    width: APP_SHELL.DEFAULT_WINDOW_WIDTH,
    height: APP_SHELL.DEFAULT_WINDOW_HEIGHT,
    minWidth: APP_SHELL.MIN_WINDOW_WIDTH,
    minHeight: APP_SHELL.MIN_WINDOW_HEIGHT,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: APP_SHELL.DEEP_SPACE_COLOR,
    title: 'Furstar',
    ...(process.platform === 'linux' ? { icon } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true
    }
  })

  mainWindow.setAspectRatio(APP_SHELL.ASPECT_RATIO)
  hardenContents(mainWindow.webContents)
  installEditableContextMenu(mainWindow)

  mainWindow.on('ready-to-show', () => {
    mainWindow.show()
    console.log(
      `[furstar] window ready ${mainWindow.getBounds().width}x${mainWindow.getBounds().height}`
    )
  })

  mainWindow.webContents.on('did-finish-load', () => {
    console.log('[furstar] renderer loaded')
  })

  mainWindow.webContents.on('render-process-gone', (_event, details) => {
    console.error('[furstar] renderer gone', details.reason)
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

const hasSingleInstanceLock = app.requestSingleInstanceLock()

if (!hasSingleInstanceLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    const existing = BrowserWindow.getAllWindows()[0]
    if (!existing) return
    if (existing.isMinimized()) existing.restore()
    existing.focus()
  })

  app.whenReady().then(async () => {
    electronApp.setAppUserModelId('com.furstar.app')
    configureVaultAccess({ packaged: app.isPackaged })

    nativeCapabilities = await probeNativeModules()
    console.log('[furstar] native modules', nativeCapabilities)

    app.on('browser-window-created', (_, window) => {
      optimizer.watchWindowShortcuts(window)
      hardenContents(window.webContents)
    })

    session.defaultSession.setPermissionRequestHandler((_contents, _permission, callback) => {
      callback(false)
    })
    session.defaultSession.setPermissionCheckHandler(() => false)
    installNetworkGuard(app.isPackaged)
    installContentSecurityPolicy(app.isPackaged)

    const vaultService = new VaultService()
    const backupService = new BackupService(vaultService, { appVersion: app.getVersion() })
    const mediaService = new MediaService(vaultService)
    const musicService = new MusicService(vaultService)
    const pickerGate = new MediaPickerGate()
    const audioPickerGate = new MediaPickerGate()
    const runtime = {
      version: app.getVersion(),
      electron: process.versions.electron ?? '',
      chrome: process.versions.chrome ?? '',
      node: process.versions.node,
      capabilities: nativeCapabilities
    }

    const router = new IpcRouter({
      vault: vaultService,
      backup: backupService,
      media: mediaService,
      picker: pickerGate,
      audioPicker: audioPickerGate,
      musicService,
      appInfo: () => buildAppInfo(vaultService, runtime),
      pickDirectory: pickVaultDirectory,
      pickImage: pickImageFile,
      pickAudio: pickAudioFile,
      setFullscreen: (fullscreen: boolean) => {
        const win = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0]
        if (!win) throw new ServiceError('INTERNAL')
        if (win.isFullScreen() !== fullscreen) {
          win.setFullScreen(fullscreen)
        }
        return { fullscreen }
      },
      quit: () => app.quit()
    })
    registerIpcHandlers(router)
    installMediaProtocol(vaultService)
    installAudioProtocol(vaultService)
    app.on('will-quit', () => vaultService.close())

    installApplicationMenu()
    createWindow()

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow()
    })
  })

  app.on('web-contents-created', (_event, contents) => {
    contents.setWindowOpenHandler(() => ({ action: 'deny' }))
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit()
    }
  })
}

// shell 仅用于未来显式确认后的外部链接；Wave 0 不打开任何外部内容。
void shell
