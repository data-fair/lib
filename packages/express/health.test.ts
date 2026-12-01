import { describe, it } from 'node:test'
import { strict as assert } from 'assert'
import type { Request, Response } from 'express'
import { _resetLogger } from '@data-fair/lib-node/log.js'
import { runHealthChecks, createPingHandler, createStatusHandler, warningOnFailure, type HealthCheck } from './health.js'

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

  it('a check returning a warning makes a warning status', async () => {
    const status = await runHealthChecks([ok('w-mongodb'), { name: 'w-es', fn: async () => ({ warning: 'Health status is yellow' }) }])
    assert.equal(status.status, 'warning')
    assert.equal(status.message, 'Warning on : w-es')
    assert.deepEqual(status.details.find(d => d.name === 'w-es'), { name: 'w-es', status: 'warning', timeInMs: status.details[1].timeInMs, message: 'Health status is yellow' })
  })

  it('an error wins over a warning', async () => {
    const status = await runHealthChecks([failing('e-mongodb'), { name: 'e-es', fn: async () => ({ warning: 'yellow' }) }])
    assert.equal(status.status, 'error')
    assert.equal(status.message, 'Problem with : e-mongodb; warning on : e-es')
  })

  it('a slow check is a warning', async () => {
    const slow: HealthCheck = { name: 's-slow', fn: () => new Promise(resolve => setTimeout(resolve, 60)) }
    const status = await runHealthChecks([slow], { slowMs: 20 })
    assert.equal(status.status, 'warning')
    assert.match(status.details[0].message ?? '', /slow/)
    // a check may set its own threshold
    const tolerant = await runHealthChecks([{ ...slow, slowMs: 1000 }], { slowMs: 20 })
    assert.equal(tolerant.status, 'ok')
  })

  it('logs a check only when its state changes', async () => {
    let state: 'ok' | 'warning' | 'error' = 'error'
    const check: HealthCheck = {
      name: 'l-flappy',
      fn: async () => {
        if (state === 'error') throw new Error('down')
        if (state === 'warning') return { warning: 'degraded' }
      }
    }
    const codes = () => lines.filter(l => l.check === 'l-flappy').map(l => l.code)
    await runHealthChecks([check])
    await runHealthChecks([check])
    assert.deepEqual(codes(), ['health-check-error'])
    state = 'warning'
    await runHealthChecks([check])
    await runHealthChecks([check])
    assert.deepEqual(codes(), ['health-check-error', 'health-check-warning'])
    state = 'ok'
    await runHealthChecks([check])
    await runHealthChecks([check])
    assert.deepEqual(codes(), ['health-check-error', 'health-check-warning', 'health-check-recovered'])
  })
})

describe('createPingHandler', () => {
  it('answers ok on a warning', async () => {
    const { res } = await call(createPingHandler(() => [{ name: 'p-es', fn: async () => ({ warning: 'yellow' }) }]))
    assert.equal(res.statusCode, 200)
    assert.equal(res.body, 'ok')
  })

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

  it('shares one evaluation for 5 s: a burst of public pings costs one round of checks', async (t) => {
    t.mock.timers.enable({ apis: ['Date'] })
    let evaluations = 0
    const handler = createPingHandler(() => [{ name: 'b-ldap', fn: async () => { evaluations++ } }])
    await Promise.all([call(handler), call(handler), call(handler)])
    assert.equal(evaluations, 1, 'concurrent pings share one evaluation')
    t.mock.timers.tick(4000)
    await call(handler)
    assert.equal(evaluations, 1, 'a ping within 5 s reuses it')
    t.mock.timers.tick(2000)
    await call(handler)
    assert.equal(evaluations, 2, 'a ping after 5 s evaluates again')
  })
})

describe('createStatusHandler', () => {
  it('sends the status details', async () => {
    const { res } = await call(createStatusHandler(() => [failing('mongodb'), ok('elasticsearch')]))
    const body = res.body as Awaited<ReturnType<typeof runHealthChecks>>
    assert.equal(body.status, 'error')
    assert.equal(body.details.length, 2)
  })

  it('evaluates at every call: superadmins want the current state', async () => {
    let evaluations = 0
    const handler = createStatusHandler(() => [{ name: 'st-mongodb', fn: async () => { evaluations++ } }])
    await call(handler)
    await call(handler)
    assert.equal(evaluations, 2)
  })
})

describe('warningOnFailure', () => {
  it('turns the failure of a side dependency into a warning', async () => {
    assert.equal(await warningOnFailure('mails transport', async () => {})(), undefined)
    assert.deepEqual(
      await warningOnFailure('mails transport', async () => { throw new Error('ECONNREFUSED') })(),
      { warning: 'mails transport: ECONNREFUSED' }
    )
  })

  it('a side dependency that hangs past the timeout is a warning too', async () => {
    const status = await runHealthChecks([
      ok('t-mongodb'),
      { name: 't-smtp', fn: warningOnFailure('mails transport', () => new Promise(() => {})) }
    ], { timeoutMs: 50 })
    assert.equal(status.status, 'warning')
    assert.equal(status.details[1].status, 'warning')
    assert.equal(status.details[1].message, 'mails transport: timeout after 50ms')
  })
})
