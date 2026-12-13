import type { BackupKind } from './constants'
import type { BackupRunId } from './ids'

export type BackupRunStatus = 'running' | 'completed' | 'failed'

export interface BackupRun {
  id: BackupRunId
  kind: BackupKind
  startedAt: string
  completedAt: string | null
  status: BackupRunStatus
  outputPath: string | null
  errorCode: string | null
  errorMessage: string | null
}
