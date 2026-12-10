// Text lines from text chunks, and text chunks from a byte stream, as async iterators (browser and Node).

/**
 * Split text chunks into lines (separator `\n`, not kept). A last line without `\n` is yielded at the end.
 * Each chunk is scanned once: a long line spread over many chunks is joined once complete.
 */
export async function * textLines (chunks: AsyncIterable<string>): AsyncGenerator<string> {
  let pending: string[] = []
  for await (const chunk of chunks) {
    const i = chunk.lastIndexOf('\n')
    if (i === -1) {
      pending.push(chunk)
      continue
    }
    pending.push(chunk.slice(0, i))
    yield * pending.join('').split('\n')
    pending = [chunk.slice(i + 1)]
  }
  const rest = pending.join('')
  if (rest) yield rest
}

/**
 * The UTF-8 text of a byte stream (a fetch body); a failed read is thrown. Read with getReader(): the async
 * iteration of a ReadableStream is not available in every browser.
 */
export async function * decodeText (body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  try {
    while (true) {
      const read = await reader.read()
      if (read.done) break
      yield decoder.decode(read.value, { stream: true })
    }
    const rest = decoder.decode()
    if (rest) yield rest
  } finally {
    reader.cancel().catch(() => {})
  }
}
