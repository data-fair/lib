import { describe, it, before, after } from 'node:test'
import assert from 'node:assert'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { createApp, ref } from 'vue'
import { createUiNotif } from './ui-notif.js'
import { useFetch } from './fetch.js'

// a fake API whose responses are released by the test
const releases: Record<string, () => void> = {}
const server = http.createServer(async (req, res) => {
  const id = req.url!.slice(1)
  await new Promise<void>(resolve => { releases[id] = resolve })
  res.writeHead(200, { 'content-type': 'application/json' })
  res.end(JSON.stringify({ id }))
})

let base = ''
before(async () => {
  await new Promise<void>(resolve => server.listen(0, resolve))
  base = `http://localhost:${(server.address() as AddressInfo).port}`
})
after(() => {
  for (const release of Object.values(releases)) release()
  server.closeAllConnections()
  server.close()
})

const until = async (condition: () => boolean) => {
  for (let i = 0; i < 400 && !condition(); i++) await new Promise(resolve => setTimeout(resolve, 5))
  assert.ok(condition(), 'condition not met in time')
}

const app = createApp({})
app.use(createUiNotif())

describe('useFetch', () => {
  it('stays loading when an aborted request is replaced by another one', async () => {
    const url = ref(`${base}/a`)
    const fetch = app.runWithContext(() => useFetch<{ id: string }>(url))
    await until(() => !!releases.a)
    url.value = `${base}/b`
    await until(() => !!releases.b)
    // let the aborted request settle
    await new Promise(resolve => setTimeout(resolve, 20))
    assert.strictEqual(fetch.loading.value, true)
    releases.b()
    await until(() => !fetch.loading.value)
    assert.deepStrictEqual(fetch.data.value, { id: 'b' })
  })
})
