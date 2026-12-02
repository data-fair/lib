// Logged-in Playwright pages on a simple-directory instance, for the e2e suites of the stack's services.
// WARNING: use for testing only.
//
// Sessions come from simple-directory's API, not its login form: one login per user and account
// (POST /api/auth/password, then its callback), shared by every test of the worker.
//
// Sharing is safe because no page ever presents the exchange token (id_token_ex): lib-vue skips its
// session keepalive while localStorage['sd-keepalive'] is recent, and the `page` fixture sets it in the
// future. Without that, each page load would rotate the single-use token and the next test replaying the
// old one outside simple-directory's 60 s grace would be logged out. The id_token itself expires after
// 15 min, so a session older than `maxAge` (10 min) is logged in again.

import { request, type BrowserContext, type Page } from '@playwright/test'

export type AccountOptions = { org?: string, dep?: string, adminMode?: boolean }

export interface PlaywrightLoginOptions {
  /** the site, e.g. `http://${DEV_HOST}:${NGINX_PORT}` */
  baseUrl: string
  /** default `${baseUrl}/simple-directory` */
  directoryUrl?: string
  /** where the login's callback redirects to, default `${baseUrl}/` */
  redirect?: string
  /** a user id of the suite to its email, default `${user}@test.com` */
  email?: (user: string) => string
  /** default 'passwd' */
  password?: string
  /** the i18n_lang cookie of every page, default 'fr' */
  lang?: string
  /** default 10 min */
  maxAge?: number
}

type Cookies = Parameters<BrowserContext['addCookies']>[0]

/** the session cookies of a user and account, logged in once per worker and kept `maxAge` */
export const createSessions = (opts: PlaywrightLoginOptions) => {
  const directoryUrl = opts.directoryUrl ?? `${opts.baseUrl}/simple-directory`
  const maxAge = opts.maxAge ?? 10 * 60 * 1000
  const sessions = new Map<string, { at: number, cookies: Cookies }>()

  const login = async (user: string, account: AccountOptions): Promise<Cookies> => {
    const ctx = await request.newContext()
    try {
      const res = await ctx.post(`${directoryUrl}/api/auth/password`, {
        params: { redirect: opts.redirect ?? `${opts.baseUrl}/` },
        data: { email: opts.email ? opts.email(user) : `${user}@test.com`, password: opts.password ?? 'passwd', ...account }
      })
      if (!res.ok()) throw new Error(`login of ${user} failed: ${res.status()} ${await res.text()}`)
      // the callback sets the session cookies and redirects to the site
      const callback = await ctx.get(await res.text(), { maxRedirects: 0 })
      if (callback.status() !== 302) throw new Error(`login callback of ${user} failed: ${callback.status()} ${callback.headers().location ?? ''}`)
      const location = callback.headers().location
      const error = location && new URL(location, opts.baseUrl).searchParams.get('error')
      if (error) throw new Error(`login callback of ${user} failed: ${error}`)
      return (await ctx.storageState()).cookies
    } finally {
      await ctx.dispose()
    }
  }

  return {
    cookies: async (user: string, account: AccountOptions = {}) => {
      const key = [user, account.org ?? '', account.dep ?? '', account.adminMode ?? ''].join('|')
      let session = sessions.get(key)
      if (!session || Date.now() - session.at >= maxAge) {
        session = { at: Date.now(), cookies: await login(user, account) }
        sessions.set(key, session)
      }
      return session.cookies
    }
  }
}

export type GoToWithAuth = (url: string, user: string, account?: AccountOptions) => Promise<void>

/**
 * Fixtures for `test.extend<{ goToWithAuth: GoToWithAuth }>(loginFixtures({ baseUrl }))`:
 * - `page`: the language and cache bypass cookies, and no session keepalive (see above);
 * - `goToWithAuth(url, user, account?)`: lands on url logged in as user, with the organization or
 *   department of account as active account, or in admin mode (super admins).
 */
export const loginFixtures = (opts: PlaywrightLoginOptions) => {
  const sessions = createSessions(opts)
  return {
    page: async ({ page }: { page: Page }, use: (page: Page) => Promise<void>) => {
      await page.context().addCookies([
        { name: 'i18n_lang', value: opts.lang ?? 'fr', url: opts.baseUrl },
        { name: 'cache_bypass', value: '1', url: opts.baseUrl }
      ])
      // relies on lib-vue's internal key, see above
      await page.context().addInitScript(() => {
        window.localStorage.setItem('sd-keepalive', String(Date.now() + 365 * 86400_000))
      })
      await use(page)
    },
    goToWithAuth: async ({ page, context }: { page: Page, context: BrowserContext }, use: (goToWithAuth: GoToWithAuth) => Promise<void>) => {
      await use(async (url, user, account = {}) => {
        // replace the session of a previous call (another user or account) as a whole
        await context.clearCookies({ name: /^id_token/ })
        await context.addCookies(await sessions.cookies(user, account))
        await page.goto(url)
      })
    }
  }
}
