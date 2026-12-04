import { describe, it } from 'node:test'
import { strict as assert } from 'assert'
import { registerHooks } from 'node:module'
import { ref } from 'vue'
import type { Component } from 'vue'
import type { Session } from '@data-fair/lib-vue/session.js'

// vuetify components import their stylesheets, node cannot load them
registerHooks({
  load (url, context, nextLoad) {
    if (/\.(css|scss|sass)$/.test(url)) return { format: 'module', source: '', shortCircuit: true }
    return nextLoad(url, context)
  }
})

const { createSSRApp, h } = await import('vue')
const { renderToString } = await import('vue/server-renderer')
const { createVuetify } = await import('vuetify')
const components = await import('vuetify/components')
const { vuetifySessionOptions } = await import('./index.js')

const session = { site: ref({}), fullSite: ref(null), theme: ref(null), lang: ref('en') } as unknown as Session

const render = async (component: Component, props: Record<string, unknown> = {}) => {
  const app = createSSRApp({ render: () => h(component, props) })
  app.use(createVuetify({ ...vuetifySessionOptions(session), ssr: true, components }))
  return renderToString(app)
}

describe('vuetifySessionOptions', () => {
  it('reserves no messages area under the fields', async () => {
    const fields = { ...components } as Record<string, Component>
    for (const name of ['VTextField', 'VTextarea', 'VSelect', 'VAutocomplete', 'VCombobox', 'VCheckbox', 'VSwitch', 'VRadioGroup', 'VSlider', 'VFileInput', 'VNumberInput']) {
      assert.ok(!(await render(fields[name], { label: 'Label' })).includes('v-input__details'), name)
    }
  })

  it('shows the messages area when there is a message, or when a field asks for it', async () => {
    assert.ok((await render(components.VTextField, { label: 'Label', hint: 'Hint', persistentHint: true })).includes('v-input__details'))
    assert.ok((await render(components.VTextField, { label: 'Label', hideDetails: false })).includes('v-input__details'))
  })
})
