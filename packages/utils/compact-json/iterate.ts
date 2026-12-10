// Iterating the rows of a compact-json page held as text, from a successful response.
// Layout: line 1 `{"total":N,"columns":` (or `{"columns":`), line 2 `[…],"rows":[`, then one JSON array per line
// followed by `,` except the last, then a last line starting with `]` with the keys known at the end.

export type CompactJsonHead = { columns: string[], total?: number, next?: string, [key: string]: any }
export type CompactJsonRows = CompactJsonHead & { rows: Iterable<any[]> }

/**
 * Read the text of a complete page without holding its rows: returns the header (`columns`, `total` when exact),
 * `rows` iterates the rows, each parsed when reached; after the loop, the keys of the last line (`next`…) are on
 * the page. A text that does not follow the layout throws the error of JSON.parse.
 */
export const iterateCompactJson = (text: string): CompactJsonRows => {
  let pos = text.indexOf('\n', text.indexOf('\n') + 1) + 1
  const page = JSON.parse(text.slice(0, pos - 1) + ']}')
  page.rows = (function * () {
    while (true) {
      const end = text.indexOf('\n', pos)
      const line = end === -1 ? text.slice(pos) : text.slice(pos, end)
      if (line.startsWith(']')) {
        const footer = JSON.parse('{"rows":[' + line)
        delete footer.rows
        Object.assign(page, footer)
        return
      }
      if (end === -1) throw new Error('compact-json: the text ends before its last line')
      pos = end + 1
      yield JSON.parse(line.endsWith(',') ? line.slice(0, -1) : line)
    }
  })()
  return page
}
