# Inventory of a portal

The goal is a table of every page reviewed, which the report reproduces (« Pages relues »). All reads below are public and anonymous, on the portal's host.

## 1. Sources

| Source | What it gives |
| --- | --- |
| `GET /portal/api/portal` | `config.menu` (items, submenus), `config.footer` (links and buttons), header and navigation settings, card and dataset page settings |
| `GET /portal/api/pages/standard-exists` | which standard pages are published: `home`, `contact`, `legal-notice`, `privacy-policy`, `cookie-policy`, `accessibility`, `terms-of-service`, `datasets`, `applications`, `reuses`, `event-catalog`, `news-catalog` |
| `GET /sitemap.xml` | the home page, the menu and footer targets, **every** published content page at its group URL (`/pages/<slug>` or `/pages-<group>/<slug>`), events, news, and the datasets and applications published on the portal |
| `GET /portal/api/pages/<type>/<slug>` | the published content of one page: `home/home`, a standard page as `<type>/<type>` (`contact/contact`), a content page as `generic/<slug>`, `event/<slug>`, `news/<slug>` |
| `portals_list_pages`, `portals_get_page` (agent tools) | the pages of the account with the portals they are attached to; keep those attached to the reviewed portal. A page whose draft differs from its live config has a pending change: review the live one, note the pending draft |
| `portals_get_portal` (agent tools, detailed response) | the live `config` (menu, footer, header, cards), as `/portal/api/portal` |

With agent tools only and no HTTP fetch, `standard-exists` and the sitemap are out of reach: the inventory is `portals_list_pages` filtered on the reviewed portal's id (`portals` of each page; its `type` tells standard from content pages), plus the menu and footer targets of the live `config` of `portals_get_portal`. The list only holds pages of the active account and department: a menu or footer target with no matching page may belong to another account or department, so it goes under « Non vérifié », not M5. Dataset and application samples come from the catalog page's preview or are left under « Non vérifié ».

Fixed URLs of the standard pages: `/`, `/datasets`, `/applications`, `/reuses`, `/event`, `/news`, `/contact`, `/legal-notice`, `/privacy-policy`, `/cookie-policy`, `/accessibility`, `/terms-of-service`, `/sitemap`, `/catalog-api-doc`.

## 2. Steps

With agent tools only, steps 1 and 2 are replaced by the tools-only inventory of § 1 (the paragraph after the table).

1. List the standard pages from `standard-exists`.
2. List the content pages, events and news from `sitemap.xml`.
3. Walk `config.menu` (submenus included) and the footer links and buttons: each internal target must be a page found in steps 1 and 2. A target with no page is a dead end (grid M5). A content page that no menu, footer or page links to is an orphan (grid M7). External links are listed, judged by their label only, and opened once to see that they answer.
4. Pick the samples of generated pages (below).
5. Add one unknown URL (`/this-page-does-not-exist`) for the error page (grid I5).

## 3. Samples

Generated pages share one template: a few well-chosen ones show its defects.

- **Datasets**: at least 2 or 3 dataset pages, chosen to differ: with and without a thumbnail, a long and a short description, with and without attached applications or attachments. Take them from the catalog's first screen (what visitors see first) and from the sitemap.
- **Applications**: at least 2 or 3 application pages of different kinds (a dashboard, a map, a chart), with and without a thumbnail.
- **Events, news, reuses**: at least 2 of each when the portal has them, the most recent first.
- **Catalogs**: each catalog page, once with its filters open and once with a search.

These are minimums: fewer only when the portal has fewer, and the report says so. Every standard page and every content page (from the config, the page groups and the sitemap) is reviewed, never a sample; only generated pages are sampled. Above about 40 content pages, a stated sample of each page template is allowed, and the report says which. A content page skipped otherwise goes under « Non vérifié ». Pages served outside the portal (account pages under `/me`, login, back-office) are out of scope. Dataset, application, reuse and error pages are browser only (`SKILL.md` § 2): with agent tools, judge them through their card and page config only, and say so.

## 4. The table

| URL | Type | Found in | Reviewed | Notes |
| --- | --- | --- | --- | --- |
| `/` | home | standard | desktop, mobile, light, dark | |
| `/pages/<slug>` | content page | sitemap, menu | desktop, mobile, light | dark theme not offered |
| `/datasets/<slug>` | dataset (sample) | catalog | desktop, mobile, light, dark | no thumbnail |

"Reviewed" says which renderings were actually looked at, so the report's « Non vérifié » section follows from it.
