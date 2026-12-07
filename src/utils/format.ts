/**
 * Groups thousands the same way everywhere. Spanish skips the separator in
 * four-digit numbers unless grouping is forced.
 */
export function formatNumber(value: number, locale: string): string {
  return new Intl.NumberFormat(locale, { useGrouping: 'always' }).format(value)
}
