import type { StatusId } from './ids'

export interface Status {
  id: StatusId
  key: string
  label: string
  iconKey: string
  color: string
  sortOrder: number
  enabled: boolean
}
