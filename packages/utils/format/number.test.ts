import { describe, it } from 'node:test'
import { strict as assert } from 'assert'
import { formatNumber } from '@data-fair/lib-utils/format/number.js'

describe('formatNumber', () => {
  it('leaves a 4-digit number whole, a year reads as a year', () => {
    assert.equal(formatNumber(1987), '1987')
    assert.equal(formatNumber(1987, 'en'), '1987')
  })
  it('groups from 5 digits on, with the separator of the locale', () => {
    assert.equal(formatNumber(12345), '12\u202f345')
    assert.equal(formatNumber(12345, 'en'), '12,345')
    assert.equal(formatNumber(1234567, 'de'), '1.234.567')
  })
  it('uses the decimal mark of the locale and three decimals by default', () => {
    assert.equal(formatNumber(1234.5678), '1234,568')
    assert.equal(formatNumber(1234.5678, 'en'), '1234.568')
  })
  it('takes a maximum number of decimals', () => {
    assert.equal(formatNumber(12345.678, 'fr', { maximumFractionDigits: 1 }), '12\u202f345,7')
    assert.equal(formatNumber(12345.678, 'fr', { maximumFractionDigits: 0 }), '12\u202f346')
  })
  it('does not group at all with useGrouping false', () => {
    assert.equal(formatNumber(123456, 'fr', { useGrouping: false }), '123456')
    assert.equal(formatNumber(123456, 'en', { useGrouping: false }), '123456')
  })
  it('keeps the options of each call apart', () => {
    assert.equal(formatNumber(123456, 'fr', { useGrouping: false }), '123456')
    assert.equal(formatNumber(123456, 'fr'), '123\u202f456')
    assert.equal(formatNumber(1.23456, 'fr', { maximumFractionDigits: 2 }), '1,23')
    assert.equal(formatNumber(1.23456, 'fr'), '1,235')
  })
  it('groups a negative number the same way', () => {
    assert.equal(formatNumber(-1987, 'en'), '-1987')
    assert.equal(formatNumber(-12345, 'en'), '-12,345')
  })
})
