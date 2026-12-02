import { describe, it, before, after } from 'node:test'
import { strict as assert } from 'assert'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { createSessions, loginFixtures } from './playwright-login.js'

// a fake simple-directory: the password route answers a callback URL, the callback sets the session cookie
let server: Server
let baseUrl: string
const logins: any[] = []
before(async () => {
  server = createServer((req, res) => {
    const url = new URL(req.url!, baseUrl)
    if (req.method === 'POST' && url.pathname === '/simple-directory/api/auth/password') {
      let body = ''
      req.on('data', c => { body += c })
      req.on('end', () => {
        const data = JSON.parse(body)
        logins.push({ ...data, redirect: url.searchParams.get('redirect') })
        if (data.password !== 'passwd') { res.writeHead(401); res.end('bad credentials'); return }
        res.end(`${baseUrl}/simple-directory/api/auth/token_callback?user=${encodeURIComponent(data.email)}&org=${data.org ?? ''}`)
      })
      return
    }
    if (url.pathname === '/simple-directory/api/auth/token_callback') {
      res.writeHead(302, { location: `${baseUrl}/`, 'set-cookie': `id_token=${url.searchParams.get('user')}|${url.searchParams.get('org')}; Path=/` })
      res.end()
      return
    }
    res.writeHead(404); res.end()
  })
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})
after(() => { server.close() })

describe('createSessions', () => {
  it('logs in through the password route and its callback, then reuses the session', async () => {
    logins.length = 0
    const sessions = createSessions({ baseUrl })
    const cookies = await sessions.cookies('user1', { org: 'org1' })
    assert.deepEqual(cookies.map(c => [c.name, c.value]), [['id_token', 'user1@test.com|org1']])
    assert.deepEqual(logins, [{ email: 'user1@test.com', password: 'passwd', org: 'org1', redirect: `${baseUrl}/` }])
    await sessions.cookies('user1', { org: 'org1' })
    assert.equal(logins.length, 1, 'cached')
    await sessions.cookies('user1', {})
    assert.equal(logins.length, 2, 'another account is another session')
  })

  it('logs in again once the session is older than maxAge', async () => {
    logins.length = 0
    const sessions = createSessions({ baseUrl, maxAge: 0 })
    await sessions.cookies('user1')
    await sessions.cookies('user1')
    assert.equal(logins.length, 2)
  })

  it('takes the email and password of the suite', async () => {
    logins.length = 0
    const sessions = createSessions({ baseUrl, email: user => `${user}@example.org`, password: 'passwd' })
    await sessions.cookies('dev')
    assert.equal(logins[0].email, 'dev@example.org')
  })

  it('names the user and the status when the login fails', async () => {
    const sessions = createSessions({ baseUrl, password: 'wrong' })
    await assert.rejects(sessions.cookies('user1'), /login of user1 failed: 401 bad credentials/)
  })
})

describe('loginFixtures', () => {
  // a context and a page that record what the fixtures do with them
  const fakes = () => {
    const calls: any[] = []
    const context = {
      addCookies: async (cookies: any[]) => { calls.push(['addCookies', cookies.map(c => c.name)]) },
      clearCookies: async (filter: any) => { calls.push(['clearCookies', String(filter.name)]) },
      addInitScript: async () => { calls.push(['addInitScript']) }
    }
    const page = { context: () => context, goto: async (url: string) => { calls.push(['goto', url]) } }
    return { calls, context, page }
  }

  it('page: the language and cache bypass cookies, and no session keepalive', async () => {
    const { calls, page } = fakes()
    await loginFixtures({ baseUrl }).page({ page } as any, async () => {})
    assert.deepEqual(calls, [['addCookies', ['i18n_lang', 'cache_bypass']], ['addInitScript']])
  })

  it('goToWithAuth: replaces the session cookies, then goes to the page', async () => {
    const { calls, page, context } = fakes()
    await loginFixtures({ baseUrl }).goToWithAuth({ page, context } as any, async (goToWithAuth: any) => {
      await goToWithAuth('/data-fair/', 'user1', { org: 'org1' })
    })
    assert.deepEqual(calls, [['clearCookies', '/^id_token/'], ['addCookies', ['id_token']], ['goto', '/data-fair/']])
  })
})
