import { describe, it } from 'node:test'
import { strict as assert } from 'assert'
import { ESLint } from 'eslint'
import config from './eslint.js'

const lint = async (code: string) => {
  const eslint = new ESLint({ overrideConfigFile: true, overrideConfig: config, cwd: import.meta.dirname })
  const [result] = await eslint.lintText(code, { filePath: 'src/pages/index.vue' })
  return result.messages.map(m => m.ruleId)
}

describe('vuetify eslint preset', () => {
  it('accepts a component that follows the conventions', async () => {
    const code = `<template>
  <v-btn
    v-if="show"
    :disabled="!show"
    color="primary"
    block
    @click="show = false"
  >
    {{ t('save') }}
  </v-btn>
</template>

<i18n lang="yaml">
en:
  save: Save
fr:
  save: Enregistrer
</i18n>

<script setup lang="ts">
const show = ref<boolean>(true)
const { t } = useI18n()
</script>
`
    assert.deepEqual(await lint(code), [])
  })

  it('reports the block order, the attribute order, a type imported as a value and the Vuetify 3 typography', async () => {
    const code = `<script setup lang="ts">
import { Ref } from 'vue'
const show: Ref<boolean> = ref(true)
</script>

<template>
  <v-btn
    color="primary"
    :disabled="!show"
    class="text-h6"
  />
</template>
`
    const rules = await lint(code)
    for (const rule of ['vue/block-order', 'vue/attributes-order', '@typescript-eslint/consistent-type-imports', 'vuetify/no-deprecated-typography']) {
      assert.ok(rules.includes(rule), `${rule} in ${rules.join(', ')}`)
    }
  })
})
