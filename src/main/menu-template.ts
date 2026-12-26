import type { MenuItemConstructorOptions } from 'electron'

export interface ApplicationMenuTemplateOptions {
  platform: NodeJS.Platform
  appName: string
}

/**
 * 纯菜单模板：仅使用 Electron 的类型定义，便于在 Node 环境下直接测试。
 * 编辑菜单依赖 Electron role 的默认快捷键（⌘C / ⌘V / ⌘X / ⌘A / ⌘Z 等）。
 */
export function buildApplicationMenuTemplate(
  options: ApplicationMenuTemplateOptions
): MenuItemConstructorOptions[] {
  const template: MenuItemConstructorOptions[] = []

  if (options.platform === 'darwin') {
    template.push({
      label: options.appName,
      submenu: [
        { role: 'about' },
        { type: 'separator' },
        { role: 'hide' },
        { role: 'hideOthers' },
        { role: 'unhide' },
        { type: 'separator' },
        { role: 'quit' }
      ]
    })
  }

  template.push({
    label: '编辑',
    submenu: [
      { role: 'undo' },
      { role: 'redo' },
      { type: 'separator' },
      { role: 'cut' },
      { role: 'copy' },
      { role: 'paste' },
      { role: 'pasteAndMatchStyle' },
      { role: 'delete' },
      { type: 'separator' },
      { role: 'selectAll' }
    ]
  })

  template.push({ role: 'windowMenu' })

  return template
}
