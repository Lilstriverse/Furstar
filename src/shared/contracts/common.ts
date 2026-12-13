export interface Timestamped {
  /** ISO 8601，由主进程写入 */
  createdAt: string
  updatedAt: string
}

export interface SoftDeletable {
  /** ISO 8601；null/undefined 表示未删除。删除采用软删除。 */
  deletedAt?: string | null
}

export interface MoneyAmount {
  /** 最小货币单位（例如分），必须是整数 */
  priceMinor: number | null
  /** ISO 4217，例如 CNY */
  currencyCode: string | null
}
