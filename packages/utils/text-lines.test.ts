import { describe, it } from 'node:test'
import { strict as assert } from 'assert'
import { textLines, decodeText } from '@data-fair/lib-utils/text-lines.js'

const collect = async (it: AsyncIterable<string>) => {
  const out: string[] = []
  for await (const x of it) out.push(x)
  return out
}

async function * of (...chunks: string[]) { yield * chunks }

describe('textLines', () => {
  it('splits chunks into lines, wherever the chunks are cut', async () => {
    assert.deepEqual(await collect(textLines(of('a\nb', 'c\n', '', 'd', 'e\n\nf'))), ['a', 'bc', 'de', '', 'f'])
    assert.deepEqual(await collect(textLines(of('a\n'))), ['a'])
    assert.deepEqual(await collect(textLines(of())), [])
  })
})

describe('decodeText', () => {
  it('decodes UTF-8 split across chunks', async () => {
    const bytes = new TextEncoder().encode('aé\nb')
    const body = new ReadableStream<Uint8Array>({
      start (c) { c.enqueue(bytes.slice(0, 2)); c.enqueue(bytes.slice(2)); c.close() }
    })
    assert.equal((await collect(decodeText(body))).join(''), 'aé\nb')
  })

  it('throws a failed read', async () => {
    const body = new ReadableStream<Uint8Array>({ pull (c) { c.error(new TypeError('network error')) } })
    await assert.rejects(collect(decodeText(body)), TypeError)
  })
})
