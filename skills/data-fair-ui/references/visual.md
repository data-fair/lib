# How it looks

## Variants

- No `variant="tonal"` in our code (alerts, buttons, chips, avatars): its text drawn in the hue on a pale background of the same hue loses contrast. Alerts `outlined`, buttons `flat` (main action) or `text`, icons plain without a tonal avatar. Applications and customer configurations may still offer it as an option; the rule is about the code we write.
- A selected toggle (`v-btn-toggle`) is `primary` and `flat`.
- A view-mode toggle (cards / list) is outlined, divided, with an icon and a word.
- The variant of input fields (`outlined` or Vuetify's default) is chosen case by case on the real screen; all the fields of one container share the same variant.

## Colours and theme

- Colours come from the theme, never hard-coded: props (`color="primary"`), text classes `text-primary`, `text-secondary`, `text-accent`, no class for the default text colour, and `rgb(var(--v-theme-…))` in the rare custom CSS. The site's `_theme.css` fixes the contrast of these in every theme (light, dark, high contrast).
- The default theme's `info` is orange: a neutral message is `color="primary"` `variant="outlined"`, never `type="info"`.
- Errors: `color="error"`, never `color="text-error"`.
- Destructive actions: `warning`.
- Anything AI (assistant buttons, agent chat actions) in `secondary`, its default, at a readable size.
- `text-medium-emphasis` is fine for secondary text (a date, a hint, a caption) on `background` or `surface`: lib-vuetify sets its opacity to 0.87, which stays above AA (AAA in high contrast) with the default themes. Never on a coloured background (`bg-primary`, a coloured card): the class takes the colour of `on-background` whatever the container, and the text can disappear.

## Shape and elevation

- Cards keep the defaults of lib-vuetify `vuetifySessionOptions`: `variant="flat"`, `border="sm"`, Vuetify's default radius. No `rounded="lg"`, no card `variant` override without a reason.
- Elevation classes exist for 0 to 5 only in Vuetify 4: `:elevation="8"` adds a class with no CSS (no shadow, no error). Menus and overlays use a low elevation (`2`).

## Density

There is no global density rule; the guidance:

- Forms keep the default density. Buttons and other components take the density their context calls for (default, comfortable or compact).
- Keep density consistent between similar components on a screen (all the fields of a form, all the chips of a list) and between services for the same pattern.
- Do not change the density of existing components in passing: it is a visual change of its own, decided as such.
- No per-service global density override in `main.ts`: a shared default belongs in lib-vuetify `vuetifySessionOptions`.
- Chips are `size="small"` by default, without `density`; `x-small` in a dense list or table.

## Field details (`hide-details`)

lib-vuetify's `vuetifySessionOptions` sets `hideDetails: 'auto'` as a Vuetify global default (`defaults.global`), from the release that ships it. Vuetify reads a global default only for the props a component declares, and only the fields built on `VInput` declare `hideDetails`, so every field gets it and nothing else does. Do not repeat `hide-details` on fields: the message line appears only when there is a message. Relying on it can require adding space between fields: `mb-4` on each of a few stacked fields (three or fewer), a `d-flex flex-column ga-4` container beyond. Forcing `hide-details` explicitly is rarely needed. Before that release, follow the repo.

A standalone UI that does not use `vuetifySessionOptions` (openapi-viewer) sets the same default in its own `createVuetify` options: `defaults: { global: { hideDetails: 'auto' } }`.

## Spacing and layout

- Spacing utility classes follow the role, not the eye:
  - 1 (4px) inside an element, such as an icon and its text;
  - 2 (8px) between related elements;
  - 4 (16px) between blocks, and below a page or section title;
  - 10 (40px) above a section heading (`mt-10 mb-4`), the bottom margin of `df-section-tabs`; 8 (32px) above a sub-heading inside a section.
- A search or filter row keeps the same gaps on every page: 16px to the list or table below it, never glued.
- No 3, no 5 or other odd step above 1. Print layouts are left alone.
- One margin per gap: a margin on a row plus one on the heading inside it add up. Two `v-row` in sequence are already 24px apart, and that margin absorbs a smaller `mb-*` on the first one.
- `pl` / `pr` / `ml` / `mr` rather than the logical `ps` / `pe` / `ms` / `me`.
- Heights follow the content: no fixed height, no height computed by an observer. A full-screen layout uses `h-screen` and flex.
- Breakpoints from `useDisplay()`, never hard-coded pixels. Vuetify 4 follows MD3 window classes: `sm` 600, `md` 840 (960 in Vuetify 3), `lg` 1145, `xl` 1545. In an iframe, `useDisplay()` measures the frame, which is the right measure.
- An action bar that must wrap is `d-flex flex-wrap align-center ga-2`, not `v-card-actions` (which does not wrap).
- Before patching a layout with CSS, check whether a superfluous wrapper can simply go.

## Typography

- Vuetify 4 typography is MD3: `text-display-*`, `text-headline-*`, `text-title-large|medium|small`, `text-body-large|medium|small`, `text-label-*`. The Vuetify 3 classes (`text-h6`, `text-subtitle-1`, `text-body-2`, `text-caption`) silently render nothing. `eslint-plugin-vuetify` `flat/recommended-v4` reports them.
- Weight with `font-weight-*`; never a `font-size` rule nor a px size (classes are in rem and follow the browser's font size).
- Visual bold is `font-weight-bold`; `<strong>` only for real importance.

## CSS

- Vuetify components, props and utility classes first. A single property with no Vuetify equivalent (`min-width: 0` on a flex child) may go inline; several go in `<style scoped>`.
- Hover and focus through Vuetify (`v-hover` with dynamic props such as `:elevation` or `:color`, the native overlay of `v-btn`), not custom hover stylesheets. Never override the native focus outline.
- Overrides of Vuetify styles go in `@layer vuetify-overrides`: Vuetify 4 styles live in cascade layers, and some props are beaten by them (`v-list bg-color="transparent"` does not apply).
- To diagnose a missing style, look for the selector and its enclosing `@layer` in `node_modules/vuetify/dist/vuetify.css` before reasoning on specificity: `@layer vuetify-utilities` beats `@layer vuetify-components` whatever the specificity.
- No colour pack; `bg-transparent` (lib-vuetify) only where the background must show through (an embedded application).
- Inline `style="…"` attributes coming from `v-html` markup are dropped under the CSP nonce; `:style` bindings are fine.

## Icons

`@mdi/js` imports (`import { mdiDelete } from '@mdi/js'`, `:icon="mdiDelete"`), never `mdi-*` strings: the `mdi-svg` icon set renders an empty icon for them.

## Vuetify 4 traps

- `v-list` with `nav` spaces its items with `.v-list--nav .v-list-item:not(:first-child)`: once each item is wrapped in its own `<li>`, every item is a first child and the spacing disappears. Put the margin on the `<li>`.
- Vuetify tints an open activator through `[aria-haspopup=menu][aria-expanded=true]`. A disclosure button that drops `aria-haspopup` keeps the tint with the `active` prop. `VTab` ignores `active`, and a `VListItem` with `color="primary"` turns primary with `active`, which reads as the current page: those two need CSS.
- Teleported overlays (menus, tooltips) are not inside the component's DOM: tests and scripts look for them under the overlay container.

## Checking a visual change

Desktop, 1050 and 375 px wide, light and dark; high contrast too for an application. A deprecated Vuetify API is replaced by its modern equivalent from the upgrade guide (not removed, not `eslint --fix` alone), then checked the same way and with the e2e of the touched UI.
