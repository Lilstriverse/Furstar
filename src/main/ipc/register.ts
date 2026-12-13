import { ipcMain } from 'electron'
import type { IpcChannel } from '../../shared/contracts/ipc'
import { IMPLEMENTED_CHANNELS, type IpcRouter } from './router'

/** 主进程始终返回 ApiResult 信封，不再用 Error.message 传递错误码。 */
export function registerIpcHandlers(router: IpcRouter): void {
  for (const channel of IMPLEMENTED_CHANNELS) {
    const typedChannel = channel as IpcChannel
    ipcMain.handle(typedChannel, (_event, payload: unknown) => router.invoke(typedChannel, payload))
  }
}
