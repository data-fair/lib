// Checker of the compact-json contract, for producers' tests and anyone validating a body.
// The contract: https://github.com/data-fair/data-fair/blob/master/docs/architecture/compact-json.md

const assert = (ok: any, lineIndex: number, message: string) => {
  if (!ok) throw new Error(`compact-json line ${lineIndex + 1}: ${message}`)
}

// JSON.parse, its error prefixed with the line
const parse = (text: string, lineIndex: number) => {
  try {
    return JSON.parse(text)
  } catch (err: any) {
    throw new Error(`compact-json line ${lineIndex + 1}: ${err.message}`)
  }
}

/**
 * Check a whole compact-json body against the contract: returns for a complete document, throws on a broken rule
 * (a body cut before its last line included).
 */
export const checkCompactJson = (text: string): void => {
  assert(!text.includes('\r'), 0, 'the body holds a \\r')
  const lines = text.split('\n')

  assert(lines[0].startsWith('{') && lines[0].endsWith('"columns":'), 0, 'does not start with { and end with "columns":')
  const head = parse(lines[0] + '[]}', 0)
  assert(lines[1]?.endsWith(',"rows":['), 1, 'does not end with ,"rows":[')
  const columns = parse(lines[1].slice(0, -9), 1)
  assert(Array.isArray(columns) && columns.every(c => typeof c === 'string'), 1, 'the columns are not an array of strings')

  const lastRow = lines.length - 2
  for (let i = 2; i <= lastRow; i++) {
    const isLast = i === lastRow
    assert(lines[i].endsWith(',') !== isLast, i, isLast ? 'the last row is followed by a comma' : 'a row is not followed by a comma')
    const row = parse(isLast ? lines[i] : lines[i].slice(0, -1), i)
    assert(Array.isArray(row) && row.length === columns.length, i, `not an array of ${columns.length} values`)
  }

  const lastIndex = lines.length - 1
  assert(lastIndex >= 2 && lines[lastIndex].startsWith(']') && lines[lastIndex].endsWith('}'), lastIndex, 'the body does not end with a last line starting with ] and ending with }')
  const footer = parse('{"rows":[' + lines[lastIndex], lastIndex)
  for (const key of Object.keys(footer)) {
    if (key === 'rows') continue
    assert(!Object.hasOwn(head, key) && key !== 'dicts', lastIndex, `the key ${key} is on the last line`)
  }
  parse(text, lastIndex)
}
