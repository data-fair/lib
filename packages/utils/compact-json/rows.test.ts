import { describe, it } from 'node:test'
import { strict as assert } from 'assert'
import { columnIndex, rowClass, withAccessors, rowArray } from '@data-fair/lib-utils/compact-json/rows.js'

const columns = ['commune', 'population', 'actif']
const rows = [['Nantes', 323204, true], ['Brest', null, false]]

type Commune = { commune: string, population: number | null, actif: boolean }

describe('columnIndex', () => {
  it('maps each column to its position', () => {
    const idx = columnIndex(columns)
    assert.deepEqual(idx, { commune: 0, population: 1, actif: 2 })
    assert.equal(rows[0][idx.population], 323204)
  })

  it('keeps a column named like an Object.prototype property', () => {
    const idx = columnIndex(['__proto__', 'constructor'])
    assert.equal(Reflect.get(idx, '__proto__'), 0)
    assert.equal(idx.constructor, 1)
  })
})

describe('rowClass', () => {
  it('reads each column through a getter', () => {
    const Row = rowClass<Commune>(columns)
    const row = new Row(rows[0])
    assert.equal(row.commune, 'Nantes')
    assert.equal(row.population, 323204)
    assert.equal(row.actif, true)
    assert.equal(row[rowArray], rows[0])
  })

  it('reads the array, it does not copy it', () => {
    const Row = rowClass<Commune>(columns)
    const values: any[] = ['Vannes', 1, true]
    const row = new Row(values)
    values[0] = 'Lorient'
    assert.equal(row.commune, 'Lorient')
  })

  it('defines the getters once per class: rows share a prototype holding them', () => {
    const Row = rowClass<Commune>(columns)
    const a = new Row(rows[0])
    const b = new Row(rows[1])
    assert.equal(Object.getPrototypeOf(a), Object.getPrototypeOf(b))
    assert.equal(Object.getPrototypeOf(a), Row.prototype)
    assert.equal(typeof Object.getOwnPropertyDescriptor(Row.prototype, 'commune')?.get, 'function')
    assert.equal(Object.getOwnPropertyDescriptor(a, 'commune'), undefined)
  })

  it('gives a plain object without the null values from toJSON, and so from JSON.stringify', () => {
    const Row = rowClass<Commune>(columns)
    assert.deepEqual(new Row(rows[1]).toJSON(), { commune: 'Brest', actif: false })
    assert.equal(JSON.stringify(new Row(rows[0])), '{"commune":"Nantes","population":323204,"actif":true}')
  })

  it('lists its keys in the static columns, invisible to Object.keys and spread', () => {
    const Row = rowClass<Commune>(columns)
    const row = new Row(rows[0])
    assert.deepEqual(Row.columns, columns)
    assert.ok(Object.isFrozen(Row.columns))
    // the pitfall documented in the README: the getters live on the prototype
    assert.deepEqual(Object.keys(row), [])
    assert.equal('commune' in { ...row }, false)
    // and the rows are not iterable: a row is not an array, toJSON or Row.columns enumerate it
    assert.equal(Symbol.iterator in row, false)
    assert.deepEqual(Row.columns.map(k => (row as any)[k]), rows[0])
  })

  it('makes independent classes for different columns', () => {
    const A = rowClass(['x'])
    const B = rowClass(['y'])
    assert.equal(new A([1]).x, 1)
    assert.equal((new B([1]) as any).x, undefined)
    assert.equal(new B([1]).y, 1)
  })

  it('supports columns named like the properties of plain objects', () => {
    const Row = rowClass(['constructor', '__proto__', 'r'])
    const row = new Row(['c', 'p', 'r'])
    assert.equal(row.constructor, 'c')
    assert.equal(Reflect.get(row, '__proto__'), 'p')
    assert.equal(row.r, 'r')
  })

  it('refuses a column named toJSON', () => {
    assert.throws(() => rowClass(['toJSON']), /toJSON/)
  })
})

describe('withAccessors', () => {
  it('wraps every row with one shared class', () => {
    const wrapped = withAccessors<Commune>(rows, columns)
    assert.equal(wrapped.length, 2)
    assert.equal(wrapped[1].commune, 'Brest')
    assert.equal(wrapped[1].population, null)
    assert.equal(Object.getPrototypeOf(wrapped[0]), Object.getPrototypeOf(wrapped[1]))
  })
})
