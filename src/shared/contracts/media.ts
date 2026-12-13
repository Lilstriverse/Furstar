import type { MediaDerivativeKind, MediaStatus } from './constants'
import type { MediaAssetId } from './ids'

/** 受控媒体协议允许的派生视图；original 表示原图。 */
export type MediaVariant = MediaDerivativeKind | 'original'

export interface MediaAsset {
  id: MediaAssetId
  /** 内容哈希，用于去重与完整性校验 */
  sha256: string
  originalFilename: string
  mimeType: string
  byteSize: number
  width: number | null
  height: number | null
  /** 资料库内相对路径，绝不保存机器专属绝对路径 */
  storageKey: string
  status: MediaStatus
  createdAt: string
}

export interface MediaDerivative {
  id: string
  mediaId: MediaAssetId
  kind: MediaDerivativeKind
  storageKey: string
  width: number
  height: number
  generatorVersion: number
}

export interface MediaImportResult {
  asset: MediaAsset
  derivatives: MediaDerivative[]
}

export interface PickImageResult {
  /** 用户取消时为 null；路径只用于立即交给 media.import。 */
  path: string | null
}
