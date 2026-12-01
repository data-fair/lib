# How the UI code is written

## Single-file components

- Composition API, `<script setup lang="ts">`; new files are `.ts` or `.vue` with `lang="ts"`.
- Blocks in this order: `<template>`, `<i18n lang="yaml">`, `<script setup lang="ts">`, `<style scoped>`. Enforced by `vue/block-order` (block below).
- In the `<i18n>` block, `en` first, then `fr`, with the same keys (plurals included). One block per component, no global messages; a composable outside a component keeps its own small `{ en, fr }` dict.
- Short structuring comments in templates are welcome (`<!-- Navigation drawer -->`, one per block of a card). Elsewhere, few comments, one line, only what the code cannot say; no JSDoc restating props, no commented-out code.

## Imports

- `import type` lines first, then the other imports, each group in its existing order (no alphabetical sort). A type-only import is always `import type`, one statement per kind (no inline `{ a, type B }`); linted and autofixed by `@typescript-eslint/consistent-type-imports`.
- The real extension on every relative and alias import of a project file: `./foo.ts`, `./bar.vue`, `~/composables/use-items.ts`; `.js` only for a real `.js` file (a generated `schema.js`, `.type/*.js`), never for a `.ts` source. No directory imports: name the `index.ts`. Same rule as the APIs, where Node imposes it. A `.ts` specifier needs `allowImportingTsExtensions` (with `noEmit`) in `ui/tsconfig.json`, already set in the service UIs (`moduleResolution: "bundler"`).
- Packages as they publish themselves: the `@data-fair/lib-*` and `@data-fair/frame` packages have no `exports` map, so their subpaths carry the file extension (`@data-fair/lib-vue/session.js`, `@data-fair/lib-vuetify/layout-empty-state.vue`); a package with an `exports` map stays as exported (`vuetify/components`).
- API code from the UI through three aliases: `#api/types` (the type barrel), `#api/doc` and `#api/*` for anything else, with its file name and extension (`#api/types/catalog/index.ts`, `#api/src/ui-config.ts`). Declare them in `ui/tsconfig.json` `paths` (TypeScript ignores `package.json` "imports" whose targets start with `../`), and for Vite either a matching `resolve.alias` or `resolve.tsconfigPaths: true`. No relative import climbing into `api/`.

## Attribute order

The order of eslint-plugin-vue `vue/attributes-order`, with the remaining attributes split into three groups:

1. `is`, then `v-for`, then `v-if` / `v-else-if` / `v-else` / `v-show`, then `v-once` / `v-pre`, then `id`
2. `ref`, `key`, `v-slot`
3. `v-model`
4. other directives (`v-bind="obj"`, custom directives)
5. bound props (`:color="c"`)
6. static props (`variant="flat"`)
7. bare booleans (`hide-details`, `link`)
8. `@events`
9. `v-text` / `v-html`

```vue
<v-btn
  v-if="canEdit"
  :disabled="!valid"
  :loading="save.loading.value"
  color="primary"
  variant="flat"
  block
  @click="save.execute()"
>
```

The order is fixable with `eslint --fix`.

## Components and files

- Pages hold the layout and the data of a route. Logic (derivations, transformations, calls) goes into composables; components orchestrate (props, emits, composable calls, template).
- Create a child component when a block has its own data, its own state or is reused, not to shorten a file. A long page with several sections each with its own fetch is the sign to split. Hot paths (table cells rendered thousands of times) stay inline.
- Prefer direct code: inline a helper or a `computed()` used once.
- Layout: `src/pages`, `src/components/<domain>/`, `src/composables`, `src/utils`. Component files in kebab-case, named `<domain>-<thing>.vue` (`catalog-actions.vue`, `processing-card.vue`).

## Stores

No pinia. Two patterns, both loading their data with `useFetch` at creation (never an `init()` the components must call):

- Module singleton (`use-store.ts`) for what the whole UI shares (current account context, global lists).
- Provide/inject with a `Symbol` key for the state of one resource shown by a page and its children (`dataset-store.ts`, `catalog-store.ts`): the page creates and provides it, children inject it.

Shape of the provide/inject store (catalogs' `ui/src/composables/catalog-store.ts`, shortened):

```ts
export type CatalogStore = ReturnType<typeof createCatalogStore>
export const catalogStoreKey = Symbol('catalog-store')

export const createCatalogStore = (catalogId: string) => {
  const catalogFetch = useFetch<Catalog>(`${$apiPath}/catalogs/${catalogId}`)
  return { catalog: catalogFetch.data, catalogFetch, refresh: catalogFetch.refresh }
}

export const provideCatalogStore = (catalogId: string) => {
  const store = createCatalogStore(catalogId)
  provide(catalogStoreKey, store)
  return store
}

export const useCatalogStore = () => {
  const store = inject(catalogStoreKey) as CatalogStore | undefined
  if (!store) throw new Error('catalog store was not initialized')
  return store
}
```

## Data access

- `useFetch` for reads, `useAsyncAction` for actions. Nothing else: no native `fetch`, no `$fetch` with hand-managed `loading` / `error` refs for a read the page displays.
- Inside an action, the service's `$fetch` (`~/context`, `ofetch` with the API base); `$fetch` alone also for one-off imperative calls (a blob, a download).
- Editing one resource: a `useFetch`, a local copy and a save in `useAsyncAction`. `useEditFetch` is not a shared tool: data-fair keeps its own.
- Uploads with a progress or a cancel: axios is tolerated (ofetch has no upload progress), inside `useAsyncAction`, until lib-vue has an upload composable.
- Paged multi-request reads that `useFetch` cannot express: `ofetch` in a `computedAsync` or `watch` with a shared `AbortController`.
- Real-time updates: `useWS` of `@data-fair/lib-vue/ws.js`.

## Session and roles

- `useSession()` / `useSessionAuthenticated()` of `@data-fair/lib-vue/session.js`.
- The role of the active account on an owner: `getAccountRole(session.state, owner)`. Never compare `account.type`, `account.id`, `department` and `accountRole` by hand: department and admin mode rules are easy to get wrong.
- A client-side role check only hides what the API would refuse anyway.

## Before writing code

- Look for the Vuetify component, prop or default first (`v-defaults-provider`, `v-btn-toggle`, `v-infinite-scroll`, `v-intersect`, `v-date-input`), then a lib-vue / lib-vuetify export (`@data-fair/lib-vuetify` components: `df-layout-empty-state`, `df-layout-fetch-error`, `df-navigation-right`, `df-section-tabs`, `df-search-field`, `df-owner-pick`, `df-toc`, `df-ui-notif`…), then the same pattern in a sibling repo, before writing observers, `onMounted` plumbing or a new utility.
- Code copied on purpose from another repo carries a one-line comment with the GitHub link of the source file, so it can be rechecked when upstream changes.
- A component needed by several repos moves to lib-vuetify once it is stable. Confirmation menus stay per repo.

## Lint

What can be checked is checked by eslint. Add this block to `ui/eslint.config.mjs` (or the application's `eslint.config.mjs`), after the `eslint-plugin-vue` `flat/recommended`, `eslint-plugin-vuetify` `flat/recommended-v4` and `neostandard({ ts: true })` presets:

```js
import neostandard, { plugins } from 'neostandard'

// ...
{
  files: ['**/*.ts', '**/*.vue'],
  // neostandard registers the typescript-eslint plugin for .ts files only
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
```

- lib-vuetify's eslint preset (`@data-fair/lib-vuetify/eslint.js`, its `uiConventions` export) carries the same rules: use it instead of this block once the repo's lib-vuetify version has it.
- `flat/recommended-v4` (not `flat/recommended`) is what reports the Vuetify 3 typography classes.
- Introduce the block in a repo in its own commit: all three rules are fixed by `eslint --fix`.
- Not linted, written rules only: no `tonal`, no `rounded="lg"`, no `type="info"`, no `color="text-error"`, even spacing steps, `en` before `fr` in `<i18n>`, `import type` lines first, file extensions and API aliases, v-menu instead of v-dialog, loading / empty / error states, wording, decomposition.
