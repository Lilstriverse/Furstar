/** 金额以最小货币单位（通常为分）存取，绝不使用浮点金额作为真值。 */
export function toMinorUnits(amount: number, fractionDigits = 2): number {
  const factor = 10 ** fractionDigits
  return Math.round(amount * factor)
}

export function formatMoney(
  priceMinor: number | null,
  currencyCode: string | null,
  locale = 'zh-CN'
): string {
  if (priceMinor === null || currencyCode === null) return '—'
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: currencyCode
  }).format(priceMinor / 100)
}
