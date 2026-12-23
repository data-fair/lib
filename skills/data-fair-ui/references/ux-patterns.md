# What the user sees

## Data access and async state

- Reads: `useFetch` (`@data-fair/lib-vue/fetch.js`). Actions (POST, PATCH, DELETE): `useAsyncAction` (`@data-fair/lib-vue/async-action.js`), whose `loading` goes on the triggering button and whose errors become notifications. Editing one resource is a `useFetch`, a local copy and a save in `useAsyncAction` (data-fair keeps its own edit composable for its pages). Never native `fetch`.
- The call itself is the service's `$fetch` (an `ofetch` instance with the API base, exported by `~/context`), or `ofetch`. `$fetch` is right inside a `useAsyncAction` and for one-off imperative calls (a blob, a download, a read an action needs); a read the page displays goes through `useFetch`, never `$fetch` in `onMounted` with hand-managed `loading` / `error` refs.
- Uploads that show a progress or can be cancelled may use axios (ofetch has no upload progress), still inside `useAsyncAction`, until lib-vue has an upload composable.
- `useFetch(url, { notifError: false })` when the page renders the error itself (`df-layout-fetch-error`, an alert): otherwise the user gets a notification on top of the error state.
- Debounce what follows typing (`useDebounce` of `@vueuse/core`) before it reaches a fetch URL.
- Error messages through `getErrorMsg` / `getErrorCode` (`@data-fair/lib-vue/ui-notif.js`).

## Loading

| Situation | Render |
|---|---|
| First load of a list or of content whose height matters (an embed sized by its content, a card grid) | `v-skeleton-loader` in the shape of what comes |
| Refetch over content already shown, an action on a card | a progress bar (`v-progress-linear`, or `:loading` on the `v-card`) |
| An action | `:loading` on the button that triggered it |

The empty message waits for the end of the first fetch: test `loading` before testing the length of the result, or the user sees "No X yet" flash before the list. The error comes first in the chain: a failed list fetch has no data, and would otherwise render the empty state ("No X yet" for a server error).

```vue
<df-layout-fetch-error
  v-if="listFetch.error.value"
  :error="listFetch.error.value"
  :retry="listFetch.refresh"
/>
<v-row v-else-if="listFetch.loading.value && !listFetch.data.value">
  <!-- skeletons -->
</v-row>
<df-layout-empty-state
  v-else-if="!listFetch.data.value?.results.length"
  :btn-text="t('create')"
  :can-create="canCreate"
  :no-data-text="t('noItems')"
  btn-to="/items/new"
/>
<df-layout-empty-state
  v-else-if="!displayed.length"
  :no-result-text="t('noMatch')"
  has-search
/>
<template v-else>
  <!-- the list -->
</template>
```

## Empty and error states

- An empty list renders `df-layout-empty-state` (lib-vuetify): an icon, a sentence, and the create button when the user can create (`can-create`, `btn-to`, `btn-text`). With an active search, `has-search` and a sentence that names the filter as the cause.
- A page whose main resource fetch fails, or that the user may not see, renders `df-layout-fetch-error` (lib-vuetify) with the error: it picks the 404, 403 or 500 illustration, the message and a back button.
- A list whose fetch fails renders the error, never the empty state (see the chain above). A list page passes `:retry="listFetch.refresh"`, which puts a "Réessayer" button in place of the back button: that one goes to `/`, a blank page in a service UI without a home route. A secondary fetch (a block of a page) shows an outlined `color="error"` alert with `getErrorMsg` in its place.
- When the page renders the error, its `useFetch` takes `notifError: false`.
- An embed whose fetch fails shows a message, never an empty block (a content-sized iframe would collapse to nothing).
- An application whose configuration is incomplete renders a `v-empty-state` that says what to choose (`data-fair-app`).

Both components come from `componentsResolver` of `@data-fair/lib-vuetify/vite.js` in a service UI; an application without unplugin-vue-components imports `@data-fair/lib-vuetify/layout-empty-state.vue` / `layout-fetch-error.vue`.

## Confirmations, edit forms, dialogs

No `v-dialog` in a UI shown in an iframe: every application and every service UI page, whatever the iframe's height mode (sized by its content or fixed with `resize="no"`). In a content-sized frame a dialog centres on the whole frame, often far below the visible part of the page, and its scrim covers the frame only; a fixed frame does not have that problem, but the same page can be embedded both ways, so the rule is the same everywhere. Service pages shown at top level (simple-directory's login) follow it too.

- A confirmation or a short edit form is a `v-menu` anchored on the button that opens it, `:close-on-content-click="false"`, holding a `v-card` (500 px wide, `data-iframe-height` so a content-sized frame grows to show it) with a title, the text or fields, and actions: a `text` Cancel and a `flat` button in the action's colour that names the action ("Delete", "Rename"), never a generic "Confirm" or "OK".
- A confirmation card reads in this order:
  1. a title naming the operation as a noun, short, never a question: "Suppression du jeu de données", "Changement de propriétaire";
  2. the question, first line of the text: `Voulez-vous vraiment supprimer le jeu de données "json" ?`, the resource's name between double quotes, what matters in bold;
  3. optionally, what it does concretely ("Le jeu de données sera placé dans la corbeille…");
  4. optionally, a `v-alert` `color="warning"` `variant="outlined"` for the risks or the checks to make before confirming;
  5. the actions: Annuler, then a button repeating the action's verb ("Supprimer", "Changer le propriétaire"), never Oui / Non, Confirmer, Valider.
- A message that only informs (a summary after a bulk action) closes with a single "Ok".
- The action runs from the menu: `loading` shows on its button, the menu closes once the action succeeds and stays open on an error.
- Fields in such a menu are outlined and compact, with the action button disabled while the form is invalid.
- Larger or multi-step content (a creation wizard, a long form, a preview) is a page or a sub-page of the routing tree, reachable by URL.
- data-fair's own pages that are not in an iframe may use a `v-dialog` for large or multi-step content; their confirmations and short forms are menus too.
- Documented exception: data-fair's data table view keeps its own UI, dialogs included; these rules do not change it.
- No button to anchor on (a confirmation opened by code, e.g. by a save flow): still a `v-menu`, opened with `v-model` and placed with `target` on the element the user acted on. Several triggers for one action (a danger zone and a side panel): one menu per trigger, sharing the same `useAsyncAction`.
- Each service keeps its own `confirm-menu.vue` component: it is a per-service convention, not a shared lib component. Start from [../snippets/confirm-menu.vue](../snippets/confirm-menu.vue): `action` takes the object returned by `useAsyncAction`, `yes-text` names the action, the activator slot receives the menu props, the default slot holds the text or fields, `yes-color="warning"` for a destructive action, `alert` and `check-text` for an irreversible one.

```vue
<confirm-menu
  :action="deleteCatalog"
  :alert="t('deleteAlert', { count })"
  :title="t('deleteTitle')"
  :yes-text="t('delete')"
  yes-color="warning"
>
  <template #activator="{ props }">
    <v-list-item
      v-bind="props"
      :prepend-icon="mdiDelete"
      :title="t('delete')"
    />
  </template>
</confirm-menu>
```

```ts
const deleteCatalog = useAsyncAction(async () => {
  await $fetch(`catalogs/${catalogId}`, { method: 'DELETE' })
  await router.push('/catalogs')
}, { success: t('deleted') })
```

### Card anatomy

A menu card and a dialog share one card: title, text or fields, then `v-card-actions` with a `v-spacer`, Cancel (`text`, the default inside `v-card-actions`) on the left and the named action, `flat` in its colour, on the right.

- Menu card and small dialog (a confirmation, a short form): 500 px, the title on one line (Vuetify's default ellipsis), no close icon: Cancel, Escape and a click outside close it.
- Widths of a dialog: 500 for a small one, 800 for a form or a viewer, `fullscreen` for an editor. Every dialog goes fullscreen on phones: `:fullscreen="$vuetify.display.xs"`.
- Dialog header: the card's own `title` and optional `subtitle` props (they render Vuetify's card item, no explicit `v-card-item`). The title wraps: a dialog often names a dataset or an application, and `.v-card-title` cuts at one line by default, so the text goes in the card's `#title` slot inside a `text-wrap` span. A fullscreen editor uses a `v-toolbar` with its title instead.
- Close icon: only on dialogs of 800 px or more and on viewers (no actions), in the card's `#append` slot (or the `v-toolbar`'s), `variant="text"`, always named (`title`). It replaces a text "Close" button; a viewer has no `v-card-actions`.
- `scrollable` for a form or a long viewer; `persistent` only while the action runs (`:persistent="save.loading.value"`).

The menu card is the snippet above. A dialog of 800 px:

```vue
<v-dialog
  v-model="show"
  :fullscreen="$vuetify.display.xs"
  :persistent="save.loading.value"
  max-width="800"
  scrollable
>
  <v-card :loading="save.loading.value">
    <template #title>
      <span class="text-wrap">{{ t('editTitle', { title: dataset.title }) }}</span>
    </template>
    <template #append>
      <v-btn
        :icon="mdiClose"
        :title="t('close')"
        variant="text"
        size="small"
        @click="show = false"
      />
    </template>
    <v-card-text>…</v-card-text>
    <v-card-actions>
      <v-spacer />
      <v-btn
        :text="t('cancel')"
        @click="show = false"
      />
      <v-btn
        :disabled="!valid"
        :loading="save.loading.value"
        :text="t('save')"
        color="primary"
        variant="flat"
        @click="save.execute()"
      />
    </v-card-actions>
  </v-card>
</v-dialog>
```

Destructive actions:

- Colour `warning` (button, alert, confirm button), never `error`: `error` is for what failed.
- An irreversible action states what goes and how many ("3 datasets will be permanently deleted"). For the most damaging ones, a checkbox the user must tick (`check-text` in the snippet).

Two-way choices (consent, accept or refuse) are two buttons of the same weight, never a pre-checked switch.

## Notifications

- Success and errors of an action come from `useAsyncAction` (or `sendUiNotif` of lib-vue), shown by lib-vuetify `df-ui-notif`.
- Inside an iframe the notification is posted to the top window and shown by the host page (see the service section for the host side).
- A success message after a restore or a bulk change carries its follow-up action when there is one (Open, Undo).

## Wording

- Every visible text starts with a capital and is in sentence case: buttons, titles, empty states, error messages, enum labels, `aria-label` and `title` attributes. dayjs month and day names need `capitalize`. Technical identifiers and proper nouns keep their own casing.
- No hardcoded text in a template, `aria-label`, `title`, chart label or notification: it goes in the component's `<i18n>` block, in every language.
- An action names what it does and on what ("Delete the dataset", not "OK"); sibling actions share one verb form (French actions in the infinitive); no "Click here".
- A creation action is "Créer un import" / "Create an import", never "Créer un nouvel import" / "Create a new import"; the same words in the right panel, the empty state and the title of the creation page. A renamed label is also looked for in the tests and in the texts given to the AI assistant.
- No jargon or internal ids shown as titles.
- Numbers and dates through the session locale (`useLocaleDayjs`, `n()` named formats or `formatNumber(value, locale)` of lib-utils), never a hand-written format; a non-breaking space before `%` comes from the number format, not from the message.
- Plain sentences: no long dashes, no inflated adjectives.
- Renaming an existing label needs the maintainer's approval: propose a table (key, language, current, proposed, why) and apply the approved rows. Typos and untranslated strings can be fixed directly.

## Accessibility

- The least invasive fix that meets the criterion. Read the accessibility tree before adding ARIA.
- No `aria-label` repeating a visible title.
- No `role="menu"` / `menuitem` inside a `v-menu`: mark the active item with `aria-current`.
- Never override Vuetify's native focus outline.
- A group checkbox that summarises children is tri-state like `v-treeview`: indeterminate in primary, a click on a partial parent selects all; each child bound to its own boolean.
- Everything works with the mouse; a narrow width is not a touch screen.
- After an action that ends a step, move the focus to the next action.

## Forms: vjsf or by hand

- A form whose fields come from a JSON schema (an application or plugin configuration, a resource the API validates against a schema written for edition) is rendered with `vjsf` from that schema: never re-written field by field. Schemas: `vjsf` skill.
- A handful of fields with their own interactions (a menu with two fields, a search bar, a step with a custom widget) is written by hand.

Hand-written forms:

- Same widget for booleans that sit together (all checkboxes or all switches), with a label that says what the option does ("Show a border").
- Dates and number ranges with `v-date-input` / `v-number-input`, not native pickers.
- `vjsfOptions` and the render config of a `<vjsf>` form live in the component that renders it, not in a store.
