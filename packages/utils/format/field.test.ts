import type { Field } from '@data-fair/lib-common-types/application/index.js'
import { describe, it } from 'node:test'
import { strict as assert } from 'assert'
import { formatField, formatFieldValue, formatFieldValues } from '@data-fair/lib-utils/format/field.js'

const f = (props: Partial<Field>): Field => ({ key: 'k', type: 'string', ...props } as Field)

describe('formatFieldValue — empty', () => {
  it('renders an empty string for null, undefined and ""', () => {
    assert.equal(formatFieldValue(f({}), null), '')
    assert.equal(formatFieldValue(f({}), undefined), '')
    assert.equal(formatFieldValue(f({}), ''), '')
  })
})

describe('formatFieldValue — x-labels', () => {
  const field = f({ 'x-labels': { A: 'Actif', I: 'Inactif' } })
  it('resolves a coded value', () => {
    assert.equal(formatFieldValue(field, 'A'), 'Actif')
  })
  it('falls back to the raw value when the code is unknown', () => {
    assert.equal(formatFieldValue(field, 'Z'), 'Z')
  })
  it('wins over number formatting', () => {
    const coded = f({ type: 'integer', 'x-labels': { 1000: 'Faible' } })
    assert.equal(formatFieldValue(coded, 1000), 'Faible')
  })
  it('looks the raw value up, not the coerced one', () => {
    const padded = f({ type: 'integer', 'x-labels': { '01': 'Janvier' } })
    assert.equal(formatFieldValue(padded, '01'), 'Janvier')
  })
  it('ignores a value that only matches a prototype member', () => {
    const coded = f({ 'x-labels': { A: 'Actif' } })
    assert.equal(formatFieldValue(coded, 'toString'), 'toString')
  })
})

describe('formatFieldValue — booleans', () => {
  const field = f({ type: 'boolean' })
  it('renders Oui/Non in French', () => {
    assert.equal(formatFieldValue(field, true), 'Oui')
    assert.equal(formatFieldValue(field, false), 'Non')
  })
  it('renders Yes/No in English', () => {
    assert.equal(formatFieldValue(field, true, { locale: 'en' }), 'Yes')
    assert.equal(formatFieldValue(field, false, { locale: 'en' }), 'No')
  })
  it('follows the primary subtag of a regional locale', () => {
    assert.equal(formatFieldValue(field, true, { locale: 'en-US' }), 'Yes')
  })
  it('coerces the stringified value a values_agg bucket or a URL param hands back', () => {
    assert.equal(formatFieldValue(field, 'true'), 'Oui')
    assert.equal(formatFieldValue(field, 'false'), 'Non')
  })
  it('leaves a string that is neither true nor false alone', () => {
    assert.equal(formatFieldValue(field, 'oui'), 'oui')
  })
  it('falls back on English for a language without labels', () => {
    assert.equal(formatFieldValue(field, true, { locale: 'de' }), 'Yes')
  })
})

describe('formatFieldValue — numbers', () => {
  it('groups from 5 digits on, according to the locale', () => {
    assert.equal(formatFieldValue(f({ type: 'integer' }), 12345), '12\u202f345')
    assert.equal(formatFieldValue(f({ type: 'integer' }), 12345, { locale: 'en' }), '12,345')
  })
  it('leaves a 4-digit number whole, a year without its concept reads as a year', () => {
    assert.equal(formatFieldValue(f({ type: 'integer' }), 2024), '2024')
    assert.equal(formatFieldValue(f({ type: 'integer' }), 2024, { locale: 'en' }), '2024')
  })
  it('does not group at all with useGrouping false', () => {
    assert.equal(formatFieldValue(f({ type: 'integer' }), 75001, { useGrouping: false }), '75001')
  })
  it('coerces a numeric string coming back from a URL param', () => {
    assert.equal(formatFieldValue(f({ type: 'integer' }), '12345'), '12\u202f345')
  })
  it('leaves a string-typed column alone — a year with its concept is a string', () => {
    assert.equal(formatFieldValue(f({ type: 'string' }), '2011'), '2011')
  })
})

describe('formatFieldValue — dates', () => {
  it('formats a date from its format, with no concept needed', () => {
    assert.equal(formatFieldValue(f({ format: 'date' }), '2024-01-15'), '15/01/2024')
  })
  it('formats a date-time in the timezone it carries', () => {
    const out = formatFieldValue(f({ format: 'date-time' }), '2024-01-15T10:00:00+01:00')
    assert.equal(out, '15 janv. 2024 10:00')
  })
  it('still formats a column that only carries a date concept', () => {
    const field = f({ 'x-refersTo': 'http://schema.org/Date', format: 'date' })
    assert.equal(formatFieldValue(field, '2024-01-15'), '15/01/2024')
  })
  it('falls back to the raw value when the date cannot be parsed', () => {
    assert.equal(formatFieldValue(f({ format: 'date' }), 'n/a'), 'n/a')
  })
  it('uses the French localized formats in French, the default', () => {
    assert.equal(formatFieldValue(f({ format: 'date' }), '2024-01-15', { locale: 'fr' }), '15/01/2024')
    assert.equal(formatFieldValue(f({ format: 'date-time' }), '2024-01-15T10:00:00+01:00', { locale: 'fr-FR' }), '15 janv. 2024 10:00')
  })
  it('uses the English localized formats in English', () => {
    assert.equal(formatFieldValue(f({ format: 'date' }), '2024-01-15', { locale: 'en' }), '01/15/2024')
    assert.equal(formatFieldValue(f({ format: 'date-time' }), '2024-01-15T10:00:00+01:00', { locale: 'en' }), 'Jan 15, 2024 10:00 AM')
  })
  it('falls back on the English formats for a language whose dayjs locale is not loaded', () => {
    assert.equal(formatFieldValue(f({ format: 'date' }), '2024-01-15', { locale: 'de' }), '01/15/2024')
  })
  it('uses the formats of a language once its dayjs locale is loaded', async () => {
    await import('dayjs/locale/es.js')
    assert.equal(formatFieldValue(f({ format: 'date' }), '2024-01-15', { locale: 'es' }), '15/01/2024')
    assert.equal(formatFieldValue(f({ format: 'date-time' }), '2024-01-15T10:00:00+01:00', { locale: 'es-ES' }), '15 de ene de 2024 10:00')
  })
  it('falls back to the raw value in English too', () => {
    assert.equal(formatFieldValue(f({ format: 'date' }), 'n/a', { locale: 'en' }), 'n/a')
  })
})

describe('formatField — backward compatibility', () => {
  it('still reads the value out of the item', () => {
    const field = f({ key: 'statut', 'x-labels': { A: 'Actif' } })
    assert.equal(formatField({ statut: 'A' }, field), 'Actif')
  })
  it('still groups a number in French by default', () => {
    assert.equal(formatField({ k: 12345 }, f({ type: 'integer' })), '12\u202f345')
  })
  it('still renders an empty string for a missing key', () => {
    assert.equal(formatField({}, f({ key: 'absent' })), '')
  })
  it('takes the locale when it is given one', () => {
    assert.equal(formatField({ k: true }, f({ type: 'boolean' }), { locale: 'en' }), 'Yes')
  })
})

describe('formatFieldValues', () => {
  it('returns a single entry for a plain column', () => {
    assert.deepEqual(formatFieldValues(f({}), 'seul'), ['seul'])
  })
  it('splits a multi-valued column and formats each item', () => {
    const field = f({ separator: ',', 'x-labels': { A: 'Actif', I: 'Inactif' } })
    assert.deepEqual(formatFieldValues(field, 'A,I'), ['Actif', 'Inactif'])
  })
  it('trims the items around the separator', () => {
    assert.deepEqual(formatFieldValues(f({ separator: ';' }), 'a ; b'), ['a', 'b'])
  })
  it('drops empty items', () => {
    assert.deepEqual(formatFieldValues(f({ separator: ',' }), 'a,,b'), ['a', 'b'])
  })
  it('returns an empty array for an empty value', () => {
    assert.deepEqual(formatFieldValues(f({ separator: ',' }), ''), [])
    assert.deepEqual(formatFieldValues(f({}), null), [])
  })
  it('formats each item of an array, the shape arrays=true and geojson hand back', () => {
    const field = f({ separator: ',', 'x-labels': { A: 'Actif', I: 'Inactif' } })
    assert.deepEqual(formatFieldValues(field, ['A', 'I']), ['Actif', 'Inactif'])
  })
  it('formats an array item by item rather than stringifying the array', () => {
    assert.deepEqual(formatFieldValues(f({ type: 'integer', separator: ',' }), [12345, 67890]), ['12\u202f345', '67\u202f890'])
  })
  it('drops the empty items of an array', () => {
    assert.deepEqual(formatFieldValues(f({ separator: ',' }), ['a', '', null, 'b']), ['a', 'b'])
  })
  it('returns an empty array for an empty array', () => {
    assert.deepEqual(formatFieldValues(f({ separator: ',' }), []), [])
  })
  it('keeps the separator raw so a value is not split inside an item', () => {
    assert.deepEqual(formatFieldValues(f({ separator: ' - ' }), 'Jean-Pierre - Marie'), ['Jean-Pierre', 'Marie'])
  })
})

describe('formatFieldValue — multi-valued', () => {
  it('joins the items so a single-string caller keeps working', () => {
    const field = f({ separator: ',', 'x-labels': { A: 'Actif', I: 'Inactif' } })
    assert.equal(formatFieldValue(field, 'A,I'), 'Actif, Inactif')
  })
  it('joins the items of an array the same way', () => {
    const field = f({ separator: ',', 'x-labels': { A: 'Actif', I: 'Inactif' } })
    assert.equal(formatFieldValue(field, ['A', 'I']), 'Actif, Inactif')
  })
})

describe('formatFieldValue — concepts', () => {
  it('renders the file name of an attachment column', () => {
    const field = f({ 'x-concept': { id: 'attachment' } })
    assert.equal(formatFieldValue(field, 'https://example.com/files/rapport%202024.pdf?x=1'), 'rapport 2024.pdf')
  })
  it('falls back to x-refersTo for an attachment column', () => {
    const field = f({ 'x-refersTo': 'http://schema.org/DigitalDocument' })
    assert.equal(formatFieldValue(field, 'docs/annexe.pdf'), 'annexe.pdf')
  })
  it('accepts the mirror scheme of the attachment concept uri', () => {
    const field = f({ 'x-refersTo': 'https://schema.org/DigitalDocument' })
    assert.equal(formatFieldValue(field, 'docs/annexe.pdf'), 'annexe.pdf')
  })
  it('renders the host name of a web page column', () => {
    const field = f({ 'x-concept': { id: 'webPage' } })
    assert.equal(formatFieldValue(field, 'https://www.data.gouv.fr/foo'), 'data.gouv.fr')
  })
  it('falls back to x-refersTo for a web page column', () => {
    const field = f({ 'x-refersTo': 'https://schema.org/WebPage' })
    assert.equal(formatFieldValue(field, 'data.gouv.fr/foo'), 'data.gouv.fr')
  })
  it('keeps an x-label over the concept', () => {
    const field = f({ 'x-concept': { id: 'webPage' }, 'x-labels': { 'https://a.fr': 'Site A' } })
    assert.equal(formatFieldValue(field, 'https://a.fr'), 'Site A')
  })
  it('renders the raw string for a concept the lib does not know', () => {
    const field = f({ 'x-concept': { id: 'siret' }, type: 'string' })
    assert.equal(formatFieldValue(field, '82898347800014'), '82898347800014')
  })
})
