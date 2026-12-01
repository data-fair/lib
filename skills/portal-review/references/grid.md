# Review grid

Each rule: what to look for (visible), the exception that keeps it from being a false positive, the fix and the config field behind it, the default severity. "Browser only" marks a check that `portals_preview_portal_page` and the `form_*` tools cannot do (`SKILL.md` § 2); with agent tools only, list it under « Non vérifié ».

A rule is reported only when its "Look for" is visible on the rendering and its exception does not apply. Rule ids stay internal: they are not written in the customer report. Pages served outside the portal (account pages under `/me`, the login page, the back-office) are out of scope: never judge their theme or layout.

Page-level rendering rules live in `portals-pages`, [references/design.md](../../portals-pages/references/design.md): typography and hierarchy § 6, rhythm, widths and responsive § 7, themes and contrast § 8, the visual review checklist § 9. Apply them to each content page, citing them as `design §6` to `design §9`.

## Contents

1. Wording (W)
2. Consistency (C)
3. Accessibility (A)
4. Identity (I)
5. Mandatory and structural (M)
6. Freshness (F)

## 1. Wording

### W1. Action labels say what they do

- Look for: buttons and links labelled « Cliquez ici », « En savoir plus », « Voir », « Accéder » alone; two buttons or links with the same label leading to different targets on one page (« Consulter » twice); a label naming the mechanism instead of the target (« Lien », « Bouton »).
- Exception: a short label inside a card whose whole card is the link and whose title names the target; a menu item naming a section.
- Fix: the label names the action and its target (« Consulter le budget 2025 », « Télécharger le guide »): page block `link.title`, menu item `title`, footer link `title`.
- Severity: annoying (RGAA 6.1 when labels repeat).

### W2. Sibling actions share one verb form

- Look for: in one group of buttons, cards or calls to action, labels mixing the infinitive (« Consulter »), the imperative (« Consultez ») and a noun (« Consultation »); a button that says one thing and a confirmation that says another.
- Exception: menu and footer items name places, so nouns are right there (« Données », « Contact »).
- Fix: French actions in the infinitive, the same form across the group.
- Severity: finish.

### W3. Accents on capitals and typography

- Look for: missing accents on capitals (« Evénements », « A propos », « Etat des lieux »), straight and curly apostrophes mixed in one block, double spaces, a space missing after punctuation.
- Look for too: a sentence or label starting with a lower-case brand name, which reads as a typo; suggest a lead-in (« La plateforme <nom> … »).
- Exception: a brand or a proper name written as registered inside a sentence; text inside an image (I2 applies).
- Fix: retype the label in the page block, menu item, footer block or `labelsOverrides`.
- Severity: finish; annoying in the header, the menu or the home page hero.

### W4. Typos and grammar

- Look for: spelling mistakes, agreement errors, truncated words, a sentence cut by a line break.
- Exception: dataset and application titles and descriptions belong to the data review: mention once that they need it, do not list them.
- Fix: the text of the block, menu or footer.
- Severity: finish; annoying where W3 says so.

### W5. Capitalisation

- Look for: titles, labels and menu items typed in capitals or in Title Case (« Nos Données Ouvertes »); a mix of uppercase and sentence-case tabs or buttons across the portal.
- Exception: acronyms, proper names; uppercase produced by one portal-wide style applied consistently (`navBar.tabsStyle` `uppercaseTitle`, `navLinksConfig.buttonConfig.uppercase`).
- Fix: sentence case in the text; one style setting for the whole portal.
- Severity: finish.

### W6. Jargon and foreign labels

- Look for: internal or technical terms shown to visitors (« JDD », « fragment », « vue », a file name or a slug as a title); English labels on a French portal (« Datasets », « Read more »); an application named by an outdated name.
- Exception: a term the portal's audience uses and that the page explains; « API » on a data portal.
- Fix: the page text; the labels the portal generates through `labelsOverrides`.
- Severity: annoying.

### W7. Placeholder and leftover text

- Look for: « Lorem ipsum », « Titre », « Texte », « Nouvelle page », example contact details (« 0123456789 », example.com), a demo title, an empty block leaving a gap.
- Exception: none.
- Fix: the block or setting holding it; the real content comes from the customer.
- Severity: blocking on the home page and in the chrome, annoying elsewhere.

### W8. Content matches its heading

- Look for: a text that does not answer or describe its heading: an FAQ answer copied under the wrong question, a section whose text speaks of another subject, a card whose summary describes another page.
- Exception: none.
- Fix: move or rewrite the text in the page block; a rewrite of substance comes from the customer.
- Severity: annoying.

## 2. Consistency

### C1. Corner radius

- Look for: cards, buttons, search fields or images with different corner radii on one page or across pages (square cards next to rounded ones).
- Exception: chips and avatars, round by design.
- Fix: remove the per-block `rounded` so blocks inherit `config.defaults.rounded`, or set `defaults.rounded`; card configs `datasets.card.rounded`, `applications.card.rounded`.
- Severity: finish.

### C2. Elevation

- Look for: shadowed cards next to flat bordered ones in one grid or across pages; a shadow under a white card reading as a stray line.
- Exception: one card raised on purpose to stand out, alone on its section.
- Fix: `config.defaults.elevation`, block `elevation`, card configs `elevation` (portal cards have no border option: `elevation: 1` on a white section).
- Severity: finish.

### C3. Card and section backgrounds

- Look for: cards on `surface` next to cards on `background` in the same kind of list; card groups of one page on different backgrounds (one on `surface`, another on `background`); white cards on a white section that look frameless; an image with its own opaque background placed on a card of another colour, showing as a box; section bands alternating with no logic.
- Exception: one section set apart on purpose (call to action, hero).
- Fix: card `background.color`, `banner.background.color`, card configs (`elevation`); an image with a transparent background or matching the card (customer).
- Severity: finish.

### C4. Icons on some sibling buttons only

- Look for: in a group of buttons, some with an icon and some without; dataset actions with icons on the cards and text only on the dataset page, or the reverse.
- Exception: a single primary button with an icon next to a plain secondary link.
- Fix: `navLinksConfig.buttonConfig.showIcon`, `actionsStyle` of `datasets.card`, `applications.card`, `datasets.page.metadata`, `applications.page.metadata` (`full` = icon and text), `icon` of the page blocks.
- Severity: annoying when it changes how actions read, finish otherwise.

### C5. Alignment and centring

- Look for: sibling sections aligned differently (one section's button centred, the next one's not): the finding is the inconsistency between them; a lone button or text off-centre under a centred title; a centred title above left-aligned paragraphs within one section; an incomplete last row of cards stuck left while the section is centred; a navigation bar wider than the content below it.
- Exception: left alignment applied consistently to a whole section.
- Fix: `centered` on the title or button block, `centered` on the `responsive-grid`, `textAlign`, `navBar.fluid: false`.
- Severity: finish.

### C6. Components off the portal style

- Look for: a button whose colour or variant differs from the other buttons of the portal; a form control on a content page (select, search field) whose variant or colour differs from the portal's other fields and buttons; colours that are not theme colours (an SVG or an image used as a coloured band).
- Exception: an exact brand colour imposed for one entity (`design §5`), used once.
- Fix: `usePortalConfig: true` on button blocks, one `navLinksConfig.buttonConfig`, theme tokens on blocks.
- Severity: annoying.

### C7. Density

- Look for: compact controls next to roomy ones of the same kind, form controls of content pages included (select, search field); filters or selectors cramped into one line or spread with large gaps.
- Exception: a dense table or list where density helps scanning. A control in compact density is also checked against A4.
- Fix: `config.defaults.density`, block `density`, card configs `density`.
- Severity: finish.

### C8. Rhythm, overflow, hierarchy of a page

Apply the checklist of `design §9`: hierarchy (`design §6`), rhythm and overflow (`design §7`: blocks glued together, gaps of several hundred pixels, double spacing, titles or tables overflowing), orphan section. On a home page, oversized cards in 2 columns at desktop width with uneven spacing: suggest a responsive grid (3 columns at desktop, fewer on smaller screens, `responsive-grid` `columns: 3`) and regular spacing between sections. From the generated-page tics of `design §3`, report only those with an objective visible cue, as finish: a `→` typed at the end of a button or link label, a spaced long dash inside a label; the others are composition choices, not findings. Mobile overflow: browser only for dataset and application pages.

### C9. Actions next to what they act on

- Look for: a « see all » button or link placed away from the section it belongs to (« Toutes les données » after the applications section instead of after the datasets one).
- Exception: one shared action under a section that mixes both kinds.
- Fix: move the block in the page so it follows its section.
- Severity: annoying.

## 3. Accessibility

### A1. Text contrast

- Look for: pale text on a light background, coloured titles on a coloured band, text over a photo with a weak tint, link colour close to the text colour, a theme that becomes unreadable in dark.
- Threshold: 4.5:1 for normal text, 3:1 for large text (24 px, or 18.5 px bold) and for the borders and icons of controls (WCAG 1.4.3 and 1.4.11).
- Confirm: measure the computed colours (browser), or compute the ratio from the theme colours of `config.theme.colors` / `darkColors` when the element uses a token. A ratio estimated from a screenshot is « to check », not a finding.
- Exception: logos, decorative text, disabled controls.
- Theme colours (primary, secondary, text) are the brand: never propose to change them unless a measured contrast fails, and then as a customer decision.
- Fix: when `assistedMode` is false, the reviewer changes one `text-*` or `on-*` colour of the theme; the token of the block (`design §8`); `tintStrength` of a banner image. When `assistedMode` is true, every palette is recomputed at each save and a hand-set colour is overwritten (`portals-config` § 4 and § 12): a colour change means leaving assisted mode, a customer decision, proposed, never applied by the reviewer. Switching a portal to assisted mode raises text colours to AA but resets all the palettes: a customer decision too.
- Severity: annoying; blocking when body text or a main action is unreadable.
- Browser only: the computed-style measurement and the dark theme; a ratio computed from the theme tokens of the config is allowed with tools.

### A2. Topic chips and badges

- Look for: topic chips on dataset and application cards whose text is hard to read on the chip colour (light yellow, pale green, light blue with white text), or that turn unreadable in dark.
- Confirm: `datasets.card.topics.color` (`default` = each topic's own colour, set in the organization's data-fair settings; `primary`, `secondary`, `accent` = theme colours); measure as A1.
- Exception: none when the chip carries text.
- Fix: card config `topics.color` set to a theme colour (reviewer, portal draft), or a darker shade of each failing topic colour reaching 4.5:1, suggested with its value, set by the customer in the organization's data-fair settings. Topic colours are not brand colours: suggesting new ones is welcome.
- Severity: annoying.
- Browser only: the measurement (catalogs and dataset pages).

### A3. Names of links, buttons and fields

- Look for: icon-only buttons or links with no accessible name, a search field without a label, links whose name is only a URL, in the accessibility tree or snapshot.
- Exception: a decorative icon next to a text that names the action.
- Fix: the label of the block (`hideLabel` keeps it for assistive technologies); a built-in control goes to the platform section.
- Severity: annoying.

### A4. Size and spacing of interactive controls

- Look for: on mobile, links, buttons and form controls (select, search field, compact density included) smaller than 24×24 px (WCAG 2.5.8) or packed so close that a tap hits the neighbour (footer link lists, rows of filters, social icons); long rows of selectors that wrap badly.
- Exception: links inside a sentence.
- Fix: `density`, the layout of the footer row (`display: list` rather than `inline`), fewer controls per row.
- Severity: annoying.
- Browser only for measurement; the mobile preview shows obvious cases.

### A5. Heading order

- Look for: two `<h1>` (the portal title in the header is one when `header.show`, `header.showTitle` and not `header.logoPrimaryCentered`), a page with no heading, a jump from H2 to H4, card titles or a whole paragraph as headings, a heading made of a markdown `#` in a text block.
- Exception: none.
- Fix: `titleTag` of the title blocks (`design §6`), header settings.
- Severity: annoying.

### A6. Images without alternative

- Look for: informative images (charts, maps, screenshots, illustrations carrying text) without alternative text; decorative images announced to screen readers; alternatives that repeat a file name (« IMG_2034.jpg ») or describe the look instead of the information.
- Exception: purely decorative images marked as presentation.
- Fix: image block `title` (the information, RGAA 1.1 and 1.3), `isPresentation` for decoration.
- Severity: annoying.

### A7. Links distinguishable from text

- Look for: links in paragraphs shown only by colour, with no underline (RGAA 10.6).
- Confirm: `config.linksConfig.underline` (`never` or hover-only values).
- Exception: links in menus, footers and cards, whose position says they are links.
- Fix: underline the links, `linksConfig.underline: 'always'` (WCAG 1.4.1). If the customer keeps links without underline, the link colour needs 3:1 against the surrounding text and 4.5:1 against the background: in practice body text near black and a saturated link colour clearly apart from it.
- Severity: annoying.

## 4. Identity

### I1. Illustrations in the portal's colours

- Look for: illustrations or icons in colours foreign to the theme (a stock palette on a portal whose theme is another hue), mixed styles in one grid or page (flat drawing, photo, 3D render side by side).
- Exception: photos of real places and people; partner logos.
- Fix: new or recoloured illustrations (customer, or an SVG recoloured to the theme); removing an off-palette image is a reviewer fix only with the lot's approval.
- Severity: annoying on the home page, finish elsewhere.

### I2. Image quality

- Look for: blurry or pixelated logos, thumbnails, banners and illustrations, judged on resolution and not only on cropping; stretched or squashed ratios; heavy compression artefacts; text inside images that is too small to read on mobile.
- Pictograms, logos and anything that looks like a vector drawing exported as a blurry or pixelated bitmap are findings.
- Confirm: `naturalWidth` smaller than the rendered width × `devicePixelRatio` means an upscaled, blurry image (browser); a logo in PNG or JPEG where an SVG exists.
- Exception: none.
- Fix: « fournir une version SVG ou une image à la bonne résolution » (customer; the upload keeps SVG as is), the `height` and `cover` of the image block (`design §5`).
- Severity: annoying for logos and home banners, finish elsewhere.
- Browser only for the measurement.

### I3. Duplicated identity

- Look for: the logo shown twice (header and navigation bar), the portal title repeated by the header, the navigation bar and the home hero, two stacked headers or navigation bars, a header that repeats the logo of the footer at the same size.
- Confirm: `header.show`, `header.showTitle`, `header.logoPrimaryType`, `navBar.logoType`, `headerHomeActive` / `headerHome`, `navBarHomeActive` / `navBarHome`.
- Exception: the footer repeating the logo, smaller; the platform credit in the footer (mandatory).
- Fix: hide one of them (`navBar.logoType: 'hidden'`, `header.showTitle: false`, or a home variant of the header).
- Severity: annoying.

### I4. Embedded applications

- Look for: an embedded dashboard, chart or map with no title or label saying what it shows; a cut height with an inner scrollbar; a double frame; colours or fonts that ignore the portal theme next to blocks that follow it; an empty or errored frame.
- Exception: the base map of a map; an application whose own design is the subject of the page.
- Fix: a title block above it, the block's height or ratio, the theme colours passed to the application (`portals-pages`, `references/embeds.md`); the application's own configuration is out of scope (say so).
- Severity: annoying; blocking when the frame is empty or in error.

A fix that only changes how a block looks on its page (layout, height or width of a block, the framing of a map) is a page draft fix, in the lot where that page is fixed; cite I4 for an embedded application, the C rule otherwise.

### I5. Favicon and error page

- Look for: the browser's default icon in the tab; a « Page not found » page with a default illustration off the portal's colours.
- Confirm: `config.favicon`, `config.errorImages`.
- Exception: none.
- Fix: upload a favicon (customer supplies it), `errorImages`.
- Severity: finish.
- Browser only for the tab icon and the error page.

## 5. Mandatory and structural

### M1. Legal notice

- Look for: no legal notice page, or a page that exists but is not linked from the footer of every page, or one that is empty or placeholder.
- Confirm: `/portal/api/pages/standard-exists` (`legal-notice`), the footer's links.
- Exception: a legal notice hosted on the organization's main site, linked from the footer.
- Fix: footer link to the standard `legal-notice` page (reviewer, portal draft); the page and its content (customer: never written by the reviewer).
- Severity: blocking.

### M2. Accessibility statement

- Look for: no accessibility page, or no footer link stating the compliance status (« Accessibilité : non conforme », « partiellement conforme »…).
- Exception: an organization not subject to the accessibility obligation: annoying, not blocking.
- Fix: footer link to the standard `accessibility` page; the statement and its status come from the customer (an audit).
- Severity: blocking for a public body.

### M3. Contact

- Look for: no way to reach the publisher (no contact page, no address, no form) reachable from the menu or the footer.
- Confirm: `standard-exists` (`contact`), `config.contactInformations`. The form's destination address is not public: with config access, an empty `contactInformations.email` sends messages to the platform's default address: report it; without config access, list it under « Non vérifié ».
- Exception: none.
- Exception: social links repeated on the contact page are not a finding.
- Fix: menu or footer link to `/contact`; the address from the customer.
- Severity: annoying.

### M4. Privacy policy

- Look for: a contact form, an account login or audience measurement on the portal, and no privacy policy page linked from the footer; or a privacy policy that is a generic or commercial template (purchases, delivery, promotions) or contradicts what the portal actually does.
- Confirm: `config.analytics`, `standard-exists` (`privacy-policy`, `cookie-policy`).
- Exception: none.
- Fix: footer link; content from the customer (a template policy is always rewritten by the customer).
- Severity: annoying.

### M5. Dead ends

- Look for: a menu, footer or button link leading to « Page not found », an empty catalog, a page with no content; an external link that fails.
- Confirm: menu and footer targets against `standard-exists` and the sitemap (`references/inventory.md`).
- Exception: none.
- Fix: the link target, or the missing page (`portals-config` § 3: standard pages are not created with the portal).
- Severity: blocking.

### M6. Long page without a table of contents

- Look for: a content page longer than about three screens with four sections or more, and no table of contents.
- Confirm: `_toc` of the page config is empty, or its titles have no `anchor.inToc`.
- Exception: the home page, full-width pages built around an application.
- Fix: anchors with `inToc` on the H2 and H3 title blocks (`portals-pages`, table of contents).
- Severity: annoying.

### M7. Orphan pages

- Look for: content pages in the sitemap that no menu, footer or page links to; content pages reachable only from another page's cards or links, absent from the menu.
- Exception: pages reached from a dataset or an application description, or kept on purpose (a campaign page).
- Fix: the portal menu's sub-menus (menu item `type: 'submenu'` with `children`) grouping the thematic pages, so every page is reachable from the navigation; or a link from a related page, or unpublishing (customer decides).
- Severity: finish; list them as « to check ».

### M8. Indexing

- Look for: `robots.txt` answering `Disallow: /` on a portal that is publicly announced.
- Confirm: `config.allowRobots` absent.
- Exception: a portal kept out of search engines on purpose: ask, do not assert.
- Fix: `allowRobots: true`.
- Severity: annoying, as « to check ».

### M9. Link targets

- Policy: external links open in a new tab and say so; internal links (same portal) are page-type or relative links and stay in the same tab.
- Look for: on every page (menu, footer, buttons, links in texts), an internal link opening a new tab (often announced « nouvelle fenêtre »), or an external link opening in the same tab or not announced. Report once per pattern, with the pages.
- Exception: a link to a file or to an application meant to be used alongside the page.
- Fix: a link of type page (standard or content page) rather than an external link with the portal's own URL, or `target` off; `target` on for external links.
- Severity: finish; annoying in the menu.

### M10. Policy matches the trackers

- Look for: on an anonymous visit, the trackers actually loaded (network requests to an audience or advertising service, cookies set) against the privacy or cookie policy: a policy describing audience measurement that is absent, or a tracker loaded without being described.
- Confirm: `config.analytics`; the network requests and cookies of the anonymous visit (browser only).
- Exception: none.
- Fix: the policy text (customer), or the tracker setting `config.analytics` when it is the one loaded.
- Severity: annoying.

### M11. Actions behind a login

- Look for: a shortcut sending an anonymous visitor straight to a login page for something available without an account (downloading data, using the API); a call to create something (propose a reuse) placed where the visitor is not, or sending a signed-in visitor through the login.
- Exception: a feature that really requires an account, reached from where it applies.
- Fix: an intermediate public content page (a short tutorial, a link to the generic API documentation, then the link to the account page); for a creation, the call to action where the visitor is (on the reuses catalog page), sending to the login only when not signed in.
- Severity: annoying.

## 6. Freshness

Freshness is never asserted: every finding of this family is « to check », with what was seen and why it looks outdated.

### F1. Outdated screenshots

- Look for: screenshots of an interface that differs from the current one (other colours, menu or layout than the portal or back-office shown elsewhere), in help pages, FAQs and tutorials.
- Fix: new screenshots (customer).
- Severity: annoying.

### F2. Past dates and stale announcements

- Look for: « à venir », « nouveau », « prochainement » about dates already past; events whose date has passed shown as upcoming; « mis à jour le » several years old on a page presented as current; a year in a title (« Bilan 2022 ») on a page presented as the latest.
- Fix: update or archive the content (customer).
- Severity: annoying.

### F3. Outdated references

- Look for: links to retired sites or services, former names of applications or organizations, contact details that look superseded.
- Fix: the link or the text; the current name from the customer.
- Severity: finish.
