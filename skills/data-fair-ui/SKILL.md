---
name: data-fair-ui
description: >
  Use when writing, reviewing or restyling a Vue 3 + Vuetify 4 interface of
  the data-fair stack, a service UI (back-office, manager, embed pages) or a
  data-fair application: confirmations and edit forms (v-menu or v-dialog),
  loading, empty and error states, notifications, wording, variants and
  colours (tonal, info, warning), density, spacing, typography, chips and
  cards, SFC block, attribute and import order, components, stores,
  useFetch / useAsyncAction, account roles, lib-vuetify components.
  Triggers: "revue UI", "harmoniser l'interface", "v-menu ou v-dialog",
  "modale", "confirmation de suppression", "formulaire", "bouton",
  "page de liste", "état vide", "page d'erreur", "chargement", "squelette",
  "tonal", "espacements", "densité", "typographie Vuetify 4", "mode sombre",
  "responsive", "ordre des attributs", "ordre des blocs", "bloc i18n",
  "hide-details", "UI review", "empty state", "loading state", "restyle".
---

# data-fair UI conventions

Applies to every Vue 3 + Vuetify 4 UI of the stack: service UIs and data-fair applications. The first part is common to both; the last section is for service UIs only.

Not here: application-only matters (embedding contract, theme overrides `_t_*`, capture, RGAA of charts) live in `data-fair-app`; schemas rendered as forms in `vjsf`.

Rules apply to new and touched code. When the repo disagrees with a rule, follow the rule in the lines you touch and mention the rest; no sweep unless asked.

## What the user sees

- Reads go through `useFetch`, actions through `useAsyncAction` with `loading` on the button that triggered them. Never an empty-state message while the first fetch runs.
- `$fetch` (`~/context`) inside actions and one-off calls only; axios only for uploads with a progress, until lib-vue has an upload composable.
- Loading: skeleton lines for a first load whose height matters (lists, embeds sized by their content); a progress bar over content already shown (refetch).
- Empty and error: an empty list renders lib-vuetify `df-layout-empty-state` (with the create action when the user can create); a page whose main fetch fails renders `df-layout-fetch-error`; a list whose fetch fails renders the error, never the empty state. A page that renders the error passes `notifError: false` to `useFetch`.
- No `v-dialog` in a UI shown in an iframe (every application, every service UI page), whatever the iframe's height mode. A confirmation or a short edit form is a `v-menu` anchored on its button (`snippets/confirm-menu.vue`), its action button named and showing the loading; larger content is a page or a sub-page of the routing tree. Only data-fair's pages outside an iframe may use a dialog, for large or multi-step content. One documented exception: data-fair's data table view keeps its own UI, dialogs included. Menu cards and dialogs share one anatomy (title, text, Cancel then the named action; widths 500 / 800 / fullscreen; a named close icon only on large dialogs and viewers): `references/ux-patterns.md`.
- A form defined by a JSON schema is rendered with `vjsf`; a few fields with their own interactions are written by hand.
- Destructive actions are `warning`, never `error`. An irreversible one says what goes and how many.
- Every visible text starts with a capital, sentence case; no hardcoded text outside `<i18n>`; actions name what they do and on what. Renaming an existing label needs the maintainer's approval.

Details, snippets and accessibility: [references/ux-patterns.md](references/ux-patterns.md).

## How it looks

- No `variant="tonal"` in our code: alerts `outlined`, buttons `flat` or `text`, icons plain. A selected toggle is `primary` and `flat`.
- Colours from the theme only. `info` is orange: a neutral message is `color="primary"` outlined, never `type="info"`. Anything AI is `secondary`.
- Cards keep the `vuetifySessionOptions` defaults (`flat`, `border="sm"`, default radius: no `rounded="lg"`). Elevation 0 to 5 only.
- Chips `size="small"`, without `density`. `text-medium-emphasis` for secondary text on `background` or `surface` only, never on a coloured background.
- Density: forms keep the default density; buttons and other components take the density their context calls for. Keep similar components of a screen consistent. Never change it in passing.
- Spacing by role: step 1 inside an element (icon and its text), 2 between related elements, 4 between blocks, `mt-10 mb-4` on a section heading. No 3, 5 or other odd step (`references/visual.md`). Heights follow the content.
- Typography with the MD3 classes (`text-title-medium`, `text-body-small`) and `font-weight-*`, never a `font-size`; `text-h6`, `text-caption`, `text-body-2` render nothing in Vuetify 4.
- Vuetify components, props and classes before any custom CSS; icons from `@mdi/js`, never `mdi-*` strings.
- `hide-details`: lib-vuetify's `vuetifySessionOptions` sets `hideDetails: 'auto'` as a global default (from the release that ships it): do not repeat it on fields; the space between fields comes from the layout. A UI without `vuetifySessionOptions` (openapi-viewer) sets `defaults.global.hideDetails: 'auto'` itself.
- Check a visual change at desktop, 1050 and 375 px wide, light and dark.

Details and Vuetify 4 traps: [references/visual.md](references/visual.md).

## How the code is written

- SFC blocks in this order: `<template>`, `<i18n lang="yaml">` (`en` then `fr`, same keys), `<script setup lang="ts">`, `<style scoped>`.
- Imports: `import type` lines first; the real extension on every relative and alias import (`./foo.ts`, `./bar.vue`, `@data-fair/lib-vue/session.js`); API code through `#api/types`, `#api/doc`, `#api/*`.
- A service UI gives `componentsResolver` of `@data-fair/lib-vuetify/vite.js` to unplugin-vue-components (`Components({ dts, resolvers: [componentsResolver] })`) and uses the lib-vuetify components (`df-toc`, `df-navigation-right`…) without importing them; an application without that plugin imports them.
- Attributes in the `vue/attributes-order` order (`v-for`, `v-if`, `ref`/`key`/`v-slot`, `v-model`, other directives), then bound props, static props, bare booleans, then `@events`.
- Pages hold layout and data; logic goes into composables; a child component when a block has its own data or state, or is reused. Component files in kebab-case, `<domain>-<thing>.vue`.
- Stores: no pinia; a module singleton or a provide/inject store with a `Symbol` key, loading its data with `useFetch` at creation.
- Account roles through `getAccountRole` (lib-vue `session.js`), never recomputed by hand.
- Look for a Vuetify component or default, then a lib-vue / lib-vuetify export, then a sibling repo, before writing plumbing.

Details and the eslint block that enforces part of this: [references/code.md](references/code.md). Interface i18n (`<i18n>` blocks, `n()` and named number formats, the local scope trap): [references/i18n.md](references/i18n.md).

## Service UIs only

- A service UI runs embedded in the data-fair back-office (`<d-frame>`): it scrolls its own document, its notifications are shown by the host.
- The back-office look (cards, lists, list pages, resource pages) is shared between services: copy the pattern of a sibling service instead of inventing one.

Details: [references/service-uis.md](references/service-uis.md).

## Before handing back

- [ ] `npm run lint` clean
- [ ] loading, empty and error states of every new fetch seen in the browser
- [ ] desktop, 1050, 375; light and dark (and high contrast for an application)
- [ ] no hardcoded text, every label capitalised, `en` and `fr` keys identical
