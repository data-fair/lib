export interface FormatNumberOptions {
  /** Three by default, like toLocaleString; when set, small numbers are rounded to it too. */
  maximumFractionDigits?: number
  /** False for a number read as a code or an identifier (75001, 123456). */
  useGrouping?: boolean
}

const formatters = new Map<string, Intl.NumberFormat>()

/**
 * A number in the given locale, grouped from 5 digits on ('min2'): 1987 and 2024 stay whole,
 * 12 345 is grouped, in every language.
 * Below 0.001 and without maximumFractionDigits, the scientific notation (4,9E-4) keeps it from reading as 0.
 */
export function formatNumber (value: number, locale = 'fr', opts: FormatNumberOptions = {}): string {
  const scientific = opts.maximumFractionDigits === undefined && value !== 0 && Math.abs(value) < 1e-3
  // an Intl.NumberFormat built with options costs about 35 times its format() call: keep one per set
  const key = scientific ? `${locale}|sci` : `${locale}|${opts.maximumFractionDigits ?? ''}|${opts.useGrouping === false ? 0 : 1}`
  let formatter = formatters.get(key)
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, scientific
      ? { notation: 'scientific', maximumSignificantDigits: 4 }
      : { maximumFractionDigits: opts.maximumFractionDigits, useGrouping: opts.useGrouping === false ? false : 'min2' })
    formatters.set(key, formatter)
  }
  return formatter.format(value)
}
