import { describe, it, before, after } from 'node:test'
import assert from 'node:assert'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { reportApplicationError } from './application-error.js'

const received: { url: string, body: string }[] = []
let status = 204
const server = http.createServer((req, res) => {
  let body = ''
  req.on('data', chunk => { body += chunk })
  req.on('end', () => {
    received.push({ url: req.url!, body })
    res.writeHead(status)
    res.end()
  })
})

const g = globalThis as { APPLICATION?: { href: string } }

before(async () => {
  await new Promise<void>(resolve => server.listen(0, resolve))
  g.APPLICATION = { href: `http://localhost:${(server.address() as AddressInfo).port}/api/v1/applications/app1` }
})
after(() => {
  delete g.APPLICATION
  server.closeAllConnections()
  server.close()
})

const settle = () => new Promise(resolve => setTimeout(resolve, 100))

describe('reportApplicationError', () => {
  it('posts the message once per page load', async () => {
    reportApplicationError('La colonne « commune » est introuvable.')
    reportApplicationError('La colonne « commune » est introuvable.')
    await settle()
    assert.equal(received.length, 1)
    assert.equal(received[0].url, '/api/v1/applications/app1/error')
    assert.deepEqual(JSON.parse(received[0].body), { message: 'La colonne « commune » est introuvable.' })
  })

  it('swallows a refused report without retrying', async () => {
    received.length = 0
    status = 403
    let unhandled: unknown = null
    const onUnhandled = (err: unknown) => { unhandled = err }
    process.on('unhandledRejection', onUnhandled)
    reportApplicationError('another message')
    await settle()
    process.off('unhandledRejection', onUnhandled)
    assert.equal(received.length, 1)
    assert.equal(unhandled, null)
  })

  it('does nothing outside a data-fair application', async () => {
    received.length = 0
    const application = g.APPLICATION
    delete g.APPLICATION
    reportApplicationError('a third message')
    g.APPLICATION = application
    await settle()
    assert.equal(received.length, 0)
  })
})
