import type { Status } from '../../../../shared/contracts/status'
import { ServiceError } from '../../../errors'
import type { DatabaseHandle } from '../connection'
import { mapStatus, type StatusRow } from './mappers'

export function listStatuses(db: DatabaseHandle, enabledOnly = true): Status[] {
  const sql = enabledOnly
    ? 'SELECT * FROM statuses WHERE enabled = 1 ORDER BY sort_order'
    : 'SELECT * FROM statuses ORDER BY sort_order'
  const rows = db.prepare(sql).all() as unknown as StatusRow[]
  return rows.map(mapStatus)
}

export function getStatusById(db: DatabaseHandle, statusId: string): Status | null {
  const row = db.prepare('SELECT * FROM statuses WHERE id = ?').get(statusId) as
    StatusRow | undefined
  return row ? mapStatus(row) : null
}

export function getRequiredStatus(db: DatabaseHandle, statusId: string): Status {
  const status = getStatusById(db, statusId)
  if (!status) throw new ServiceError('NOT_FOUND', '没有找到对应的状态。')
  return status
}

export function getDefaultStatus(db: DatabaseHandle): Status {
  const row = db
    .prepare('SELECT * FROM statuses WHERE enabled = 1 ORDER BY sort_order LIMIT 1')
    .get() as StatusRow | undefined
  if (!row) throw new ServiceError('NOT_FOUND', '没有可用的状态预设。')
  return mapStatus(row)
}
