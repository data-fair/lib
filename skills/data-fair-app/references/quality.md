# Bonnes pratiques de qualité

## Réactivité (critères de livraison)

- **Query params** : la visu réagit aux changements d'URL via `reactiveSearchParams`.
  - **Pattern recommandé** : importer le singleton global (`@data-fair/lib-vue/reactive-search-params-global.js`) — aucun plugin nécessaire.
  - Les helpers `useStringSearchParam`, `useBooleanSearchParam`, etc. nécessitent le plugin `createReactiveSearchParams()`, réservé aux cas avancés ou au SSR.
- **Config en draft** : mise à jour en temps réel via `postMessage` (`type: 'set-config'`).
  - Activer `<meta name="df:sync-config" content="true">` dans `index.html`.
  - **Règle d'or** : ne jamais lire `window.APPLICATION.configuration` en top-level de module (ex: `const config = window.APPLICATION.configuration`). Cela fige la config au chargement et casse le hot reload. Toujours passer par `useConfig()`.
  - Les `computed` qui dépendent de `config.value` se mettent à jour automatiquement.
  - Les `useFetch` avec URLs/query params en `computed` se réexécutent automatiquement quand la config change.
  - Pour les structures dynamiques complexes (tableaux de filtres avec `useFetch` internes), utiliser `effectScope` pour recréer proprement les ressources réactives et éviter les fuites. Voir `snippets/hot-reload.ts`.
- **État dans l'URL** : filtres, tri, métrique sélectionnée reflétés dans l'URL pour le partage.
  - Sérialiser les filtres avec la convention interop : champ à concept → `_c_<conceptId>_<op>`, champ sans concept → `_d_<datasetId>_<fieldKey>_<op>` (jamais de clé nue dans une URL partagée — portals et apps ne les lisent pas).
  - En réception, utiliser `useConceptFilters(reactiveSearchParams, datasetId)` (`@data-fair/lib-vue/concept-filters.js`) pour extraire les filtres `_c_*` et dé-préfixer les `_d_<datasetId>_*` de votre dataset.
  - Une **sélection** (clic) est une clé `_c_`/`_d_` **seule**, sans marqueur : la visu réceptrice la met en évidence si elle vise son champ de sélection déclaré, sinon elle la traite comme une restriction. C'est le parent (page, dashboard) qui choisit la propagation (partage des filtres / cloisonné / aucune synchro). Voir « Sélection » dans `references/filters-url-convention.md`.
  - Voir `references/filters-url-convention.md`.
- **Thème dynamique** : `vuetifySessionOptions(session)` couvre **quatre** thèmes et non deux — `default`, `dark`, `hc`, `hc-dark` — résolus par `resolveTheme` depuis les réglages du site, le cookie `theme` de l'utilisateur, `prefers-color-scheme` **et** `forced-colors: active` (c'est ce média qui déclenche les thèmes `hc`, pas `prefers-contrast`). Aucun paramètre d'URL `?theme=` n'existe : seuls les `_t_*` surchargent les couleurs. Le contraste renforcé fait partie du contrat, pas seulement le mode sombre.
  - Le câblage de la police du site tient en **deux points, tous les deux nécessaires** :
    1. dans `vite.config`, `Vuetify({ styles: { configFile: settingsPath } })` avec `import { settingsPath } from '@data-fair/lib-vuetify/vite.js'` — jamais un `src/styles/settings.scss` local, qui ne déclare pas les variables de police ;
    2. dans `main.ts`, `import '@data-fair/lib-vuetify/style/global.scss'` **à la place de** `'vuetify/styles'`, jamais les deux.

    Les deux fichiers de la lib posent `$body-font-family: var(--d-body-font-family)`, la variable que `_theme.css` définit (`:root { --d-body-font-family: … !important }`). Il faut `sass-embedded` en `devDependencies`.
  - Pour du **texte**, utiliser `text-primary` / `text-secondary` plutôt que `primary` / `secondary` : ce sont les variantes dont `_theme.css` garantit le contraste sur le fond du site.
  - Rien à coder pour le multi-site : le document est servi depuis l'origine du portail, donc `_theme.css` et les infos de site sont résolus sur cette origine. Une même configuration d'application rend aux couleurs de chaque portail qui l'embarque, vérifié en production.
  - **Piège de la police du site** : avec `'vuetify/styles'`, les `@font-face` du site sont chargées et `--d-body-font-family` est définie, mais rien ne les consomme — la visualisation rend en Roboto dans un portail en typo personnalisée, constaté en production. C'est le symptôme d'un `global.scss` manquant, pas d'un manque côté serveur.
  - **Deuxième panne de police, en dev seulement** : typo correcte en prod mais serif par défaut en dev = le dev server de Vite a réécrit le `<link>` `_theme.css` sous la `base` de l'app (404). Corrigé côté `@data-fair/dev-server` (≥ 2.3.4) — mettre à jour la dépendance, cf. `references/root-files.md` (constaté sur bar-chart-race).

## HTTP

- **Toujours utiliser `useFetch`** de `@data-fair/lib-vue/fetch.js` (wrapper réactif autour de `ofetch`) pour les **lectures** de données (GET).
- `ofetch` direct est toléré pour les **mutations** (POST, PUT, PATCH, DELETE) lorsqu'elles sont encapsulées dans **`useAsyncAction`** (loading, erreur et notification gérés par le composable).
- `ofetch` direct est aussi réservé aux cas très particuliers (blob, download, upload).
- **Exception : lectures paginées en plusieurs requêtes** (pagination par curseur `qs: champ:{dernier TO *]`, numérateur et diviseur chargés en parallèle puis annulés ensemble) : `useFetch` (une URL, une réponse) ne sait pas l'exprimer. Les faire en `ofetch` dans un `computedAsync` (ou un `watch`) avec un `AbortController` partagé, annulé à chaque relance ; jamais dans un gestionnaire d'événement brut. Toutes les lectures unitaires restent en `useFetch`.
- **Jamais `fetch` natif**, jamais `axios`.

**Pourquoi `useFetch` est obligatoire pour les lectures** :
- **Réactivité** : `data`, `loading`, `error` sont des `ref()` exploitables directement dans le template
- **Annulation automatique** : les requêtes obsolètes sont annulées via AbortController (évite les race conditions)
- **Typage** : typage TypeScript natif du retour
- **Gestion d'état** : pas besoin de gérer manuellement les variables `loading` / `error`

Exemple de migration :

```ts
// AVANT (ofetch direct) — ANTI-PATTERN
const lines = ref([])
const loading = ref(false)
const fetchLines = async () => {
  loading.value = true
  try {
    lines.value = await $fetch('/api/v1/datasets/123/lines')
  } catch (e) {
    error.value = e
  } finally {
    loading.value = false
  }
}

// APRÈS (useFetch) — PATTERN CORRECT
import { useFetch } from '@data-fair/lib-vue/fetch.js'
const { data: lines, loading, error } = useFetch('/api/v1/datasets/123/lines')
// loading et error sont utilisables directement dans le template
```

**Utilitaires d'erreur** — `@data-fair/lib-vue/ui-notif.js` expose `getErrorMsg(error)` et `getErrorCode(error)` pour extraire proprement le message et le code HTTP d'une erreur API (compatible `ofetch`, `axios`, `fetch` natif).

## Session : qui regarde, et avec quels droits

La session est un JWT posé en cookies par simple-directory sur l'origine du portail : `id_token` (lisible) et `id_token_sign` (httpOnly), plus `id_token_org`, `id_token_dep`, `id_token_role` et `i18n_lang` pour le compte actif, le rôle choisi et la langue. L'application ne la stocke pas et ne la transmet jamais elle-même : servie depuis la même origine, ses appels `useFetch` / `ofetch` en URL relative portent les cookies tout seuls.

- **Créée une fois dans `main.ts`** (`await createSession(...)`, cf. `snippets/main.ts`), **lue partout par `useSession()`** de `@data-fair/lib-vue/session.js`.
- **Le visiteur est souvent anonyme** (portail public, lien partagé, capture). Utiliser `useSession()`, dont `session.user.value` vaut `undefined` sans connexion ; jamais `useSessionAuthenticated()` dans une visu, il lève une erreur sans utilisateur.
- Les valeurs utiles sont des `computed` : `session.user.value` (`id`, `name`, `adminMode` pour un super-administrateur), `session.account.value` (le compte actif : `{ type: 'user' | 'organization', id, name, department? }`), `session.accountRole.value` (`admin`, `contrib`, `user`…), `session.lang.value`.
- **Droits sur un jeu de données** : lire `dataset.userPermissions`, injecté dans `window.APPLICATION` à condition d'être dans le `select` du sélecteur (cf. « window.APPLICATION » de `references/contract.md`). C'est la source à privilégier, elle reflète les permissions réelles du visiteur.
  - **Mais avec jusqu'à 60 s de retard** sur la configuration publiée : data-fair calcule `userPermissions` sur une copie du jeu mise en cache une minute (`memoizedGetFreshDataset`, `api/src/applications/utils.ts`). Sans effet pour des droits stables ; faux dès que le parcours modifie lui-même les permissions (accès accordé ou retiré) : relire alors `GET {dataset.href}` avec `cache: 'no-store'`.
- **Un lien protégé (clé d'application) ouvre en lecture tout jeu de la configuration** qui ne déclare pas `applicationKeyPermissions` : le défaut est `{ classes: ['read'] }` (`api/src/misc/utils/application-key.ts`), et ces droits **remplacent** ceux du visiteur au lieu de s'y ajouter. Un anonyme muni du lien lit donc les lignes. Pour fermer un jeu (une source de référence qu'on ne veut pas exposer), `applicationKeyPermissions: { operations: [] }` sur son entrée, de préférence en `const` dans l'élément du tableau `datasets` du schéma : data-fair applique les `const` et `default` du schéma à chaque requête.
- **Droits sur un propriétaire** (`window.APPLICATION.owner`, `dataset.owner`) : `getAccountRole(session.state, owner)`, exporté par `@data-fair/lib-vue/session.js`. Il renvoie `null` pour un anonyme, `'admin'` en mode super-administrateur ou sur son propre compte utilisateur, sinon le rôle du compte actif s'il correspond au propriétaire. Le département n'est comparé que si le compte actif en a un : un membre à la racine d'une organisation a son rôle sur tous ses départements, un membre d'un département n'a aucun rôle sur une ressource de la racine.
- **Un contrôle côté client n'est qu'un confort d'interface** (masquer un bouton d'édition). L'API refuse de toute façon ce que la session n'autorise pas : ne jamais compter sur lui pour protéger quoi que ce soit.
- Changer de compte, de langue ou de mode sombre **recharge le document** (`lib-vue/session.ts`, `watch` sur `account`, `lang` et `dark`) : inutile de surveiller ces valeurs avec un `watch`, elles ne changent pas pendant la vie de la page. Le thème est à part : `switchTheme` recharge aussi, mais en thème `system` un changement de préférence du système (`prefers-color-scheme`, `forced-colors`) met à jour `session.site` (couleurs, `dark`) **sans** rechargement.
- Le rafraîchissement du jeton (`keepalive`, toutes les 10 minutes) ne tourne que dans une fenêtre de premier niveau, pas dans une iframe ni pendant une capture : une application embarquée compte sur la page qui l'embarque.
- Connexion : `session.login()` redirige la fenêtre de premier niveau (le portail, pas l'iframe) vers simple-directory, puis revient sur cette page ; en lien, `session.loginUrl()` avec `target="_top"`.

## Sécurité : les identifiants ne quittent pas data-fair

Le navigateur protège déjà l'essentiel (les cookies de session ne partent pas vers une autre origine), mais l'application manipule aussi des URLs venues de sa configuration (fond de carte, image, lien, source externe) et une clé d'accès.

- **L'`accessKey` ne va qu'aux vues data-fair** embarquées par `<d-frame>` (cf. `snippets/access-key.ts`), jamais dans une URL tirée de la configuration ni vers un service tiers.
- **Décider qu'une URL est « chez data-fair » par l'origine analysée**, jamais par un préfixe ou un `replace` de chaîne : `new URL(u, location.href).origin === new URL(window.APPLICATION.apiUrl).origin`. `https://exemple.fr.evil.com` et `https://exemple.fr@evil.com` passent un `startsWith('https://exemple.fr')`.
- **Pas d'en-tête d'authentification ajouté à la main** (`x-apiKey`, `Authorization`) : une clé d'API n'a rien à faire dans le code d'une application, qui est servi à tous les visiteurs.

## Performances

- Débouncer les appels API (`useDebounce` de `@vueuse/core`).
- Utiliser `useFetch` qui gère AbortController (annulation auto des requêtes obsolètes).
- Ne pas faire d'appels HTTP dans les handlers d'événements bruts ; encapsuler dans des fonctions ou composables.

**Exemple `useDebounce`** (params API calculés à partir de filtres utilisateur) :

```ts
import { useDebounce } from '@vueuse/core'
import { computed } from 'vue'
import { filters2params } from '@data-fair/lib-utils/filters/index.js'

const baseParams = useDebounce(
  computed(() => {
    const params: Record<string, any> = { ...conceptFilters }
    if (staticFilters.length) {
      Object.assign(params, filters2params(staticFilters)) // params REST, plus de `qs`
    }
    return params
  }),
  500 // ms — évite de spammer l'API quand l'utilisateur change plusieurs filtres rapidement
)
```

## Accessibilité (RGAA)

**Référence complète : `references/accessibility-rgaa.md`.** À lire dès qu'on touche au rendu d'une visualisation ou à `index.html`.

Les applications sont majoritairement embarquées dans des portails du secteur public soumis au RGAA 4.1, et une brique non conforme rend non conformes **toutes** les visualisations qui l'utilisent.

Le point à comprendre : le document servi à `/data-fair/app/<id>` est une **page web autonome**. Il n'hérite ni de la langue, ni du `<main>`, ni des titres de la page porteuse. Une visualisation qui rend dans un `<canvas>` sans alternative a un arbre d'accessibilité **vide** — un lecteur d'écran ne restitue rien, et aucun réglage de couleur n'y change quoi que ce soit.

Les points clés :

| Point | Critères |
|---|---|
| `<!DOCTYPE html>` obligatoire en première ligne d'`index.html` | 8.1 |
| Landmark `<main>` unique (`<v-main>` dans `App.vue` + `<div id="app">`, ou `<main id="app">` sans Vuetify) — jamais de `<main>` imbriqués | 9.2, 12.6 |
| Nom accessible + tableau de données équivalent pour tout canvas ou svg porteur d'information | 1.1, 1.6, 4.8, 4.9 |
| Visualisation atteignable et opérable au clavier, infobulles masquables par Échap | 7.1, 7.3, 10.13, 12.11 |
| Texte du graphique agrandissable à 200 % — le texte rasterisé d'un canvas ne l'est pas | 10.4 |
| Séries distinguables autrement que par la couleur, ratios ≥ 3:1 — y compris dans les palettes par défaut du schéma de config | 3.1, 3.3 |
| Pas de variante `tonal` sur les puces et boutons colorés par la donnée (texte de la teinte sur fond pâle : contraste insuffisant) — `outlined` ou fond plein | 3.2 |

Un rendu **SVG** satisfait gratuitement le critère 10.4 et se rend accessible sur place, contrairement à un canvas. À prendre en compte au moment de choisir une bibliothèque de graphiques.

## Internationalisation

Pour rendre une visualisation réellement bilingue, reprendre le pattern des services plutôt que d'inventer un mécanisme.

**Un bloc `<i18n>` par composant**, pas de dossier `locales/` central :

```vue
<i18n lang="yaml">
en:
  noResult: No result
fr:
  noResult: Aucun résultat
</i18n>
```

Position du bloc (après `<template>`, avant `<script>`) et ordre des langues (`en` puis `fr`) : skill `data-fair-ui`.

puis `const { t } = useI18n()` dans le `<script setup>` (la portée locale est automatiquement déduite dès qu'un bloc `<i18n>` est présent).

- **Activer le plugin de compilation** dans `vite.config.ts` : `import VueI18nPlugin from '@intlify/unplugin-vue-i18n/vite'`, puis `VueI18nPlugin()` dans `plugins`. Sans lui les blocs `<i18n>` ne sont pas compilés. Plusieurs applications l'ont déjà installé sans s'en servir — vérifier avant de l'ajouter.
- **Dates et durées** : `createLocaleDayjs(session.lang.value)` puis `useLocaleDayjs()`, cf. `snippets/locale-dayjs.ts`.
- **Nombres et pourcentages** : `n()` avec un format nommé, ou `toLocaleString(locale)` sans option pour un nombre simple ; jamais `toLocaleString()` sans locale, voir ci-dessous.
- **Ne pas porter l'i18n du catalogue dans `index.html`** (un seul `<title>`, une seule `<meta name="description">`) : elle passera par registry, qui porte `title` et `description` en objets `{ en, fr }`.
- **Casse des libellés** : la règle de majuscule initiale s'applique à toutes les chaînes visibles, traduites ou en dur — voir « Libellés : majuscule initiale, casse de phrase » de `references/config-schema.md` dans la section VJSF.

### Nombres et pourcentages : `n()`, jamais `toLocaleString()` nu

`n()` est à `t()` ce que les nombres sont aux messages : même origine (`useI18n()`, ou `$n` dans un
template), même locale — celle de l'instance i18n, que `main.ts` a câblée sur `session.lang`. Aucun
point d'usage n'a donc à connaître la langue. En revanche **`d()` ne sert pas ici** : les dates et
les durées passent par dayjs (`createLocaleDayjs` / `useLocaleDayjs`, cf. `snippets/locale-dayjs.ts`),
qui couvre le formatage relatif et l'arithmétique que `Intl.DateTimeFormat` ne donne pas.

```ts
const { t, n } = useI18n()
n(31546)                       // « 31 546 » en fr, « 31,546 » en en
n(part / total, 'percent')     // « 45,6 % » en fr, « 45.6% » en en
```

**⚠️ `toLocaleString()` et `toFixed()` appelés sans argument sont un défaut fréquent**,
et le plus silencieux : ils passent la revue, passent les tests, et ne se voient qu'à l'écran.

- `valeur.toLocaleString()` sans locale suit **`navigator.language`**, pas `session.lang`. Le
  développeur, le testeur et la CI ont tous un navigateur français : le bug n'apparaît que chez
  l'utilisateur dont le navigateur est en anglais, dans une interface française.
- `(part * 100 / total).toFixed(2) + '%'` produit **toujours** un point décimal et **jamais** l'espace
  insécable que le français impose avant le signe pourcent, quelle que soit la langue.

Les deux peuvent cohabiter dans une même infobulle : `31,546` suivi de `45.66%`, en français.

**Ce qu'il y a à déclarer, et ce qu'il n'y a pas à déclarer.** `Intl` fait déjà l'essentiel :

| Besoin | Déclaration |
|---|---|
| Nombre simple, **groupé par trois** | Un format nommé `decimal`, ou `valeur.toLocaleString(locale)` **sans option** — jamais `n(v)` nu ni `n(v, { options })`, voir « Coût » ci-dessous. `useGrouping` vaut déjà `auto` : `31 546` (espace fine insécable U+202F en français) |
| Décimales d'un nombre simple | Dans le format nommé (`maximumFractionDigits`), trois par défaut |
| **Pourcentage** | **Nécessaire** : `style: 'percent'` seul rend `maximumFractionDigits: 0`, donc `46 %` au lieu de `45,7 %` |
| Petit entier interpolé dans un message (`{n} véhicules`, une vitesse, une durée en `s` / `min` / `h`) | **Rien** : sans séparateur de milliers ni décimale, la valeur brute s'affiche à l'identique dans toutes les langues ; `n()` n'apporte rien. Formater dès que la valeur peut dépasser 999 ou porter une décimale |

D'où quelques entrées seulement, posées **directement dans `createI18n`** — pas de module utilitaire,
il n'y a rien à partager entre fichiers :

```ts
// les options sont indépendantes de la locale : Intl en déduit les séparateurs, la
// marque décimale et l'espace que le français met avant le signe pourcent, donc le
// même jeu est enregistré pour toutes les langues
const numberFormats = {
  decimal: { maximumFractionDigits: 2 },
  percent: { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 },
  percentPrecise: { style: 'percent', minimumFractionDigits: 2, maximumFractionDigits: 2 }
} as const
const i18n = createI18n({
  legacy: false,
  locale: session.lang.value,
  fallbackLocale: 'en',
  numberFormats: { fr: numberFormats, en: numberFormats }
})
```

**Coût : seule la clé nommée est mémoïsée.** vue-i18n ne met en cache que le formatter d'un format
nommé ; `n(v)` nu et `n(v, { maximumFractionDigits: 2 })` construisent un `Intl.NumberFormat` à
chaque appel — 40× plus lent (42 k contre 1 300 k appels/s mesurés), ce qui se voit dans une boucle de
rendu SVG. Donc `n(v, 'decimal')`, `n(count, 'integer')` si un format à zéro décimale est déclaré, ou
`v.toLocaleString(locale)` sans second argument (le plus rapide, la locale ne coûte rien). Une valeur
de colonne d'un jeu de données passe par `formatFieldValue` (section « Formatage des valeurs » de `references/data-fetching.md`), qui
fait déjà ce choix.

### ⚠️ Un bloc `<i18n>` local casse `n(v, 'percent')` — prendre `n` en portée globale

Un composant qui porte son propre bloc `<i18n>` passe en **portée locale**. `n(v, 'percentPrecise')`
y cherche alors le format dans les `numberFormats` **du bloc local**, qui n'en déclare aucun. La
valeur finit correcte, par la chaîne de repli, mais chaque appel émet quatre avertissements :

```
[intlify] Not found 'percentPrecise' key in 'fr' locale messages.
[intlify] Fall back to number format 'percentPrecise' key with 'en' locale.
[intlify] Not found 'percentPrecise' key in 'en' locale messages.
[intlify] Fall back to number format 'percentPrecise' with root locale.
```

Le rendu étant juste, rien n'échoue : les tests passent, la revue passe, et la console de dev est
noyée — un tooltip qui suit la souris en produit des centaines. C'est le pendant exact du piège
`toLocaleString()` : silencieux parce que la sortie est bonne.

**Correctif** — sortir `n` de la portée locale, en laissant `t` dessus :

```ts
const { t } = useI18n()                        // messages du bloc <i18n> local
const { n } = useI18n({ useScope: 'global' })  // numberFormats de createI18n
```

Deux appels à `useI18n()` dans le même `setup()` sont légitimes (vérifié par des tests e2e qui
assertent un rendu français sous `navigator.language = en-US`, sans plus un seul `[intlify]` dans la
console). Ne **pas** tenter de
déclarer les `numberFormats` dans le bloc `<i18n>` du SFC : `@intlify/unplugin-vue-i18n` compile son
contenu en `messages`, pas en formats.

**Test de non-régression** : asserter zéro `console.warn` `[intlify]` pendant le scénario qui affiche
un pourcentage. C'est la seule façon de distinguer « la portée est correcte » de « le repli sauve les
meubles ».

Points de détail qui comptent :

- **Passer un ratio, pas un pourcentage.** `style: 'percent'` multiplie par 100 lui-même et pose le
  signe. C'est ce qui évite d'avoir à connaître la règle typographique de chaque langue : `45,66 %`
  avec une espace insécable (U+00A0) en français, `45.66%` sans espace en anglais.
- **Garder le dénominateur derrière un test** : `total ? part / total : 0`, sinon un total nul rend
  `NaN %`.
- **Le `%` sort des messages i18n.** `ofTotal: "{pct} du total"`, pas `"{pct}% du total"` : le signe
  et son espace viennent du format.
- **Un composable ne peut pas appeler `useI18n()`.** Lui injecter les formateurs depuis le composant
  plutôt que de le laisser produire du texte visible lui-même.
- `toLocaleString(session.lang.value)` **marche aussi**, mais oblige à faire circuler la langue
  jusqu'à chaque appel — exactement ce qu'on cherche à éviter — et à répéter les options du
  pourcentage à chaque endroit. Préférer `n()`.

**Test de non-régression** : asserter que `navigator.language` vaut bien `en-US` dans le test, et que
la sortie est française — c'est la seule façon de distinguer un formatage correct d'un formatage qui
marche par coïncidence sur la machine du développeur.

## Conventions d'interface

Les règles communes sont dans le skill **`data-fair-ui`** (variantes sans `tonal`, couleurs du thème, typographie MD3, espacements, points de rupture de `useDisplay()`, barre d'actions qui passe à la ligne, confirmations en `v-menu`). Points propres aux applications :

- **Pas de hauteur fixe** (en px ou en %), ni de hauteur calculée par un observateur maison : les hauteurs suivent le contenu. Seule exception, le choix d'une app à hauteur fixe (`h-screen` sur `<v-main>`, défilement interne en flex), qui suit l'écran sans calcul.
- **Taille de texte réglable dans la configuration** (curseur 0-9) : traduite en classe typographique par une table, pas en px. Ces classes fixent aussi la graisse : un texte en gras qui en porte une prend `font-weight-bold` en plus.
- **Couleur personnalisée choisie dans la configuration** : seul cas où un `style` en ligne reste justifié pour une couleur, éclaircie en thème sombre (`adjustForDark` d'app-catalog : luminosité HSL < 0,6 relevée). Dans un schéma, la couleur par défaut d'un texte est donc « Couleur du texte », jamais un `#222222` : enregistré dans chaque configuration, il devient illisible en thème sombre.
- **Gras visuel : une classe, pas `<strong>`.** Une option « Texte en gras » est un choix de mise en forme : `font-weight-bold` sur l'élément, sans dédoubler un élément en paire `<strong>` / `<span>` selon l'option.
- **`useDisplay()` mesure l'iframe, pas l'écran** : c'est la bonne mesure, une visualisation embarquée dans une demi-colonne de portail est étroite sur un grand écran. Quand la mise en page dépend de la largeur d'un élément et non de la fenêtre, le mesurer (`useElementSize`).
- **`tonal` dans une configuration** : une application peut encore proposer la variante en option, mais jamais comme valeur par défaut d'un schéma, et jamais sur une puce colorée par la donnée (`references/accessibility-rgaa.md`).

## États de chargement et d'erreur (UX)

Chargement, liste vide et erreur suivent le skill **`data-fair-ui`** (squelette ou barre de progression, `df-layout-empty-state`, `df-layout-fetch-error`). Propre aux applications : une configuration incomplète ou invalide affiche un `v-empty-state` qui dit quoi choisir, jamais une erreur ni un écran vide.
