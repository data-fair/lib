import { describe, it } from 'node:test'
import { strict as assert } from 'assert'
import { checkCompactJson } from '@data-fair/lib-utils/compact-json/check.js'

const special = ['a\nb', 'c\r\nd\re', 'quote " and \\ backslash', 'sep\u2028par\u2029end', '{"error":"not a line"}', '],"next":"x"}']

const valid: Record<string, string> = {
  'with total': '{"total":2,"columns":\n["a","b"],"rows":[\n[1,"x"],\n[2,null]\n],"next":"https://example.com/lines?after=2"}',
  'without total, approximate total and meta on the last line': '{"columns":\n["a"],"rows":[\n[1]\n],"total":5,"meta":{"totalMarginPct":2.5}}',
  'empty page': '{"total":0,"columns":\n["a"],"rows":[\n]}',
  'one row, no other key': '{"columns":\n["a"],"rows":[\n[1]\n]}',
  'no column': '{"columns":\n[],"rows":[\n[],\n[]\n]}',
  'special characters in values': '{"columns":\n["v","i"],"rows":[\n' + special.map((v, i) => JSON.stringify([v, i])).join(',\n') + '\n]}',
  'nested arrays and objects': '{"columns":\n["g","tags"],"rows":[\n[{"type":"Point","coordinates":[1.5,2]},["x","y"]],\n[null,[]]\n]}',
  'whitespace inside a line': '{ "total": 1, "columns":\n[ "a" ],"rows":[\n[ 1 ]\n] }',
  'a last-line key named like an Object.prototype member': '{"columns":\n["a"],"rows":[\n[1]\n],"toString":1}',
  'key names inside nested values': '{"meta":{"rows":1,"columns":2,"total":3},"columns":\n["a"],"rows":[\n[{"rows":[]}]\n],"total":1,"next":"\\"rows\\":"}'
}

// each breaks one rule once
const invalid: [string, string][] = [
  ['line 1 not ending with "columns":', '{"total":2,"columns" :\n["a"],"rows":[\n[1]\n]}'],
  ['line 1 not starting with {', '"columns":\n["a"],"rows":[\n[1]\n]}'],
  ['line 1 not JSON', '{"total":,"columns":\n["a"],"rows":[\n[1]\n]}'],
  ['rows on their own line', '{"columns":\n["a"],\n"rows":[\n[1]\n]}'],
  ['a column that is not a string', '{"columns":\n["a",{"key":"b"}],"rows":[\n[1,2]\n]}'],
  ['columns not an array', '{"columns":\n"a","rows":[\n[1]\n]}'],
  ['a row with a value missing', '{"columns":\n["a","b"],"rows":[\n[1,2],\n[3]\n]}'],
  ['a row without its comma', '{"columns":\n["a"],"rows":[\n[1]\n[2]\n]}'],
  ['the last row followed by a comma', '{"columns":\n["a"],"rows":[\n[1],\n[2],\n]}'],
  ['a row that is an object', '{"columns":\n["a"],"rows":[\n{"a":1}\n]}'],
  ['no last line', '{"columns":\n["a"],"rows":[\n[1],\n[2]'],
  ['a last line not ending with }', '{"columns":\n["a"],"rows":[\n[1]\n],"next":"n"'],
  ['\\r\\n line breaks', '{"columns":\r\n["a"],"rows":[\r\n[1]\r\n]}'],
  ['a blank line', '{"columns":\n["a"],"rows":[\n\n[1]\n]}'],
  ['a line break after the last line', '{"columns":\n["a"],"rows":[\n[1]\n]}\n'],
  ['a key both on line 1 and on the last line', '{"total":1,"columns":\n["a"],"rows":[\n[1]\n],"total":1}'],
  ['columns on the last line', '{"columns":\n["a"],"rows":[\n[1]\n],"columns":["a"]}'],
  ['dicts on the last line', '{"columns":\n["a"],"rows":[\n[0]\n],"dicts":{"a":["x"]}}'],
  ['a body cut after a row', '{"columns":\n["a"],"rows":[\n[1],\n'],
  ['a line after the rows that is not the last line', '{"columns":\n["a"],"rows":[\n[1]\n{"error":{"status":500,"message":"Internal Server Error"}}\n']
]

describe('checkCompactJson', () => {
  for (const [name, text] of Object.entries(valid)) {
    it('accepts a valid body: ' + name, () => {
      assert.equal(checkCompactJson(text), undefined)
    })
  }

  for (const [name, text] of invalid) {
    it(`refuses: ${name}`, () => {
      assert.throws(() => checkCompactJson(text), /^Error: compact-json line \d+: /)
    })
  }
})
