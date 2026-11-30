import { describe, it } from 'node:test'
import { strict as assert } from 'assert'
import type { Request, Response } from 'express'
import { _resetLogger } from '@data-fair/lib-node/log.js'
import { runHealthChecks, createPingHandler, createStatusHandler, type HealthCheck } from './health.js'

const lines: any[] = []
_resetLogger({ format: 'json', destination: { write: (s: string) => { for (const l of s.split('\n')) if (l) lines.push(JSON.parse(l)) } } })

const ok = (name: string): HealthCheck => ({ name, fn: async () => {} })
const failing = (name: string, message = 'down'): HealthCheck => ({ name, fn: async () => { throw new Error(message) } })

function mockRes () {
  const res = {
    statusCode: 200,
    headers: {} as Record<string, string>,
    body: undefined as unknown,
    status (code: number) { res.statusCode = code; return res },
    set (name: string, value: string) { res.headers[name.toLowerCase()] = value; return res },
    send (body: unknown) { res.body = body; return res },
    json (body: unknown) { res.body = body; return res }
  }
  return res
}

async function call (handler: ReturnType<typeof createPingHandler>) {
  const req = {} as Request
  const res = mockRes()
  await handler(req, res as unknown as Response, () => {})
  return { req, res }
}

describe('runHealthChecks', () => {
  it('all ok', async () => {
    const status = await runHealthChecks([ok('mongodb'), ok('elasticsearch')])
    assert.equal(status.status, 'ok')
    assert.equal(status.message, 'Service is ok')
    assert.equal(status.details.length, 2)
    assert.ok(status.details.every(d => d.status === 'ok' && typeof d.timeInMs === 'number'))
  })

  it('one error', async () => {
    const status = await runHealthChecks([failing('mongodb'), ok('elasticsearch')])
    assert.equal(status.status, 'error')
    assert.equal(status.message, 'Problem with : mongodb')
    const detail = status.details.find(d => d.name === 'mongodb')
    assert.equal(detail?.status, 'error')
    assert.match(detail?.message ?? '', /down/)
    assert.ok(lines.some(l => l.code === 'health-check-error' && l.check === 'mongodb'))
  })

  it('times out a hung check', async () => {
    const start = Date.now()
    const status = await runHealthChecks([{ name: 'hung', fn: () => new Promise(() => {}) }], { timeoutMs: 50 })
    assert.equal(status.status, 'error')
    assert.ok(Date.now() - start < 500)
    assert.match(status.details[0].message ?? '', /timeout/i)
  })

  it('non-Error rejection and sync throw', async () => {
    const status = await runHealthChecks([
      // eslint-disable-next-line no-throw-literal
      { name: 'literal', fn: async () => { throw 'boom' } },
      { name: 'sync', fn: (() => { throw new Error('sync') }) as () => Promise<void> }
    ])
    assert.equal(status.status, 'error')
    assert.deepEqual(status.details.map(d => d.status), ['error', 'error'])
    assert.equal(status.details[0].message, 'boom')
  })
})

describe('createPingHandler', () => {
  it('answers ok', async () => {
    const { res } = await call(createPingHandler(() => [ok('mongodb')]))
    assert.equal(res.statusCode, 200)
    assert.equal(res.body, 'ok')
    assert.equal(res.headers['cache-control'], 'no-store')
  })

  it('answers 500 error without details', async () => {
    const { res } = await call(createPingHandler(() => [failing('mongodb', 'secret host')]))
    assert.equal(res.statusCode, 500)
    assert.equal(res.body, 'error')
    assert.equal(res.headers['cache-control'], 'no-store')
  })

  it('marks scope checked', async () => {
    const { req } = await call(createPingHandler(() => [ok('mongodb')]))
    assert.ok(Object.getOwnPropertySymbols(req).some(s => s.description === 'scope-checked'))
  })
})

describe('createStatusHandler', () => {
  it('sends the status details', async () => {
    const { res } = await call(createStatusHandler(() => [failing('mongodb'), ok('elasticsearch')]))
    const body = res.body as Awaited<ReturnType<typeof runHealthChecks>>
    assert.equal(body.status, 'error')
    assert.equal(body.details.length, 2)
  })
})
