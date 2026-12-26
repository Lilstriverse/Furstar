import { resolve } from 'node:path'
import { ServiceError } from '../../errors'

export interface MediaPickerGateOptions {
  /** 允许集合有效期，默认 10 分钟。 */
  ttlMs?: number
  /** 允许集合上限，默认 32 条。 */
  maxEntries?: number
  now?: () => number
}

/**
 * 图片选择器的内存允许集合：只有通过原生选择器选中的文件才能进入 media.import。
 * 条目一次性使用，过期或超出上限后自动失效，渲染层无法构造任意绝对路径。
 */
export class MediaPickerGate {
  private readonly entries = new Map<string, number>()
  private readonly ttlMs: number
  private readonly maxEntries: number
  private readonly now: () => number

  constructor(options: MediaPickerGateOptions = {}) {
    this.ttlMs = options.ttlMs ?? 10 * 60 * 1000
    this.maxEntries = options.maxEntries ?? 32
    this.now = options.now ?? Date.now
  }

  get size(): number {
    this.prune()
    return this.entries.size
  }

  allow(path: string): string {
    const key = resolve(path)
    this.prune()
    this.entries.delete(key)
    while (this.entries.size >= this.maxEntries) {
      const oldest = this.entries.keys().next()
      if (oldest.done) break
      this.entries.delete(oldest.value)
    }
    this.entries.set(key, this.now() + this.ttlMs)
    return key
  }

  /** 取出并作废一个允许路径；不在集合中或已过期时抛出稳定错误。 */
  consume(path: string, message = '请先通过图片选择器选择要导入的文件。'): string {
    const key = resolve(path)
    this.prune()
    const expiresAt = this.entries.get(key)
    if (expiresAt === undefined) {
      throw new ServiceError('UNSUPPORTED_MEDIA', message)
    }
    this.entries.delete(key)
    return key
  }

  clear(): void {
    this.entries.clear()
  }

  private prune(): void {
    const now = this.now()
    for (const [key, expiresAt] of this.entries) {
      if (expiresAt <= now) this.entries.delete(key)
    }
  }
}
