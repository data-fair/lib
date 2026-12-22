# Service UIs only

What applies to the UI of a data-fair service (data-fair, portals manager, catalogs, processings, events, simple-directory, registry, agents…) and not to applications. Dev environment, vite config, `index.html` and `/dev` pages are in the service development docs, not here.

## Embedded in the back-office

- The data-fair back-office embeds the other services' pages in `<d-frame resize="no" class="fill-height" sync-path="…">`: the iframe has a fixed height and scrolls internally, the shell does not scroll. Scroll code in an embedded UI targets its own `document.scrollingElement`, standalone or embedded, never `window.top`.
- So a service UI page is an iframe page, fixed or sized by its content: no `v-dialog` (`ux-patterns.md`), the few pages shown at top level included. Only data-fair's own pages outside an iframe may use a dialog, for large or multi-step content; data-fair's data table view keeps its own UI, the one documented exception.

## Notifications of an embedded UI

In an iframe, lib-vue's `sendUiNotif` posts the notification to `window.top` and lib-vuetify's `ui-notif` snackbar stays silent; `<d-frame>` re-dispatches it as a `notif` event in the flat shape `{ type, title, detail }`. A host that does not listen to `@notif` shows nothing. The host maps it back to the `UiNotif` shape: `title` to `msg`, `detail` to `errorMsg`, `warning` to `clientError: true` (a naive `{ msg: title }` drops the second line of errors), with a function typed to return `UiNotif`. Every `<d-frame>` of a host page listens to `@notif`. Models: data-fair `ui/src/utils/frame-notif.ts` on every `<d-frame>`, portals once in `portal/app/components/d-frame-wrapper.vue`.

## Back-office look

- Lists of resources: cards by default, an optional list mode; the user's choice is remembered only on the main catalogues.
- A list page: skeletons while loading, `df-layout-empty-state` when empty (with the create action), cards, and the right panel (`df-navigation-right`) holding create, search, facets and the actions on the list.
- A resource page: `df-layout-fetch-error` when the resource fetch fails or is forbidden, `df-section-tabs` for its sections, actions in the right panel.
- The main text of a card keeps the full text colour, `text-medium-emphasis` is for its secondary lines (`visual.md`); dates on cards use one term ("Updated on"), details go in hover cards rather than plain tooltips.
- Chips: `size="small"`.
- Copy the pattern of a sibling service before inventing one; a pattern reused by several services moves to lib-vuetify once stable.

## Data and session

- The role on a resource owner comes from `getAccountRole` (`code.md`); admin mode (`session.state.user.adminMode`) is checked next to it where super-admins may act.
- Registry `{ en, fr }` values (plugin titles, descriptions) are data, not messages: resolve them with a small copy of registry's `localized.ts`, with a link comment to the source.
