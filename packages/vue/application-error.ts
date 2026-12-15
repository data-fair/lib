import { ofetch } from 'ofetch'

const reported = new Set<string>()

/**
 * Report to data-fair that a data-fair application cannot render (`POST {application.href}/error`).
 * data-fair routes it by context: in the config form (draft) the message shows above the form,
 * on the published application opened by an admin the application is set in error, a visitor
 * without `writeConfig` gets a 403, the capture service intercepts it.
 * Sent once per message and page load, never throws, never notifies.
 */
export function reportApplicationError (message: string): void {
  const href = (globalThis as { APPLICATION?: { href?: string } }).APPLICATION?.href
  if (!href || !message || reported.has(message)) return
  reported.add(message)
  ofetch(href + '/error', { method: 'POST', body: { message }, retry: 0 }).catch(() => {})
}
