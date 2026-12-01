import type { Linter } from 'eslint'
import neostandard, { plugins } from 'neostandard'
import pluginVue from 'eslint-plugin-vue'
import pluginVuetify from 'eslint-plugin-vuetify'
import dfLibRecommended from '@data-fair/lib-utils/eslint/recommended.js'

/**
 * Rules of the data-fair UI conventions that eslint can check: block order,
 * attribute order and type-only imports written as `import type`.
 */
export const uiConventions: Linter.Config = {
  files: ['**/*.ts', '**/*.mts', '**/*.cts', '**/*.tsx', '**/*.vue'],
  // neostandard registers the typescript-eslint plugin for .ts and .tsx files only
  plugins: { '@typescript-eslint': plugins['typescript-eslint'].plugin },
  rules: {
    'vue/block-order': ['error', { order: ['template', 'i18n', 'script', 'style'] }],
    'vue/attributes-order': ['error', {
      order: [
        'DEFINITION', 'LIST_RENDERING', 'CONDITIONALS', 'RENDER_MODIFIERS', 'GLOBAL', ['UNIQUE', 'SLOT'],
        'TWO_WAY_BINDING', 'OTHER_DIRECTIVES', 'ATTR_DYNAMIC', 'ATTR_STATIC', 'ATTR_SHORTHAND_BOOL', 'EVENTS', 'CONTENT'
      ]
    }],
    '@typescript-eslint/consistent-type-imports': 'error'
  }
}

/**
 * Flat eslint config of a Vue 3 + Vuetify 4 UI of the data-fair stack.
 *
 * Requires `eslint`, `neostandard`, `eslint-plugin-vue`, `eslint-plugin-vuetify` and
 * `@data-fair/lib-utils` in the consumer's devDependencies.
 *
 * @example
 * ```js
 * // ui/eslint.config.mjs
 * import dfVuetify from '@data-fair/lib-vuetify/eslint.js'
 *
 * export default [...dfVuetify, { ignores: ['src/components/vjsf/*'] }]
 * ```
 */
const config: Linter.Config[] = [
  ...dfLibRecommended,
  ...pluginVue.configs['flat/recommended'] as Linter.Config[],
  ...pluginVuetify.configs['flat/recommended-v4'] as Linter.Config[],
  {
    files: ['**/*.vue'],
    languageOptions: {
      parserOptions: {
        parser: plugins['typescript-eslint'].parser
      }
    }
  },
  ...neostandard({ ts: true }),
  {
    rules: {
      // file-based routing names pages with one word (index.vue)
      'vue/multi-word-component-names': 'off',
      'vue/require-default-prop': 'off',
      // vue-tsc checks undefined names and knows the auto-imports
      'no-undef': 'off'
    }
  },
  uiConventions,
  { ignores: ['dist/*', 'dts/*'] }
]

export default config
