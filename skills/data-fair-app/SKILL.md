---
name: data-fair-app
description: >
  Utiliser uniquement quand on écrit ou modifie le code d'une application
  DataFair (visu Vue 3 + Vuetify 4 + Vite, dépôt app-* ou projet avec
  config-schema.json et window.APPLICATION) : création, migration d'un projet
  legacy, reprise. Pas pour un service, un plugin de traitement, ni pour
  configurer une application déjà publiée. Déclencheurs dans ce code : window.APPLICATION,
  config-schema.json, .dev-config.json, df-dev-server, d-frame ou intégration
  iframe, createConfig, useFetch, reactiveSearchParams, index.html et ses métas
  df:*, capture d'écran et miniatures, thème dynamique (_theme.css, mode sombre, surcharge de couleurs _t_*,
  contraste renforcé), session (utilisateur, compte actif, rôles, getAccountRole), sécurité des URLs et de l'accessKey, internationalisation de session, accessibilité RGAA d'une
  visualisation, fichiers racine (eslint, tsconfig, vite, zellij, husky,
  commitlint) et tests Playwright.
---

# Developing a data-fair application

## Contexte

Ce skill guide la création et la maintenance d'applications DataFair (visus, apps métier, cartes, formulaires, etc.).

**Profils d'app courants** :
- **Nouvelle visu** → Suivre ce skill à 100 %
- **Visu existante en migration** → Voir `references/migration-guide.md`
- **Plugin backend** → Ne pas utiliser ce skill

**SKILL COMPLÉMENTAIRE REQUIS : `vjsf`** (dépôt `data-fair/lib`, `skills/vjsf/`) dès qu'on touche au schéma de configuration — vocabulaire `layout`, `getItems`, conditionnels, `discriminator`, i18n `x-i18n-*`, migration vjsf 2 → 3, et les patterns du parc (slider, sélecteur d'icônes MDI, onglets, arrays). Ce skill-ci ne couvre que ce qui est propre aux applications.

**SKILL COMPLÉMENTAIRE REQUIS : `data-fair-ui`** (même dépôt, `skills/data-fair-ui/`) pour les conventions d'interface communes aux services et aux applications : confirmations en `v-menu` (pas de `v-dialog` dans une iframe), états de chargement, vide et erreur, libellés, variantes et couleurs, densité, espacements, typographie Vuetify 4, ordre des blocs SFC et des attributs, composables et stores. Ce skill-ci n'en garde que ce qui est propre aux applications.

**Stack standard** (obligatoire pour les nouveaux projets) :
- Vue 3.5+, Composition API, `<script setup lang="ts">`
- Vuetify 4 avec `vite-plugin-vuetify`
- Vite 8 (bundler **rolldown**, plus Rollup)
- TypeScript strict
- `@data-fair/lib-vuetify` **2.x** — c'est la ligne Vuetify 4 (`peerDependencies: { vuetify: "4" }`) ; la 1.x est la ligne Vuetify 3 et n'est pas compatible
- `@data-fair/lib-vue` **≥ 1.15** (peer de lib-vuetify 2.x) / `@data-fair/lib-utils` **≥ 1.14** (formateur de valeurs partagé, `format/field.js`)

> Tout ce que ce skill décrit du thème suppose ces versions : les cascade layers `vuetify-*` sont propres à Vuetify 4, le reset CSS de `global.scss` est arrivé en lib-vuetify 2.0.3, et la résolution des quatre thèmes (`default`, `dark`, `hc`, `hc-dark`) en lib-vue 1.14. Sur une reprise, vérifier ces versions avant d'appliquer les conseils de la section thème.
- Dev server : `df-dev-server` + Zellij layout `.zellij.kdl`, ports générés dans un `.env` par `df-dev-env`

## Références : lire celle du sujet avant d'y toucher

| Sujet | Fichier | Contenu |
|---|---|---|
| Contrat DataFair | `references/contract.md` | `window.APPLICATION`, `.dev-config.json`, data-fair distant du dev-server, accessKey, fichiers publics, `index.html` et ses métas (`<title>`, `application-name`, métas à ne pas déclarer), surcharge `_t_*`, capture |
| Schéma de configuration | `references/config-schema.md` | organisation du formulaire, langue et libellés, pipeline de build, défauts et validation, pièces jointes, sélecteur de jeux de données, schémas de couleur, `x-exports` ; le vocabulaire VJSF est dans le skill `vjsf` |
| Qualité | `references/quality.md` | réactivité, HTTP, session et droits, sécurité des identifiants, performances, accessibilité, internationalisation propre aux applications, conventions d'interface, états de chargement (mécanique i18n : skill `data-fair-ui`) |
| iframe / d-frame | `references/iframe.md` | parent et enfant, paramètres réactifs, fond opaque ou transparent, postMessage, d-frame et redimensionnement |
| Signaler qu'on ne peut pas s'afficher | `references/error-reporting.md` | composant d'erreur partagé, signalement à data-fair dans tous les modes, situations et messages standard, colonnes indispensables, dataset supprimé, ce qu'on ne signale jamais, tests e2e |
| Données | `references/data-fetching.md` | endpoints courants, paramètres communs, formatage des valeurs d'une colonne, `staticFilters` |
| Fichiers racine et tests | `references/root-files.md` | pièges (ports, peerDependencies, plafonds de version, eslint, e2e contre le dev server, console propre) puis contenus complets à copier |
| Autres | `references/accessibility-rgaa.md`, `capture.md`, `embeds-params.md`, `endpoints-datafair.md`, `filters-url-convention.md`, `migration-guide.md` | checklists RGAA et capture, paramètres d'embed, API data-fair, filtres dans l'URL, migration legacy |

## Scripts obligatoires dans package.json

```json
{
  "dev": "df-dev-env && dotenv -- zellij --layout .zellij.kdl",
  "dev-server": "df-dev-server",
  "dev-app": "vite",
  "build": "vite build",
  "lint": "eslint .",
  "lint-fix": "eslint --fix .",
  "prepare": "husky || true",
  "type-check": "vue-tsc --noEmit",
  "build-types": "df-build-types src/config",
  "test": "df-dev-env && dotenv -- playwright test --max-failures=1",
  "test-unit": "playwright test --project=unit",
  "test-e2e": "df-dev-env && dotenv -- playwright test --project=e2e",
  "quality": "npm run lint && npm run build-types && npm run type-check && npm run build && npm test && npm audit --omit=dev --audit-level=critical"
}
```

> Scripts de test **au tiret** (`test-e2e`), comme les services — pas la variante legacy `test:e2e` encore présente dans la plupart des apps.

> **Aucun port en dur dans les scripts.** `df-dev-env` (bin de `@data-fair/dev-server` ≥ 2.5.0) génère au premier lancement un `.env` git-ignoré portant `APP_PORT` / `DEV_SERVER_PORT` / `E2E_PORT`, ce qui permet de faire tourner plusieurs applications en parallèle. `vite` le lit par `loadEnv`, `df-dev-server` par `dotenv`, les scripts npm par `dotenv --`. Détail complet et pièges dans `references/root-files.md` § « Ports de développement ».

## Snippets disponibles

Utiliser les fichiers du dossier `snippets/` de ce skill :

| Fichier | Description |
|---------|-------------|
| `snippets/create-config.ts` | Plugin `createConfig()` + `useConfig()` (lecture `window.APPLICATION`) |
| `snippets/create-config-light.ts` | Version allégée de `createConfig()` — visu mono-dataset sans embed |
| `snippets/main.ts` | Bootstrap Vue + session + thème + plugins |
| `snippets/use-fetch-example.ts` | Exemple `useFetch` réactif avec query params |
| `snippets/reactive-search-params.ts` | Setup `reactiveSearchParams` + helpers `useStringSearchParam`, `useBooleanSearchParam` |
| `snippets/async-action.ts` | Exemple `useAsyncAction` avec loading/error/notif |
| `snippets/locale-dayjs.ts` | Synchronisation locale dayjs avec la session |
| `snippets/theme-setup.ts` | Configuration session + Vuetify avec thème dynamique |
| `snippets/error-handling.ts` | Gestion d'erreurs API (snackbar + `useFetch` / `useAsyncAction`) |
| `snippets/ui-notif.ts` | Notifications globales avec `<DfUiNotif />` de `@data-fair/lib-vuetify` + `createUiNotif` / `useUiNotif` |
| `snippets/e2e-fixtures.ts` | Base de `tests/e2e/fixtures.ts` : garde console automatique, mocks session / `_public.js`, injection de `window.APPLICATION` |
| `snippets/hot-reload.ts` | Rendre la config réactive en mode draft (df:sync-config="true") |
| `snippets/draft-qs-filter.ts` | **Déprécié** — ancienne sync `staticFilters` → `qsFilter` (abandonnée : plus de `qs` pour les filtres statiques) |
| `snippets/schema-static-filters.ts` | Définition VJSF des filtres statiques prédéfinis (`in`, `out`, `interval`, `starts`, `exists`, `notExists`) |
| `snippets/d-frame.ts` | Intégration d'autres vues DataFair via d-frame (côté parent + côté enfant) |
| `snippets/schema-xexports.ts` | Génération de types TypeScript (`x-exports`) |
| `snippets/schema-color.ts` | Couleurs (string hex + pattern thème/custom, piège `format: "hexcolor"`) |

> Les exemples de schéma génériques (onglets, discriminator, `getItems`, arrays, conditionnels, champs cachés, slider, sélecteur d'icônes) vivent dans le **skill `vjsf`** (`vjsf/references/patterns.md`).

> **⚠️ Attention : `createSession` est asynchrone, et les infos du site ne sont pas optionnelles**
> `vuetifySessionOptions(session)` lève `vuetifySessionOptions requires fetching site info in session util` si `session.site.value` est nul : la session doit avoir ses infos de site — thème, couleurs — avant cet appel. `createSession` **doit donc être `await`**, jamais appelé de manière synchrone en dehors d'une fonction `async`.
> **Deux chemins pour les fournir, et un seul est prescrit.** Le `<script>` vers `_public.js` dans `index.html` pose `window.__PUBLIC_SITE_INFO`, que la session lit sans requête ; l'option `siteInfo: true` déclenche `refreshSiteInfo`, que la lib marque comme déprécié et qui coûte un fetch bloquant. Poser le script et ne garder l'option qu'en repli :
> ```ts
> siteInfo: !window.__PUBLIC_SITE_INFO
> ```
> Déclarer le global dans `types.d.ts` plutôt que de le lire en `(window as any)` :
> ```ts
> import type { FullSiteInfo } from '@data-fair/lib-vue/session.js'
> declare global {
>   interface Window {
>     // posé par _public.js, lu par la session à la place du fetch déprécié
>     __PUBLIC_SITE_INFO?: FullSiteInfo
>   }
> }
> ```
> **En test**, un mock qui renvoie du JSON pour tout `**/simple-directory/**` sert du JSON pour `_public.js` aussi : le script n'exécute rien, le global reste vide et la suite repasse en silence par le chemin déprécié. Servir `_public.js` en `application/javascript` avec pour corps `window.__PUBLIC_SITE_INFO = {…}`.

> **⚠️ Attention : créer `createI18n` après la session, et ne jamais réassigner la locale**
> `useI18n()` commence par `getCurrentInstance()` et lève `MUST_BE_CALL_SETUP_TOP` sinon : il ne peut s'exécuter que dans un `setup()`. Dans un `<script setup>`, le code de premier niveau **est** le corps de `setup()`, évalué à l'instanciation du composant et non à l'import — les composants de `@data-fair/lib-vuetify` n'imposent donc aucune création au niveau module. La seule contrainte réelle est `app.use(i18n)` avant `.mount()`.
> **Pattern correct**, celui des services (`catalogs`, `processings`, `metrics`, `events`) :
> ```ts
> async function init () {
>   const session = await createSession({
>     directoryUrl: '/simple-directory',
>     siteInfo: !window.__PUBLIC_SITE_INFO
>   })
>   const percentFormats = {
>     percent: { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 },
>     percentPrecise: { style: 'percent', minimumFractionDigits: 2, maximumFractionDigits: 2 }
>   } as const
>   const i18n = createI18n({
>     legacy: false,
>     locale: session.lang.value,
>     fallbackLocale: 'en',
>     numberFormats: { fr: percentFormats, en: percentFormats }
>   })
>   const app = createApp(App)
>   app.use(i18n)
>   ...
> }
> ```
> - **`legacy: false`** — sans lui, vue-i18n 11 démarre en mode legacy : déprécié, retiré en v12, et un avertissement s'affiche dans la console de dev.
> - **`fallbackLocale: 'en'`** — le défaut de `fallbackLocale` est la valeur de `locale`, donc *aucun repli*. simple-directory sert six langues (`fr, en, es, pt, it, de`) alors que les blocs `<i18n>` de `lib-vuetify` n'ont que `fr` et `en` : sans repli, une session `de` affiche les clés brutes (`noResult` au lieu de « Aucun résultat »).
> - **`numberFormats`** — les formats nommés (`decimal`, `percent`…), cf. skill `data-fair-ui`, `references/i18n.md`. Ne jamais appeler `n(valeur)` nu : seule la clé nommée est mémoïsée.
> - **Ne jamais écrire `i18n.global.locale.value = ...`** — en mode legacy `i18n.global.locale` est une string, et l'assignation lève `TypeError: Cannot create property 'value' on string`. C'est de toute façon inutile : un changement de langue ou de thème recharge le document (`session.ts`, `watch(() => state.lang, () => goTo(null))`).
> Voir `snippets/main.ts` pour le bootstrap complet.

## Structure de projet type

```
my-visu/
├── .env                         # Ports de dev générés par df-dev-env — git-ignoré
├── .nvmrc                       # Version Node majeure seule (ex: "24") — requis par .zellij.kdl
├── .zellij.kdl                  # Layout dev (vite + df-dev-server + bandeau URL)
├── index.html                   # %APPLICATION% + meta tags df:*
├── vite.config.ts
├── package.json
├── public/
│   ├── config-schema.json       # Le schéma de configuration, écrit à la main
│   └── thumbnail.png            # Miniature 400x300 min.
├── src/
│   ├── main.ts                  # Bootstrap (voir snippets/main.ts)
│   ├── App.vue                  # Root : v-empty-state + rendu visu
│   ├── types.d.ts               # Extensions Window (APPLICATION, etc.)
│   ├── shims.d.ts               # Déclarations modules sans types
│   ├── composables/
│   │   ├── config.ts            # createConfig plugin (voir snippets/create-config.ts)
│   │   └── useData.ts           # Logique métier de fetch
│   ├── components/
│   │   └── ...                  # Composants métier
│   ├── config/
│   │   ├── schema.ts            # Ré-export d'une ligne de public/config-schema.json
│   │   └── index.ts             # Re-export types générés
│   └── styles/
│       └── settings.scss        # Variables SCSS Vuetify
```

## Checklist de livraison

- [ ] `npm run build` passe
- [ ] `server.warmup.clientFiles` déclaré dans `vite.config.ts`, et la suite e2e verte **serveur froid** (`df-dev-env --force` tire un nouvel `E2E_PORT`, donc un serveur neuf ; ou tuer le serveur entre deux exécutions) — verte serveur chaud ne prouve rien
- [ ] `npm run type-check` passe (TS strict)
- [ ] `npm run lint` passe, avec le preset `flat/recommended-v4` d'`eslint-plugin-vuetify` et aucune icône en chaîne `mdi-*` (jeu `mdi-svg` : icône vide)
- [ ] `npm run build-types` relancé après toute modification du schéma (`src/config/.type/` en dépend)
- [ ] schéma conforme au skill `vjsf` : aucun `x-*` legacy, `size=50` et `{q}`/`qSearchParam` sur les `getItems` data-fair, `discriminator` sur les `oneOf` de variantes
- [ ] tous les libellés visibles commencent par une majuscule — `title`, `description`, options d'`enum` / `oneOf`, boutons, empty states, messages d'erreur, **y compris les chaînes en dur dans les templates**
- [ ] `public/thumbnail.png` est présent
- [ ] `public/favicon.svg` est présent, aucun `public/favicon.ico` ne subsiste, et `index.html` déclare `<link rel="icon" href="/favicon.svg" type="image/svg+xml">`
- [ ] `index.html` : `<!DOCTYPE html>` obligatoire, pas de `lang` sur `<html>`, `charset` en premier, un seul `<title>` lisible, une seule `<meta name="description">`, `<div id="app">` (si `<v-main>`) ou `<main id="app">`, `<link>` vers `_theme.css` et déclaration `@layer`
- [ ] `App.vue` : `<v-app :class="{ 'bg-transparent': embedded }">` avec `embedded = window.self !== window.top` — jamais `bg-transparent` inconditionnel, jamais de règle sur `.v-application`
- [ ] `<script src="/simple-directory/api/sites/_public.js">` présent **et** `main.ts` en `siteInfo: !window.__PUBLIC_SITE_INFO` — les deux, jamais l'un sans l'autre. Contrôle : lancer les e2e et grepper `refreshSiteInfo is deprecated` dans la sortie ; un seul hit signifie que la session paie encore le fetch bloquant. Attention au faux négatif inverse : un mock qui répond du JSON à tout `**/simple-directory/**` sert du JSON pour `_public.js` aussi, le global reste vide et l'app repasse en silence par le chemin déprécié alors que le code est bon
- [ ] e2e : un `playwright.config.ts` dès qu'il existe des specs, base `tests/e2e/fixtures.ts` issue de `snippets/e2e-fixtures.ts`, tous les specs importent `test` depuis `./fixtures` (fixture `consoleGuard` automatique), seuls les messages provoqués exprès sont nommés en `expectedConsole`
- [ ] aucun avertissement `[intlify]` en console pendant les e2e (cf. skill `data-fair-ui`, `references/i18n.md`)
- [ ] `application-name` = nom du dépôt = nom du paquet, en `[a-z0-9-]`
- [ ] aucune méta morte (`keywords`, `thumbnail`, `vocabulary-*`, `version`, `title`, `x-capture`, `{VERSION}`)
- [ ] accessibilité : checklist de `references/accessibility-rgaa.md` passée
- [ ] capture : checklist de `references/capture.md` passée — `triggerCapture` appelé sur tous les chemins terminaux, rendu adapté au contexte de capture, état parlant plutôt qu'initial, lisible à 1050×450
- [ ] `useFetch` utilisé partout (pas axios / ofetch direct)
- [ ] conventions du skill `data-fair-ui` : pas de `v-dialog`, états de chargement / vide / erreur, ordre des blocs et des attributs
- [ ] Réactivité query params OK
- [ ] Réactivité config draft OK (test mode draft dans DataFair)
- [ ] État utilisateur dans l'URL
- [ ] Thème dynamique OK : clair, sombre **et** contraste renforcé (`hc`, `hc-dark`)
- [ ] Aucune couleur de marque en dur : tout vient du thème, pour que la surcharge `_t_*` s'applique sans code
- [ ] police du site câblée : `settingsPath` de `@data-fair/lib-vuetify/vite.js` en `configFile`, et `main.ts` qui importe `@data-fair/lib-vuetify/style/global.scss` et **pas** `vuetify/styles`
- [ ] `createI18n` créé après la session, avec `legacy: false` et `fallbackLocale: 'en'`, sans réassignation de `i18n.global.locale`
- [ ] Nombres affichés via un format nommé de `n()` / `$n` (`decimal` avec `useGrouping: 'min2'`) ou `formatNumber` de lib-utils, jamais `toLocaleString()` ni `toFixed()` nus ; formats de pourcentage déclarés dans `createI18n`
- [ ] Impossible de s'afficher (config incomplète, colonne indispensable absente, dataset supprimé) : `application-error.vue` de lib-vuetify, qui signale à data-fair dans tous les modes, et un test e2e par situation (`references/error-reporting.md`)
- [ ] Layout responsive

## Migration

Voir `references/migration-guide.md` pour les détails.

Points clés :
- Vue 2 → Vue 3 : `data()` → `ref()`, mixins → composables
- Vuetify 2 → Vuetify 4 : `vite-plugin-vuetify`, nouveaux props (`variant="flat"`)
- Vue CLI → Vite : `vite.config.ts`, `VITE_*` env vars
- VJSF 2 → 3 : mots-clés `x-*` silencieusement ignorés — table de migration dans le skill `vjsf` (`references/migration-v2-to-v3.md`)
- maplibre-gl 5 → 6 : montée imposée par un avis critique, API inchangée, mais le worker de maplibre 6 doit être câblé à la main (`setWorkerUrl` + `?worker&url`) sinon la carte reste vide **sans aucune erreur** — détail et diagnostic dans `references/migration-guide.md`
- Axios → `useFetch` (`@data-fair/lib-vue/fetch.js`)
- `withUiNotif` → `useAsyncAction` (déprécié)
- Schéma résolu → schéma servi tel quel : déplacer `src/config/schema.json` vers `public/config-schema.json`, le remplacer par un `src/config/schema.ts` d'une ligne, réduire `build-types` à `df-build-types src/config` et passer `x-exports` à `["types"]` (§ « Pipeline de build » de `references/config-schema.md`). Vérifier la non-régression en comparant, sur de vraies configurations, l'objet produit par le formulaire avant et après — il doit être identique

## Notes pour les agents

- **Ne jamais modifier ni bumper le champ `version` de `package.json`** : la version de l'application est gérée exclusivement par les mainteneurs humains ou par les mécanismes de release/tagging du dépôt. Même lors d'une refonte majeure, migration de framework/stack (Vue 2 → Vue 3, Vuetify 4, Vite 8) ou ajout de fonctionnalités, les agents ne doivent **absolument jamais, en aucun cas** modifier ou incrémenter la version de l'application elle-même dans `package.json`.
  - Une release passe par `npm version patch|minor|major` (puis `git push --follow-tags`) : npm modifie `package.json` et le lock, crée le commit `X.Y.Z` et le tag `vX.Y.Z`, d'où le préfixe `v` des tags du parc. Ne jamais conseiller un `git tag` écrit à la main, qui désynchronise `package.json` du tag et perd le préfixe ; pour décrire la procédure, lire le README d'une application voisine plutôt que celui du dépôt courant, qui peut diverger.
  - En repartant d'un modèle (application minimale, template), vérifier que le champ `version` du modèle n'a pas écrasé celui du projet.
- **Ne jamais modifier** la logique `window.APPLICATION` ni renommer `public/config-schema.json`.
- **Configurer une application par les outils WebMCP `appConfig_*` de sa page de configuration**, pas par un `PUT /config` brut : l'API ne pose aucun défaut et ne valide pas contre `config-schema.json` (cf. « Défauts et validation : le formulaire, pas l'API » de `references/config-schema.md`).
- **Ne jamais modifier** le nom du dépôt, le `name` du `package.json` ni la méta `application-name` d'une application existante : décision humaine (cf. section `application-name`).
- **Une correction dans `index.html` peut ne pas remonter dans le catalogue.** Les champs Titre, Description, Identifiant d'application, Version, Image et Catégorie de l'écran d'administration des briques font un `$set` direct en base, et la résolution est `baseApp.X || baseApp.meta.X` (`base-applications/operations.ts`) : la valeur saisie gagne toujours sur la méta et **survit aux ré-imports**. Pour revenir à la valeur du code, vider le champ côté administration.
- Découpage en composables et composants, ordre des blocs et des attributs, fichiers `.ts` ou `.vue` en `lang="ts"` : skill `data-fair-ui`.
- Ajouter les extensions globales de `Window` dans `src/types.d.ts`.
