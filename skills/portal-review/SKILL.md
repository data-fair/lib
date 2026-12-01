---
name: portal-review
description: >
  Use when reviewing or auditing a whole **portals v2** portal before or after
  it goes live, and producing a report a portal administrator can act on:
  every page (home, catalogs, standard pages, content pages, a sample of
  dataset and application pages) judged against one grid (wording,
  consistency, accessibility, identity, mandatory pages, freshness), findings
  numbered and grouped into lots, then each approved lot written as drafts
  (portal config draft, page drafts), never published. Triggers: "review this
  portal", "portal audit", "what is wrong with this portal", "is the portal
  ready", "revue du portail", "audit du portail", "relis le portail",
  "qu'est-ce qui cloche sur ce portail", "le portail est-il prêt", "finition
  du portail", "rapport de revue", "corrections par lots", "go lot 1".
  Not for building a page (portals-pages) or configuring a portal from
  scratch (portals-config); portals v1 is out of scope.
---

# Portal review

Audit a whole portals v2 portal, write a French report of numbered findings grouped into lots, then, lot by lot and only after approval, write the fixes as drafts.

Not covered here:

- portals v1 (Nuxt 2): check that `<portal>/portal/api/portal` answers JSON before starting;
- data quality (dataset summaries, thumbnails, metadata, which applications to publish): a separate review; the report says so in one line at most;
- the configuration of an embedded application (dashboard, chart, map): it is judged only as it appears on the page (label, framing, theme match);
- how to write a page or a portal config: `portals-pages` and `portals-config`; how to drive the browser: `data-fair-browse`.

## 1. Principles

- **The rendering decides, the config confirms.** A defect is reported only if it is visible to a visitor; the config is read to confirm a label, a block type or a setting, and to name the field that fixes it, never to guess an invisible defect.
- **Every finding cites a visible element and a rule** of [references/grid.md](references/grid.md): the page, the block, the label or value as shown. The rule is applied internally: the customer report gives what is seen and why it matters to the visitor, never rule ids nor rule wording. No taste opinion, no generic advice. A defect outside the grid goes in the report only if it is serious, in one line, and becomes a grid rule afterwards.
- **One finding per fix.** A defect repeated across pages is reported once, at the level where it is fixed (theme, `defaults`, card config, header, footer, a page), with the list of pages it affects.
- **A review writes nothing.** Fixes are a later step, one approved lot at a time, in drafts only. Publishing stays a human action.
- **Anonymous rendering is the reference.** A signed-in view can hide a permission problem or an empty catalog.

Severity:

| Severity | When |
| --- | --- |
| Blocking | the visitor cannot do or read what the page is for (broken link, unreadable text, missing page, misleading content), or the portal misses a legal obligation (legal notice, accessibility statement of a public body) |
| Annoying | the visitor reads badly, hesitates or loses trust (ambiguous labels, low-contrast chips, inconsistent buttons, duplicated logo, cramped controls) |
| Finish | polish (capitalisation, accents, alignment, radius, small inconsistencies) |

Each rule of the grid gives a default severity; raise or lower it with the reason (a typo in the home title is annoying, not finish).

## 2. Two ways to see a portal

The grid states each check by what is visible and by the config field that confirms it, so the same rule works in both settings.

**With a browser** (chrome-devtools or Playwright MCP, `data-fair-browse` for the mechanics):

- anonymous context; viewport screenshots, not `fullPage` (it resizes the viewport and can catch an empty frame of a map or an iframe); scroll and capture several screens on long pages;
- desktop 1280×800 and mobile 390×844;
- light and dark when the portal offers dark (`config.theme.dark`): there is no `?theme=` parameter; set the `theme` cookie on the portal host (`default`, `dark`, `hc`, `hc-dark`) and reload, or emulate `prefers-color-scheme: dark`;
- the portal's language follows the browser's, through an `i18n_lang` cookie set by the server: to review in the portal's content language, set `i18n_lang=<lang>` as a host-only cookie (no `Domain` attribute) and reload; a cookie with an explicit domain duplicates the server's and is ignored;
- computed styles, `naturalWidth` of images and the accessibility tree are available for measurements.

**With agent tools only** (no browser):

- the live config comes from `portals_get_portal` (detailed response: it holds `config`, the published one, and `draftConfig`). Review and confirm against `config` only; `form_getData` on the form `portals_portal_config` returns the **draft**, which may hold unpublished settings: use it only to compare with `config` (§ 4 step 3);
- `portals_list_pages`, `portals_get_page`, and `form_getData` on the form `portals_page_config` (a page's draft); the inventory with these tools is in [references/inventory.md](references/inventory.md) § 1;
- `portals_preview_portal_page` with `draft=false` renders a published page on the portal, desktop or mobile (`viewport`), and returns a screenshot and the accessibility snapshot (headings, names of links, buttons and images). It renders **signed in**: the header shows the account menu where a visitor sees « Se connecter », and restricted content shows too; neither is a finding;
- the same tool with `draft=true` (the default) renders only the page's blocks, with the **live** portal theme, without header and footer, catalogs showing placeholder items;
- it has no dark theme, and it renders only pages managed in the manager: dataset, application, reuse and error pages are out of its reach;
- it needs admin or contrib on the page's owner, and its renders are budgeted per user: a `429` comes with `Retry-After`, wait that long before the next call. Preview every page at desktop; at mobile, preview the chrome (home and one inner page) and a sample when the budget runs short, and say which. A page that cannot be previewed goes under « Non vérifié ».

Checks the grid marks **browser only** cannot be done with these tools: list them in the report under « Non vérifié », with what would be needed, instead of guessing.

Public reads, anonymous, useful in both settings when an HTTP fetch is available: `GET <portal>/portal/api/portal` (the published `config`: menu, header, footer, theme, cards, `defaults`), `/portal/api/pages/standard-exists`, `/portal/api/pages/<type>/<slug>` (page content), `/sitemap.xml`, `/robots.txt`.

## 3. Review procedure

1. **Identify the portal.** Read the published config once (`/portal/api/portal`, or `config` of `portals_get_portal` with tools only): title, theme (`colors`, `dark`, `assistedMode`), `defaults`, `header`, `navBar`, `menu`, `footer`, `datasets.card`, `applications.card`, `linksConfig`, `navLinksConfig`.
2. **Inventory** every page: [references/inventory.md](references/inventory.md). The report lists what was reviewed.
3. **Shared chrome, once.** On the home page and one inner page, both viewports, both themes: header, logos, navigation bar and menu (open the mobile drawer and the submenus), breadcrumb, footer, theme (colours, fonts, corner radius, elevation, density, button style), error page. A defect there is one finding.
4. **Each page.** Describe it in two or three lines first (type, blocks present, what it is for), then run the grid on it, skipping what the chrome already covered. Each page at both viewports, in light, and in dark when offered. Open every tab, accordion and menu of the page and render its content: a tab only read in the config is « Non vérifié » for that tab. Before judging images (empty thumbnails, blur, crop), scroll to the bottom and wait until they load (`img.complete` and `naturalWidth > 0`): an empty image seen before that is not a finding.
5. **Sibling groups.** After the screenshot, list each group of siblings on the page: the buttons of one section or row, the cards of one grid and of the page's other card sections, the form controls (select, search field). Compare within the group, and across pages for each card type: label form (W2), icon (C4), alignment (C5), variant and colour (C6), radius (C1), elevation (C2), background (C3), density and target size (C7, A4). One finding per group, citing the odd member. In a browser, read `border-radius`, `box-shadow` and `background-color` from the computed styles of each member; with tools only, read `rounded`, `elevation`, `background` and `density` of the blocks in the page config, falling back to `config.defaults` and the card configs.
6. **Confirm in the config** the field behind each finding (`references/grid.md` gives it per rule), and whether the reviewer can fix it in a draft or the customer must act (new image, content to write, a setting outside the portal).
7. **Merge** repeated defects into the finding at the level where they are fixed.
8. **Gate before the report.** « Pages relues » holds every standard and content page (or, above about 40 content pages, a stated sample of each template), at least 2 dataset, 2 application and 2 reuse pages when the portal has them, and every tab of the reviewed pages was opened; otherwise review more first.
9. **Write the report** with [references/report.md](references/report.md): summary, numbered findings grouped into lots, then what was not checked. Propose the lots and stop: nothing is written before the approval of a lot.

## 4. Applying an approved lot

Only after an explicit approval naming one lot (« go lot 1 »). One lot at a time; the next one waits for its own approval.

1. **Check the identity.** Writing a portal config draft needs admin on the portal's owner; a page draft needs admin or contrib on the page's owner. Without them, hand the lot over as instructions.
2. **Snapshot the published state**, anonymously, before writing: `/portal/api/portal` and every `/portal/api/pages/<type>/<slug>` the lot touches (standard pages as `<type>/<type>`, content pages as `generic/<slug>` with their own slug, never `<group>/<slug>`). After writing, fetch them again: they must be unchanged.
3. **Check the drafts are clean.** Compare the portal's draft config (`form_getData`, or `draftConfig` of `portals_get_portal`) with its live `config` plus the lots already written and not yet published (keep a copy of the draft each lot leaves), and each page's draft the same way. Stop and ask only on any other difference: it is someone else's pending change.
4. **Resolve open choices.** A finding with several possible fixes lists « Options de correction proposées » in the report; nothing is written for it until the administrator picks one. Removing content follows the same rule as adding it: only what the finding names.
5. **Write the fixes in drafts only**, following `portals-config` (portal draft: the whole document is saved, read-modify-write) and `portals-pages` (page drafts):
   - with agent tools, the `form_*` tools on the forms `portals_portal_config` and `portals_page_config`;
   - with a browser session on the manager's host, the whole-document routes `GET` / `PUT /portals-manager/api/portals/<id>/draft-config` and `/portals-manager/api/pages/<id>/draft-config` (schemas at `.../draft-config/schema`), or `PATCH /portals-manager/api/portals/<id>` and `/pages/<id>` with the whole `draftConfig`.
   - A page title lives in `draftConfig.title`; the page's own `title` (manager lists, menu entries built from pages, breadcrumb) follows only at publication. Never write `_html` nor `_toc`: the server recomputes them on save.
   - Never call `portals_publish_portal_config`, `portals_publish_page`, nor the manager's `POST .../draft`.
6. **Settings with no draft** (page groups and their root page, topics and other data-fair settings, a page's attachment to a portal, a portal's settings) are written live at once: never write them in a lot. Mark them « impossible en brouillon » with the step to do at publication time.
7. **Never invent content.** Legal notice text, an accessibility status, a contact address, a date or a new image come from the customer: the lot marks these findings « client » and leaves them untouched.
8. **Check the draft rendering**, opening each tab, accordion and menu that holds a fixed text (their content is not rendered until opened):
   - page drafts: `portals_preview_portal_page` (`draft=true`); when the preview is unavailable (`501`: the platform has no capture service) or with a browser, `/portals-manager/pages/<id>/preview?portal=<portalId>`, signed in with the page owner's organization active (else `403`);
   - portal config draft (theme, header, menu, footer, cards): the portal's draft address (`<id>.draft` next to the portal's address), signed in on that host, **browser only**. It shows the draft config with the **published** pages, and the page preview shows a page draft with the live theme: nothing shows a lot touching both as visitors will see it after both publications; say so;
   - a fix written but whose rendering cannot be seen (missing data, unreachable page) is reported « écrit, rendu non vérifiable », never as checked.
9. **Report** with the lot template of [references/report.md](references/report.md): the state of each finding, where to look at the drafts and what each view shows, how to publish.

**A portal has a single config draft.** If lot 1 is not published, lot 2 lands in the same draft and « Valider le brouillon » publishes both together; there is no partial publication, splitting them takes a new draft write. Every lot touching the portal config names the findings of earlier lots already in the draft, and recommends publishing lot by lot. Each page has its own draft.

## 5. Guards

Do not report:

- the navigation bar keeping the home tab highlighted on pages outside the menu (help pages, error page): known platform behaviour, not even as a platform suggestion;
- a single call to action styled differently among plain links in the footer (a contact button): it can be deliberate; only its link target is checked (M9).

- Pages served outside the portal (account pages under `/me`, login, back-office) are out of scope: never judge their theme or layout.
- Theme colours are the brand: propose a change only when a measured contrast fails, as a customer decision. Topic colours are not: suggestions are welcome.
- A theme the portal does not offer (dark, high contrast) is not mentioned in the report.
- No private data in the report: cite public labels, never unpublished data rows.
- The platform credit in the footer is mandatory outside white label: never report it as noise nor propose removing it.
- A defect in a generated component the portal cannot configure (a built-in button, a catalog filter) goes to the report's platform section, not into a lot: visitor-visible behaviour only, as a suggestion to the platform editor, never a comment on source code or internals. A defect of an embedded application's own configuration that hurts the page goes to the embedded applications section.
- Before deciding between a lot and the platform section (for example a header or logo hidden on mobile that leaves an empty band), check the portal config schema: if a field controls it, it is a finding naming that field; otherwise « Hors lots : suggestions pour la plateforme ». Read the schema through `form_describeState` on the form `portals_portal_config`, or, with a browser only, in `portals-config` (`references/config.md` lists the fields); never guess from memory.
- After a theme or font change, text colours and fonts follow about a minute later than backgrounds (`portals-config`, theme cache): wait before judging a draft.
- The draft address has its own session: a login prompt there is expected, and a login started from it may fail once with `invalidToken`; navigate to the draft address again before concluding.

## References

- [references/grid.md](references/grid.md): the rules, family by family, each with what to look for, the exception, the fix and the config field, and the browser-only marks.
- [references/inventory.md](references/inventory.md): listing every page (config, standard pages, sitemap, menu and footer, samples of generated pages).
- [references/report.md](references/report.md): the French report and lot templates.
- `portals-pages` (`references/design.md` § 8 themes and contrast, § 9 visual review): the page-level rendering rules the grid links to.
- `portals-config`: theme, header, navigation, footer and its mandatory notice, cards, draft and publication.
- `data-fair-browse`: driving the browser, anonymous context, captures.
