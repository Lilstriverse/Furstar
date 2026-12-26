import { app, dialog } from 'electron'
import type { PickDirectoryInput, PickImageInput } from '../../shared/contracts/inputs'
import type { PickImageResult } from '../../shared/contracts/media'
import type { PickAudioResult } from '../../shared/contracts/music'
import type { PickDirectoryResult } from '../../shared/contracts/vault'
import {
  imagePickerDefaultPath,
  isPackagedMode,
  TEST_VAULT_ROOT,
  vaultPickerDefaultPath
} from '../services/vault/paths'

const IMAGE_EXTENSIONS = ['png', 'jpg', 'jpeg', 'webp', 'gif']
const AUDIO_EXTENSIONS = ['mp3', 'm4a', 'ogg', 'wav', 'flac']

/**
 * 目录选择器只负责返回用户选择；路径守卫由 IPC 层统一施加，
 * 保证 picker 与 vault.open 使用同一套策略。
 */
export async function pickVaultDirectory(input: PickDirectoryInput): Promise<PickDirectoryResult> {
  const packaged = isPackagedMode()
  const result = await dialog.showOpenDialog({
    title: input.mode === 'create' ? '选择要新建资料库的目录' : '选择资料库目录',
    defaultPath: vaultPickerDefaultPath(packaged, app.getPath('documents')),
    properties: ['openDirectory', 'createDirectory'],
    buttonLabel: input.mode === 'create' ? '在这里新建' : '打开'
  })
  if (result.canceled || result.filePaths.length === 0) return { path: null }
  return { path: result.filePaths[0] }
}

/** 图片选择器：单选、只允许位图；允许集合由 IPC 层在守卫通过后写入。 */
export async function pickImageFile(input: PickImageInput): Promise<PickImageResult> {
  const packaged = isPackagedMode()
  const purposeLabel =
    input.purpose === 'artwork'
      ? '选择稿件图片'
      : input.purpose === 'timeline'
        ? '选择生命线图片'
        : '选择图片'
  const result = await dialog.showOpenDialog({
    title: purposeLabel,
    defaultPath: imagePickerDefaultPath(packaged, app.getPath('pictures')),
    properties: ['openFile'],
    filters: [{ name: '图片', extensions: IMAGE_EXTENSIONS }]
  })
  if (result.canceled || result.filePaths.length === 0) return { path: null }
  return { path: result.filePaths[0] }
}

/** 音频选择器：单选、只允许白名单音频；允许集合由 IPC 层在守卫通过后写入。 */
export async function pickAudioFile(): Promise<PickAudioResult> {
  const packaged = isPackagedMode()
  const result = await dialog.showOpenDialog({
    title: '选择音乐文件',
    defaultPath: packaged ? app.getPath('music') : TEST_VAULT_ROOT,
    properties: ['openFile'],
    filters: [{ name: '音频', extensions: AUDIO_EXTENSIONS }]
  })
  if (result.canceled || result.filePaths.length === 0) return { path: null }
  return { path: result.filePaths[0] }
}
