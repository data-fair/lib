// Reading a compact-json page as it streams. A server that fails after its first byte cuts the connection: a body
// that ends before its last line is a server error.

import type { CompactJsonHead } from './iterate.js'
import { textLines, decodeText } from '../text-lines.js'

export type CompactJsonStream = CompactJsonHead & { rows: AsyncIterable<any[]> }

const cut = (cause?: unknown) => Object.assign(new Error('compact-json: the response was cut'), { status: 500, cause })

/**
 * Read a page as it streams, from a fetch body or any async iterable of text chunks (a TextDecoderStream, a Node
 * stream with an encoding): resolves once the header is read, with `columns` (and `total` when exact); iterate `rows`
 * for the rows as they arrive; after the loop, the keys of the last line (`next`…) are on the page.
 * A cut body (the source ends or fails before the last line, a row does not parse) throws an Error with
 * `status: 500` and the failure as `cause`; the caller's own abort passes through as is. Refuses what this version
 * must not interpret (dicts, a column that is not a string).
 */
export const readCompactJson = async (source: ReadableStream<Uint8Array> | AsyncIterable<string>): Promise<CompactJsonStream> => {
  const lines = textLines(source instanceof ReadableStream ? decodeText(source) : source)
  // the next line; the end of the source or its failure is a cut body
  const nextLine = async () => {
    let next: IteratorResult<string>
    try {
      next = await lines.next()
    } catch (err) {
      if ((err as any)?.name === 'AbortError') throw err
      throw cut(err)
    }
    if (next.done) throw cut()
    return next.value
  }

  let page: CompactJsonStream
  try {
    // the header: the lines up to the one ending with "rows":[
    let headText = ''
    while (!headText.endsWith('"rows":[')) headText += await nextLine()
    page = JSON.parse(headText + ']}')
    if (!Array.isArray(page.columns) || page.columns.some((c: any) => typeof c !== 'string')) throw new Error('compact-json: columns is not an array of strings')
    if (page.dicts !== undefined) throw new Error('compact-json: column dictionaries (dicts) are not supported')
  } catch (err) {
    lines.return(undefined).catch(() => {})
    throw err
  }

  page.rows = (async function * () {
    try {
      while (true) {
        const line = await nextLine()
        if (!line) continue
        const isLast = line.startsWith(']')
        let value: any
        // only the last line can be cut: a line that does not parse is a cut body
        try { value = JSON.parse(isLast ? '{"rows":[' + line : line.endsWith(',') ? line.slice(0, -1) : line) } catch (err) { throw cut(err) }
        if (!isLast) {
          yield value
          continue
        }
        delete value.rows
        Object.assign(page, value)
        return
      }
    } finally {
      await lines.return(undefined).catch(() => {})
    }
  })()
  return page
}
