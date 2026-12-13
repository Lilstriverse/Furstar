import { readFileSync } from 'node:fs'
import { z } from 'zod'
import { VAULT_FORMAT_VERSION } from '../../../shared/contracts/constants'
import { ServiceError } from '../../errors'

const manifestSchema = z.object({
  vaultId: z.string().min(1),
  name: z.string().min(1).max(160),
  formatVersion: z.number().int().min(1),
  kind: z.enum(['test', 'user']).default('user'),
  createdAt: z.string().min(1)
})

export type VaultManifest = z.infer<typeof manifestSchema>

export function parseVaultManifest(raw: unknown): VaultManifest {
  const result = manifestSchema.safeParse(raw)
  if (!result.success) {
    throw new ServiceError('VAULT_INVALID', 'vault.json 格式无效。', result.error.issues)
  }
  if (result.data.formatVersion !== VAULT_FORMAT_VERSION) {
    throw new ServiceError(
      'VAULT_INVALID',
      `资料库格式版本 ${result.data.formatVersion} 不受支持。`
    )
  }
  return result.data
}

export function readVaultManifest(path: string): VaultManifest {
  let raw: string
  try {
    raw = readFileSync(path, 'utf8')
  } catch {
    throw new ServiceError('VAULT_NOT_FOUND', '没有找到 vault.json。')
  }
  try {
    return parseVaultManifest(JSON.parse(raw) as unknown)
  } catch (error) {
    if (error instanceof ServiceError) throw error
    throw new ServiceError('VAULT_INVALID', 'vault.json 不是有效的 JSON。')
  }
}
