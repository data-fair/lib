import { describe, it, beforeEach, after } from 'node:test'
import assert from 'node:assert'
import { effectScope, ref, nextTick } from 'vue'
import { breadcrumbs, setBreadcrumbs, usePageBreadcrumbs } from './breadcrumbs.js'

const posted: any[] = []
const parent = { postMessage: (msg: any) => posted.push(msg) }

describe('breadcrumbs', () => {
  beforeEach(() => {
    posted.length = 0
    setBreadcrumbs([])
  })
  after(() => {
    delete (globalThis as any).window
  })

  it('keeps the trail without posting when not in a frame', () => {
    setBreadcrumbs([{ text: 'Catalogs', to: '/catalogs' }])
    assert.deepEqual(breadcrumbs.value, [{ text: 'Catalogs', to: '/catalogs' }])
    assert.equal(posted.length, 0)
  })

  it('does not post to itself when the window is its own parent', () => {
    const self: any = { postMessage: (msg: any) => posted.push(msg) }
    self.parent = self
    ;(globalThis as any).window = self
    setBreadcrumbs([{ text: 'Catalogs' }])
    assert.equal(posted.length, 0)
  })

  it('posts the trail to the parent frame', () => {
    ;(globalThis as any).window = { parent }
    setBreadcrumbs([{ text: 'Catalogs' }])
    assert.deepEqual(posted, [{ breadcrumbs: [{ text: 'Catalogs' }] }])
  })

  it('follows a reactive trail and clears it when the page goes', async () => {
    ;(globalThis as any).window = { parent }
    const title = ref('A')
    const scope = effectScope()
    scope.run(() => usePageBreadcrumbs(() => [{ text: title.value }]))
    assert.deepEqual(breadcrumbs.value, [{ text: 'A' }])
    title.value = 'B'
    await nextTick()
    assert.deepEqual(breadcrumbs.value, [{ text: 'B' }])
    scope.stop()
    assert.deepEqual(breadcrumbs.value, [])
    assert.deepEqual(posted.at(-1), { breadcrumbs: [] })
  })

  it('does not clear the trail of the next page', () => {
    const previous = effectScope()
    previous.run(() => usePageBreadcrumbs([{ text: 'Previous' }]))
    const next = effectScope()
    next.run(() => usePageBreadcrumbs([{ text: 'Next' }]))
    previous.stop()
    assert.deepEqual(breadcrumbs.value, [{ text: 'Next' }])
    next.stop()
  })
})
