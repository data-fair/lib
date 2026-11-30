// health checks shared by the services of the stack: a public ping (ok / 500 error, nothing else)
// and an admin status (the details of each check), both over the same list of checks

import type { RequestHandler } from 'express'
import log from '@data-fair/lib-node/log.js'
import { markScopeChecked } from './session.js'

export type HealthCheck = { name: string, fn: () => Promise<void> }
export type HealthCheckResult = { name: string, status: 'ok' | 'error', timeInMs: number, message?: string }
export type HealthStatus = { status: 'ok' | 'error', message: string, details: HealthCheckResult[] }

// below the 5s timeout of the docker compose healthchecks that call the ping
const defaultTimeoutMs = 3000

const runHealthCheck = async (check: HealthCheck, timeoutMs: number): Promise<HealthCheckResult> => {
  const start = performance.now()
  let timer: NodeJS.Timeout | undefined
  try {
    const timeout = new Promise<never>((resolve, reject) => {
      timer = setTimeout(() => reject(new Error(`timeout after ${timeoutMs}ms`)), timeoutMs)
    })
    await Promise.race([Promise.resolve().then(check.fn), timeout])
    return { name: check.name, status: 'ok', timeInMs: Math.round(performance.now() - start) }
  } catch (err) {
    return {
      name: check.name,
      status: 'error',
      timeInMs: Math.round(performance.now() - start),
      message: err instanceof Error ? err.message : String(err)
    }
  } finally {
    clearTimeout(timer)
  }
}

export const runHealthChecks = async (checks: HealthCheck[], opts: { timeoutMs?: number } = {}): Promise<HealthStatus> => {
  const timeoutMs = opts.timeoutMs ?? defaultTimeoutMs
  const details = await Promise.all(checks.map(check => runHealthCheck(check, timeoutMs)))
  const errors = details.filter(d => d.status === 'error')
  for (const error of errors) {
    log.warn(`health check ${error.name} failed: ${error.message}`, { code: 'health-check-error', check: error.name })
  }
  return {
    status: errors.length ? 'error' : 'ok',
    message: errors.length ? ('Problem with : ' + errors.map(e => e.name).join(', ')) : 'Service is ok',
    details
  }
}

// public, answers ok or 500 error and nothing else (the details stay in the admin status and the logs)
export const sendPing: (status: Promise<HealthStatus>) => RequestHandler = (status) => async (req, res) => {
  markScopeChecked(req)
  const { status: result } = await status
  res.set('Cache-Control', 'no-store')
  res.status(result === 'ok' ? 200 : 500).send(result)
}

export const createPingHandler = (getChecks: () => HealthCheck[]): RequestHandler => (req, res, next) =>
  sendPing(runHealthChecks(getChecks()))(req, res, next)

// mount it on a router that already restricts access (superadmin)
export const createStatusHandler = (getChecks: () => HealthCheck[]): RequestHandler => async (req, res) => {
  res.json(await runHealthChecks(getChecks()))
}
