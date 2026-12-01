// health checks shared by the services of the stack: a public ping (ok / 500 error, nothing else)
// and an admin status (the details of each check), both over the same list of checks

import type { RequestHandler } from 'express'
import log from '@data-fair/lib-node/log.js'
import { markScopeChecked } from './session.js'

// a check throws when its dependency fails (error), returns a warning when the dependency works but
// is degraded (counted as ok by the ping, shown by the admin status), or returns nothing (ok)
export type HealthCheckOutcome = void | { warning: string }
export type HealthCheck = {
  name: string
  fn: () => Promise<HealthCheckOutcome>
  // above this duration a successful check is a warning (default: the runner's slowMs)
  slowMs?: number
}
export type HealthCheckStatus = 'ok' | 'warning' | 'error'
export type HealthCheckResult = { name: string, status: HealthCheckStatus, timeInMs: number, message?: string }
export type HealthStatus = { status: HealthCheckStatus, message: string, details: HealthCheckResult[] }

// marks the check function of a side dependency (warningOnFailure) with its label
const sideDependency = Symbol('side-dependency')

// below the 5s timeout of the docker compose healthchecks that call the ping
const defaultTimeoutMs = 3000
const defaultSlowMs = 1000

const runHealthCheck = async (check: HealthCheck, timeoutMs: number, slowMs: number): Promise<HealthCheckResult> => {
  const start = performance.now()
  let timer: NodeJS.Timeout | undefined
  try {
    const timeout = new Promise<never>((resolve, reject) => {
      timer = setTimeout(() => reject(new Error(`timeout after ${timeoutMs}ms`)), timeoutMs)
    })
    const outcome = await Promise.race([Promise.resolve().then(check.fn), timeout])
    const timeInMs = Math.round(performance.now() - start)
    if (outcome?.warning) return { name: check.name, status: 'warning', timeInMs, message: outcome.warning }
    const checkSlowMs = check.slowMs ?? slowMs
    if (timeInMs > checkSlowMs) return { name: check.name, status: 'warning', timeInMs, message: `slow: ${timeInMs}ms (over ${checkSlowMs}ms)` }
    return { name: check.name, status: 'ok', timeInMs }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    const timeInMs = Math.round(performance.now() - start)
    // a side dependency (warningOnFailure): its timeout is a warning too, like its failures
    const sideLabel = (check.fn as { [sideDependency]?: string })[sideDependency]
    if (sideLabel !== undefined) return { name: check.name, status: 'warning', timeInMs, message: `${sideLabel}: ${message}` }
    return { name: check.name, status: 'error', timeInMs, message }
  } finally {
    clearTimeout(timer)
  }
}

// the last state of each check in this process: a check is logged when its state changes, not at
// every ping of a monitor
const lastStates = new Map<string, HealthCheckStatus>()
const logChange = (result: HealthCheckResult) => {
  const previous = lastStates.get(result.name) ?? 'ok'
  lastStates.set(result.name, result.status)
  if (previous === result.status) return
  if (result.status === 'error') {
    log.warn(`health check ${result.name} failed: ${result.message}`, { code: 'health-check-error', check: result.name })
  } else if (result.status === 'warning') {
    log.warn(`health check ${result.name} degraded: ${result.message}`, { code: 'health-check-warning', check: result.name })
  } else {
    log.info(`health check ${result.name} recovered`, { code: 'health-check-recovered', check: result.name })
  }
}

export const runHealthChecks = async (checks: HealthCheck[], opts: { timeoutMs?: number, slowMs?: number } = {}): Promise<HealthStatus> => {
  const timeoutMs = opts.timeoutMs ?? defaultTimeoutMs
  const slowMs = opts.slowMs ?? defaultSlowMs
  const details = await Promise.all(checks.map(check => runHealthCheck(check, timeoutMs, slowMs)))
  for (const result of details) logChange(result)
  const names = (status: HealthCheckStatus) => details.filter(d => d.status === status).map(d => d.name).join(', ')
  const errors = names('error')
  const warnings = names('warning')
  if (errors) {
    return { status: 'error', message: 'Problem with : ' + errors + (warnings ? '; warning on : ' + warnings : ''), details }
  }
  if (warnings) return { status: 'warning', message: 'Warning on : ' + warnings, details }
  return { status: 'ok', message: 'Service is ok', details }
}

// public, answers ok (warnings included) or 500 error and nothing else (the details stay in the
// admin status and the logs)
export const sendPing: (status: Promise<HealthStatus>) => RequestHandler = (status) => async (req, res) => {
  markScopeChecked(req)
  const { status: result } = await status
  res.set('Cache-Control', 'no-store')
  if (result === 'error') res.status(500).send('error')
  else res.status(200).send('ok')
}

// the ping is public: one evaluation is shared for 5s, so a burst of calls costs one round of checks
// (connections to a database, an LDAP directory, an SMTP server…) whatever the checks; monitors call
// every minute or more, 5s of staleness changes nothing for them
const pingMemoMs = 5000

export const createPingHandler = (getChecks: () => HealthCheck[]): RequestHandler => {
  let memo: { at: number, status: Promise<HealthStatus> } | undefined
  return (req, res, next) => {
    if (!memo || Date.now() - memo.at >= pingMemoMs) memo = { at: Date.now(), status: runHealthChecks(getChecks()) }
    return sendPing(memo.status)(req, res, next)
  }
}

// a side dependency (mails…): the service still works without it, its failure is a warning, and so is
// its timeout (the runner reads the mark)
export const warningOnFailure = (label: string, fn: () => Promise<void>): (() => Promise<HealthCheckOutcome>) => {
  const check = async (): Promise<HealthCheckOutcome> => {
    try {
      await fn()
    } catch (err) {
      return { warning: `${label}: ${err instanceof Error ? err.message : String(err)}` }
    }
  }
  return Object.assign(check, { [sideDependency]: label })
}

// mount it on a router that already restricts access (superadmin); evaluated at every call
// (superadmins want the current state)
export const createStatusHandler = (getChecks: () => HealthCheck[]): RequestHandler => async (req, res) => {
  res.json(await runHealthChecks(getChecks()))
}
