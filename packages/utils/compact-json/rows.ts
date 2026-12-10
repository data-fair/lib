// The recommended in-memory shapes of the rows of a compact-json page, kept as the arrays JSON.parse gives:
// direct iteration by index (columnIndex), or one accessor object per row (rowClass, withAccessors).
// See README.md next to this file for the measured comparison.

/** The key under which an accessor row holds its array: a symbol, so it never collides with a column. */
export const rowArray: unique symbol = Symbol('compact-json row array')

export type CompactRow<T extends object = Record<string, any>> = Readonly<T> & {
  [rowArray]: any[]
  /** a plain object of the row, null values omitted (the shape of format=json) */
  toJSON (): Partial<T>
}

export type CompactRowClass<T extends object = Record<string, any>> = {
  new (values: any[]): CompactRow<T>
  /** the keys of the rows: their getters live on the prototype, Object.keys, spread and for…in do not see them */
  readonly columns: readonly string[]
}

/** Key → position of each column, to read the row arrays directly: `row[idx.commune]`. */
export const columnIndex = (columns: readonly string[]): Record<string, number> => {
  return Object.fromEntries(columns.map((key, i) => [key, i]))
}

/**
 * A class whose instances wrap one row array and read it through one getter per column: `new Row(array).commune`.
 * The getters are defined once, on the prototype: build one class per page (per columns), never one per row.
 */
export const rowClass = <T extends object = Record<string, any>>(columns: readonly string[]): CompactRowClass<T> => {
  if (columns.includes('toJSON')) throw new Error('compact-json: a column named toJSON cannot be read through accessors')
  const keys = Object.freeze([...columns])
  class Row {
    static readonly columns = keys
    declare [rowArray]: any[]
    constructor (values: any[]) {
      this[rowArray] = values
    }

    toJSON () {
      // a plain object without the null values; a __proto__ column is an own key
      const values = this[rowArray]
      const o: Record<string, any> = {}
      for (let i = 0; i < keys.length; i++) {
        const v = values[i]
        if (v === null || v === undefined) continue
        if (keys[i] === '__proto__') Object.defineProperty(o, '__proto__', { value: v, enumerable: true, writable: true, configurable: true })
        else o[keys[i]] = v
      }
      return o
    }
  }
  for (let i = 0; i < keys.length; i++) {
    Object.defineProperty(Row.prototype, keys[i], {
      get (this: Row) { return this[rowArray][i] },
      configurable: true
    })
  }
  return Row as unknown as CompactRowClass<T>
}

/** Every row wrapped by one accessor class built for these columns. */
export const withAccessors = <T extends object = Record<string, any>>(rows: any[][], columns: readonly string[]): CompactRow<T>[] => {
  const Row = rowClass<T>(columns)
  return rows.map(r => new Row(r))
}
