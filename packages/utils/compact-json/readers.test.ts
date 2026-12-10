import { describe, it } from 'node:test'
import { strict as assert } from 'assert'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { readCompactJson } from '@data-fair/lib-utils/compact-json/stream.js'
import { iterateCompactJson } from '@data-fair/lib-utils/compact-json/iterate.js'

const encode = (x: string | Uint8Array) => typeof x === 'string' ? new TextEncoder().encode(x) : x

const streamOf = (...chunks: (string | Uint8Array)[]) => new ReadableStream<Uint8Array>({
  start (c) {
    for (const x of chunks) c.enqueue(encode(x))
    c.close()
  }
})

// delivers its text then fails on the next read, as a cut connection does in a browser
const failingStreamOf = (text: string) => {
  let sent = false
  return new ReadableStream<Uint8Array>({
    pull (c) {
      if (sent) return c.error(new TypeError('network error'))
      sent = true
      c.enqueue(encode(text))
    }
  }, { highWaterMark: 0 })
}

// reads a whole stream: the page, its rows and the error if any
const readAll = async (body: ReadableStream<Uint8Array> | AsyncIterable<string>) => {
  const rows: any[][] = []
  let page: any
  try {
    page = await readCompactJson(body)
    for await (const row of page.rows) rows.push(row)
    return { page, rows }
  } catch (error: any) {
    return { page, rows, error }
  }
}

// a cut body is a server error
const isCut = (err: any) => err instanceof Error && err.message === 'compact-json: the response was cut' && (err as any).status === 500

const special = ['a\nb', 'c\r\nd\re', 'quote " and \\ backslash', 'sep\u2028par\u2029end', '{"error":"not a line"}', '],"next":"x"}']
const specialText = '{"total":6,"columns":\n["v","i"],"rows":[\n' + special.map((v, i) => JSON.stringify([v, i])).join(',\n') + '\n],"next":"n"}'

describe('readCompactJson', () => {
  it('gives the header first, then the rows, then the keys of the last line', async () => {
    const page = await readCompactJson(streamOf('{"total":2,"columns":\n["a"],"rows":[\n[1],\n', '[2]\n],"next":"n"}'))
    assert.deepEqual(page.columns, ['a'])
    assert.equal(page.total, 2)
    assert.equal(page.next, undefined)
    const rows = []
    for await (const row of page.rows) rows.push(row)
    assert.deepEqual(rows, [[1], [2]])
    assert.equal(page.next, 'n')
  })

  it('reads chunks split anywhere: header, rows, multi-byte characters, a last line without newline', async () => {
    const bytes = encode('{"to' + 'tal":1,"columns":\n["a"],"rows":[\n["é",1],\n[2]\n],"total":5}')
    const cuts = [3, 20, bytes.indexOf(0xC3) + 1, bytes.length - 4]
    const chunks = [0, ...cuts].map((start, i) => bytes.slice(start, cuts[i] ?? bytes.length))
    const { page, rows, error } = await readAll(streamOf(...chunks))
    assert.equal(error, undefined)
    assert.deepEqual(rows, [['é', 1], [2]])
    assert.equal(page.total, 5)
  })

  it('reads \\n, \\r, quotes and U+2028 inside values', async () => {
    const { rows } = await readAll(streamOf(specialText))
    assert.deepEqual(rows, special.map((v, i) => [v, i]))
  })

  it('reads an empty page', async () => {
    const { page, rows, error } = await readAll(streamOf('{"total":0,"columns":\n["a"],"rows":[\n]}'))
    assert.equal(error, undefined)
    assert.deepEqual(rows, [])
    assert.equal(page.total, 0)
  })

  it('reads text chunks as well as a byte stream', async () => {
    async function * chunks () { yield '{"columns":\n["a"],"rows":[\n[1],'; yield '\n[2]\n],"next":"n"}' }
    const { page, rows } = await readAll(chunks())
    assert.deepEqual(rows, [[1], [2]])
    assert.equal(page.next, 'n')
  })

  it('throws a 500 for a body cut in a row, after a complete row, in the last line or before the header', async () => {
    for (const text of ['{"columns":\n["a"],"rows":[\n[1],\n[2', '{"columns":\n["a"],"rows":[\n[1],\n', '{"columns":\n["a"],"rows":[\n[1]\n],"next":"abc', '{"columns":', '']) {
      const { error } = await readAll(streamOf(text))
      assert.ok(isCut(error), JSON.stringify(text))
    }
  })

  it('throws a 500 for a failed read, with the failure as cause', async () => {
    const { rows, error } = await readAll(failingStreamOf('{"columns":\n["a"],"rows":[\n[1],\n[2'))
    assert.deepEqual(rows, [[1]])
    assert.ok(isCut(error) && error.cause instanceof TypeError)
  })

  it('refuses dicts and columns that are not strings', async () => {
    await assert.rejects(readCompactJson(streamOf('{"columns":\n["a"],"dicts":[["x"]],"rows":[\n[0]\n]}')), /dicts/)
    await assert.rejects(readCompactJson(streamOf('{"columns":\n[{"key":"a"}],"rows":[\n[0]\n]}')), /columns/)
  })

  it('passes the caller\'s abort through as is', async () => {
    const server = createServer((req, res) => {
      res.writeHead(200, { 'content-type': 'application/json' })
      res.write('{"columns":\n["a"],"rows":[\n[1],\n')
    })
    await new Promise<void>(resolve => server.listen(0, resolve))
    try {
      const controller = new AbortController()
      const res = await fetch(`http://localhost:${(server.address() as AddressInfo).port}`, { signal: controller.signal })
      const page = await readCompactJson(res.body!)
      await assert.rejects(
        (async () => { for await (const row of page.rows) if (row) controller.abort() })(),
        (err: any) => err.name === 'AbortError'
      )
    } finally {
      server.closeAllConnections()
      server.close()
    }
  })

  it('reads a single row of 5 MB delivered in 1 KB chunks in linear time', async () => {
    const value = 'x'.repeat(5 * 1024 * 1024)
    const text = '{"columns":\n["a"],"rows":[\n' + JSON.stringify([value]) + '\n]}'
    const chunks: string[] = []
    for (let i = 0; i < text.length; i += 1024) chunks.push(text.slice(i, i + 1024))
    const start = performance.now()
    const { rows } = await readAll(streamOf(...chunks))
    const duration = performance.now() - start
    assert.equal(rows[0][0].length, value.length)
    assert.ok(duration < 1000, `${Math.round(duration)} ms`)
  })
})

describe('iterateCompactJson', () => {
  it('gives the header first, then each row when reached, then the keys of the last line', () => {
    const page = iterateCompactJson('{"total":2,"columns":\n["a"],"rows":[\n[1],\n[2]\n],"next":"n"}')
    assert.deepEqual(page.columns, ['a'])
    assert.equal(page.total, 2)
    assert.equal(page.next, undefined)
    const it = page.rows[Symbol.iterator]()
    assert.deepEqual(it.next().value, [1])
    assert.deepEqual([...{ [Symbol.iterator]: () => it }], [[2]])
    assert.equal(page.next, 'n')
  })

  it('reads the same pages as readCompactJson', async () => {
    for (const text of [
      specialText,
      '{"total":0,"columns":\n["a"],"rows":[\n]}',
      '{"columns":\n["a"],"rows":[\n[1]\n],"total":5,"meta":{"m":1}}'
    ]) {
      const streamed = await readAll(streamOf(text))
      const page = iterateCompactJson(text)
      const rows = [...page.rows]
      assert.deepEqual(rows, streamed.rows)
      assert.deepEqual({ ...page, rows: null }, { ...streamed.page, rows: null })
    }
  })

  it('throws on a text that ends before its last line, never loops', () => {
    assert.throws(() => [...iterateCompactJson('{"columns":\n["a"],"rows":[\n[1],\n[2]').rows])
  })
})
