import { app, BrowserWindow, Menu } from 'electron'
import { buildApplicationMenuTemplate } from './menu-template'

export function installApplicationMenu(): void {
  const template = buildApplicationMenuTemplate({
    platform: process.platform,
    appName: app.getName()
  })
  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}

export function installEditableContextMenu(window: BrowserWindow): void {
  window.webContents.on('context-menu', (_event, params) => {
    if (!params.isEditable) return
    const menu = Menu.buildFromTemplate([
      { role: 'cut', enabled: params.editFlags.canCut },
      { role: 'copy', enabled: params.editFlags.canCopy },
      { role: 'paste', enabled: params.editFlags.canPaste },
      { type: 'separator' },
      { role: 'selectAll', enabled: params.editFlags.canSelectAll }
    ])
    menu.popup({ window })
  })
}
