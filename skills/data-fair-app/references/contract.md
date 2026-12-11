# Contrat DataFair

## window.APPLICATION

Dans `index.html`, `%APPLICATION%` est remplacé par DataFair au runtime.
Le code lit `window.APPLICATION` (typé dans `src/types.d.ts`).

> **⚠️ Le placeholder vit dans l'affectation, et nulle part ailleurs** : DataFair (depuis 6.18.0) et le dev-server substituent la même chose, l'affectation `window.APPLICATION = %APPLICATION%` (`/window\.APPLICATION\s*=\s*%APPLICATION%/g`, `api/src/applications/proxy.ts`), jamais le placeholder nu : un `%APPLICATION%` cité ailleurs (commentaire, chaîne) reste tel quel. Écrire le placeholder **exactement une fois**, dans cette affectation.

**Structure** :

```ts
window.APPLICATION = {
  id, slug, title, owner,
  href: string,            // API URL de l'application
  exposedUrl: string,      // URL publique du proxy (utilisé pour l'accessKey)
  apiUrl: string,          // e.g. https://.../api/v1
  wsUrl: string,           // WebSocket URL
  captureUrl: string,      // URL du service de capture (screenshots / print)
  applicationKey?: string, // présent uniquement si l'app est accédée avec une clé
  configuration: {
    datasets: [{            // tableau des datasets configurés
      id, href, title, slug,
      finalizedAt: string,
      schema: Field[],      // schema COMPLET avec concepts, labels, etc.
      userPermissions: string[]
    }],
    // ... config spécifique à l'app (chart, layers, metrics, etc.)
  },
  baseApp: { id, url, meta }
}
```

**Important** : les datasets et leurs schemas sont dans `window.APPLICATION.configuration.datasets` (tableau). Les métadonnées sont **déjà injectées** par DataFair — inutile de les fetcher via API — mais seulement celles que le sélecteur demande : DataFair rafraîchit les clés stockées dans l'entrée, `finalizedAt`, `slug`, et le `select` du `getItems.url` de `datasets` (`refreshConfigDatasetsRefs`). Une app qui lit `dataset.schema`, `isRest` ou `userPermissions` doit donc les mettre dans ce `select`. Le dev-server reproduit la même règle à partir du `config-schema.json` local. L'app accède aux données via le `href` du dataset.

## .dev-config.json — configuration courante de dev

`df-dev-server` lit `.dev-config.json` à la racine du projet et injecte son contenu dans `window.APPLICATION.configuration` via `%APPLICATION%`. C'est l'équivalent dev de la config injectée par DataFair en production.

> **Règle** : quand l'utilisateur dit « la configuration », lire `.dev-config.json`. Le fichier est aussi disponible pour tout contexte de configuration — le lire si on a besoin de plus de contexte, même sans demande explicite.

> **État local, jamais commité.** Le fichier n'est pas obligatoire : `df-dev-server` démarre sans (la configuration injectée vaut alors `{}`) et le crée à la première sauvegarde depuis son UI. Il appartient au développeur, pas au dépôt — c'est déjà ainsi que le dépôt `dev-server` lui-même le traite. En reprise, `git rm --cached .dev-config.json` : la ligne de `.gitignore` seule n'a aucun effet sur un fichier déjà suivi.

> **Données jetables.** `.dev-config.json` et `.dev-attachments/` sont un brouillon de travail : l'agent les modifie, les remplace ou les supprime librement (repro, démo, test d'une option), sans copie de sauvegarde ni restauration de la version précédente, et sans le signaler comme un point en suspens.

> **Amorçage d'un clone neuf** : ne pas chercher à écrire une configuration à la main. L'UI du dev-server sait **copier une configuration d'une application réelle** hébergée sur le data-fair distant (elle liste les applications de même version mineure). C'est le chemin prévu, et il ne demande rien de commité.

> **Portabilité** : depuis `@data-fair/dev-server` 2.5.0, la configuration est stockée avec ses URLs distantes (`https://koumoul.com/...`) et les origines sont réécrites vers le proxy local **à l'injection**, plus au stockage. Un `.dev-config.json` ne contient donc aucun `localhost` ni aucun port : il s'échange entre développeurs et survit à un `df-dev-env --force`. Si on en croise un qui porte encore `http://localhost:5888/...`, il fonctionne — une réécriture de transition le rattrape sur les chemins proxifiés — mais il date d'avant 2.5.0.

## Le data-fair distant du dev-server

`df-dev-server` relaie `/data-fair` vers `DATAFAIR_URL` (défaut `https://koumoul.com/data-fair`) en **vidant les cookies du navigateur** : il ne s'authentifie que par `DATAFAIR_API_KEY` (envoyée en `x-apiKey`), à poser dans le `.env` git-ignoré, dont `df-dev-env` garde les lignes qu'il n'a pas écrites. Sans clé, il est anonyme : un jeu de données privé répond 403 et l'import de configuration ne liste que les applications publiques. Avec une clé, c'est elle l'identité, pas un utilisateur : un parcours qui dépend de la session (utilisateur connecté, rôle) ne se teste pas ainsi.

`DATAFAIR_OWNER_TYPE` / `DATAFAIR_OWNER_ID` (le propriétaire simulé, par défaut une organisation de production) sont propres à chaque instance : les changer en même temps que `DATAFAIR_URL`, sinon les identifiants du propriétaire ne correspondent à rien sur l'autre instance.

## AccessKey

L'accessKey est extraite de l'`exposedUrl` quand l'app est accédée via un lien partagé :

```ts
const last = window.APPLICATION?.exposedUrl?.split('/').pop()
const toks = last?.split('%3A')
const accessKey = (toks?.length === 2) ? toks[0] : null
```

Elle doit être propagée aux embeds d-frame pour maintenir les droits d'accès.

> **Note** : `accessKey` et `d-frame` ne sont pertinents que si votre application intègre d'autres vues DataFair (tableaux, cartes, formulaires) via `<d-frame>`. Pour une **visu simple** (graphique, indicateur, etc.) qui n'embarque pas d'autres apps, l'`accessKey` n'a pas besoin d'être extrait ni propagé. Dans ce cas, le `createConfig` peut omettre `accessKey` et `dFrameAdapter`.

## Fichiers publics obligatoires

- `public/config-schema.json` : le schéma de configuration lui-même, écrit à la main — DataFair le fetch pour construire le formulaire de config. **Ne jamais renommer ni déplacer**.
- `public/favicon.svg` : le « K » Koumoul, copié tel quel depuis le jeu de logos officiel (dépôt `communication`, `logos/svg/logo-square.svg`) — une seule source à maintenir pour tout le parc. Vectoriel, ~1 ko, net à toutes les tailles. **Ne pas embarquer de `favicon.ico`** : le conteneur ICO ne sert qu'à empaqueter plusieurs tailles, et celui que traînent les vieilles applications pèse 159 ko pour une unique image 196×196, publiée pour rien. Le `<link rel="icon">` de l'`index.html` est obligatoire : sans lui le navigateur retombe sur `/favicon.ico`, qui n'existe plus.
- `public/thumbnail.png` : Miniature pour la galerie d'applications. C'est la **présence du fichier à la racine** qui compte, et elle seule : `baseApp.image` est calculé en dur — `baseApp.url + 'thumbnail.png'` (`base-applications/operations.ts`). La meta `thumbnail` n'a aucun consommateur, ne pas la déclarer. `%PUBLIC_URL%` n'est substitué par aucun outil, ne pas l'utiliser non plus.

## index.html — document complet

```html
<!DOCTYPE html>
<html><!-- no lang: set by the data-fair proxy -->
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <link rel="icon" href="/favicon.svg" type="image/svg+xml">

    <style>@layer vuetify-core, vuetify-components, vuetify-overrides, vuetify-utilities, vuetify-final;</style>
    <link href="/simple-directory/api/sites/_theme.css" rel="stylesheet">
    <script src="/simple-directory/api/sites/_public.js"></script>

    <title>Charts</title><!-- template name: the proxy replaces it with the application title -->

    <!-- data-fair contract, read at runtime -->
    <meta name="df:vjsf" content="3">
    <meta name="df:filter-concepts" content="true">
    <meta name="df:sync-config" content="true">
    <meta name="df:sync-state" content="true">
    <meta name="df:overflow" content="false">

    <!-- catalog, read on import (will move to registry) -->
    <meta name="application-name" content="app-charts">
    <meta name="description" content="A simple charts application for data-fair.">

    <script>window.APPLICATION=%APPLICATION%;</script>
  </head>
  <body>
    <div id="app" style="height:100vh"></div>
  </body>
</html>
```

Ces points du squelette ne se devinent pas :

- **`<!DOCTYPE html>` obligatoire en première ligne** (critère RGAA 8.1). Il garantit le mode de rendu standard du navigateur (évite le mode Quirks) et doit figurer tout en haut avant tout commentaire ou balise.
- **Pas d'attribut `lang` sur `<html>`.** Le proxy filtre l'attribut déclaré puis le repose depuis la locale de la requête (`api/src/applications/proxy.ts`). Conserver le commentaire : sans lui, un agent qui régénère le fichier remettra `lang="fr"`, que tous les linters HTML réclament. **Limite connue** : le `lang` du document et la locale de l'interface sont résolus indépendamment et peuvent diverger — voir `references/accessibility-rgaa.md`. Rien à corriger côté application.
- **`<meta charset>` en premier**, dans les 1024 premiers octets — un bloc de commentaire placé avant suffit à le repousser et à casser la validation.
- **Un seul `<title>` et une seule `<meta name="description">`.** Les dupliquer avec un attribut `lang` pour porter l'i18n est invalide en HTML et produit deux erreurs W3C. L'i18n du catalogue passera par registry, qui porte `title` et `description` en objets `{ en, fr }`.
- **Le `<link>` vers `_theme.css` et la déclaration `@layer`.** `/simple-directory/api/sites/_theme.css` apporte ce que `vuetifySessionOptions` ne calcule pas : les variantes de couleurs **texte à contraste corrigé** (`.text-primary`, `.text-secondary`, ... en `!important`, distinctes des couleurs brutes du thème), les couleurs de `a.simple-link` selon le thème et le fond, les `@font-face` du site et une règle `@media print`. **Écrire la référence exactement ainsi** — root-relative, sans hash ni query : le proxy data-fair la reconnaît et la réécrit, vers l'URL hashée et immuable du site par défaut, vers l'URL non hashée portant les paramètres `_t_*` quand l'application est ouverte avec une surcharge locale des couleurs (voir « Surcharge locale des couleurs (`_t_*`) »). Un chemin absolu, déjà hashé ou autrement modifié n'est pas reconnu : l'application perd le cache immuable et ne suit plus les surcharges. La déclaration `@layer` vient avant tout style parce que Vuetify 4 livre son CSS dans des couches en cascade (`vuetify-core`, `vuetify-components`, `vuetify-final`...) : avec `@layer`, la priorité est fixée par l'**ordre de première déclaration des noms**, pas par l'ordre des règles. Sans cette ligne, cet ordre dépend du chunk CSS qui se charge en premier — instable entre le dev et le build à cause du code splitting, donc une surcharge qui fonctionne en local peut cesser de fonctionner en production. La déclarer en tête épingle l'ordre et ouvre `vuetify-overrides` / `vuetify-utilities` comme emplacements pour vos propres styles. `_theme.css`, lui, est volontairement hors couche : du CSS non layered l'emporte sur tout CSS layered, quel que soit l'ordre.
- **Le `<script>` vers `_public.js`.** `/simple-directory/api/sites/_public.js` pose `window.__PUBLIC_SITE_INFO`, que la session lit sans requête. Sans lui, `createSession({ siteInfo: true })` retombe sur `refreshSiteInfo`, que la lib marque comme déprécié, et paie un fetch bloquant avant le premier rendu. C'est un `<script>` classique dans le `<head>`, donc exécuté avant le module `main.ts`, qui est différé : le global est garanti posé au moment où `createSession` le teste. Même règle d'écriture que `_theme.css`, pour la même réécriture par le proxy.
- **Le `<link rel="icon">` vers `/favicon.svg`.** Il doit être déclaré explicitement : sans lui le navigateur demande `/favicon.ico`, qui n'est plus livré. Chemin root-relative, réécrit par Vite en `base + favicon.svg` au build (pas en dev).
- **`<div id="app">` avec `<v-main>` (ou `<main id="app">` sans Vuetify)** : Dans une application Vuetify standard, le composant `<v-main>` dans `App.vue` rend déjà nativement un élément `<main class="v-main">` dans le DOM. Si `index.html` utilisait `<main id="app">`, le DOM contiendrait deux balises `<main>` imbriquées, ce qui est invalide (violation `landmark-main-is-top-level` / `landmark-no-duplicate-main`). Si l'application utilise `<v-main>`, `index.html` doit donc avoir `<div id="app">`. Si l'application n'utilise pas Vuetify ou pas de `<v-main>`, alors `index.html` doit porter `<main id="app">` pour fournir le repère principal requis (RGAA 9.2, 12.6).

### `<title>` et `meta name="title"` : deux choses différentes

`<title>` est le titre du document au sens HTML — mais dans une brique DataFair il ne sert **pas** de titre à l'utilisateur final, le proxy le réécrivant (cf. plus bas). `meta name="title"` est le libellé du modèle au catalogue DataFair.

Les deux alimentent `meta.title`, mais **`meta name="title"` écrase la valeur issue de l'élément** : `meta.title` est posé depuis `<title>` puis réécrit par la boucle sur les métas, `title` étant aussi une clé de `metasByName` (`base-applications/service.ts`). Une brique qui déclare les deux n'utilise donc pas son `<title>` comme métadonnée.

**Convention retenue** : on abandonne `meta name="title"`. `<title>` porte le nom anglais du modèle (`Charts`, `Dashboards`, `Treemap`).

Ce `<title>` n'a qu'un rôle : **libellé du modèle au catalogue DataFair**. Comme `lang`, il est réécrit par le proxy, qui le remplace par le titre de l'application servie (`api/src/applications/proxy.ts`) — et l'insère si la brique n'en déclare pas. Une visualisation « Graphiques divers » sert donc un document intitulé « Graphiques divers », et non plus `data-fair-charts` : c'est ce que lisent l'onglet du navigateur, l'historique, les favoris et les technologies d'assistance quand l'application est ouverte seule plutôt qu'embarquée dans un portail (WCAG 2.4.2 / RGAA 8.6).

Le catalogue n'est pas affecté par cette réécriture : les métadonnées de brique sont lues sur l'`index.html` récupéré **directement** à l'URL de la brique (`base-applications/service.ts`), jamais à travers le proxy. Rien à faire côté application : pas de `document.title` à écrire, et le `<title>` du dépôt reste le nom anglais du modèle.

### `application-name` : la clé d'identité, pas un libellé

```
nom du dépôt  =  package.json name (hors scope)  =  meta application-name
     app-charts        @data-fair/app-charts             app-charts
```

Format `[a-z0-9-]` : sans accent, sans espace, sans majuscule — **convention pour les nouvelles briques, pas une validation**. Le schéma `BaseApp` de data-fair déclare `applicationName: { type: 'string' }`, sans `pattern` (`api/types/base-app/schema.js`) : une valeur hors format est acceptée, importée et fonctionne. Beaucoup de briques anciennes portent un libellé humain (`Diagramme de Sankey`, `Bar chart race`). Ne pas lire un `application-name` non conforme comme un bug à corriger : la seule propriété qui compte réellement est la **stabilité** de la valeur d'une version à l'autre.

C'est la **clé d'identité de la brique entre ses versions**. Elle permet à DataFair de reconnaître `app-charts@1.2` et `app-charts@1.3` comme un même modèle et de proposer la montée de version — filtre `?applicationName=`, qui matche `applicationName` ou `meta.application-name` (`base-applications/router.ts`). Champ requis du schéma `BaseApp`, et seule porte d'entrée à l'import si l'application n'expose pas de `config-schema.json`.

C'est aussi ce qui rend un renommage possible. Le nom du dépôt est invisible pour DataFair, qui ne voit qu'une URL de brique : le renommer n'a aucun effet. Renommer le paquet npm change l'URL, donc l'identifiant de la brique (`id: slug(app.url)`) — DataFair enregistre une **nouvelle** brique, l'ancienne subsiste et les applications existantes continuent de fonctionner. `application-name` inchangée relie les deux.

> **Règle de modification** : à la création, les trois noms alignés sont une contrainte. Sur une application existante, **n'en modifier aucun des trois** — c'est une décision humaine, jamais un effet de bord d'une migration. Réaligner une brique déjà enregistrée exige de patcher aussi l'`applicationName` **stocké** de toutes ses versions, sinon la correspondance des versions est perdue. Cela vaut **y compris quand la valeur n'est pas au format** ci-dessus : une réécriture complète de l'application, même avec rupture de configuration assumée, ne rebaptise pas la brique — sinon les visualisations déjà configurées perdent le lien avec leurs versions. Le seul cas où la valeur est encore libre est celui d'une brique **jamais importée dans aucune instance data-fair**.

### Métas à ne pas déclarer

| Méta | Raison |
|---|---|
| `keywords` | extraite dans `baseApp.meta.keywords`, jamais relue. Aucun consommateur dans data-fair, portals, registry, capture, frame ni lib. Absente du type `BaseApp` |
| `thumbnail` | aucun consommateur, `baseApp.image` est calculé en dur (cf. fichiers publics obligatoires) |
| `vocabulary-accept`, `vocabulary-require` | zéro occurrence, tous dépôts confondus. Les filtres sur jeux de données sont déduits de `config-schema.json` et stockés dans `datasetsFilters` |
| `version` | `baseApp.version` est déduit du segment de version de l'URL de la brique, ou saisi en administration. Attention, ce repli est cassé pour les URL jsdelivr : `.../app-charts@1.3/dist/` donne `"dist"`. Registry fournira la version depuis le paquet npm |
| `title` | abandonnée, cf. ci-dessus |
| `x-capture` | déprécié, cf. section capture |
| `{VERSION}` | artefact de build, cf. ci-dessous |

| Meta tag | Rôle |
|---|---|
| `df:vjsf` | Version de VJSF du schéma de config. Seule la valeur `"3"` est reconnue (sinon mode compat VJSF 2). Obligatoire pour les nouveaux projets. |
| `df:filter-concepts` | Active les filtres par concepts partagés avec d'autres vues DataFair. |
| `df:sync-config` | Active le rechargement à chaud de la configuration en mode draft (`postMessage` de type `set-config`). |
| `df:sync-state` | Active la synchronisation de l'état de l'application avec son parent (portail, dashboard, capture d'écran). DataFair injecte alors les shims `v-iframe-compat` / `d-frame-content`. |
| `df:overflow` | Déclare que la visu peut grandir au-delà de la hauteur du conteneur (tableau de bord qui s'allonge). Lu par les parents (dashboard, portail, service) pour décider si l'iframe peut fluer. Le redimensionnement **moderne** est géré nativement par d-frame : côté enfant via `data-iframe-height` sur la racine, côté parent via `resize="auto"` sur `<d-frame>`. `iframe-resizer` n'est plus utilisé que sur le chemin **legacy** sans `?d-frame=true`. `"true"` pour une visu qui s'allonge, `"false"` pour une visu à hauteur fixe. |

> **⚠️ `df:sync-state` : toujours la déclarer explicitement.** Le proxy teste `=== "true"` (`api/src/applications/proxy.ts`), tandis que le dialogue de capture du backoffice teste « présente **et** `!== "false"` » (`ui/src/components/application/application-capture-dialog.vue`). Omettre la balise et la mettre à `"false"` ne sont donc pas équivalents partout.

> **Attention à ne pas confondre** : `df:sync-config` concerne la **configuration** (hot reload draft), tandis que `df:sync-state` concerne l'**état runtime** de l'application (params URL, sélection, etc.). Pour une app embarquée dans un dashboard ou un portail, les deux sont généralement nécessaires.

> **Note sur les filtres par concepts** : le nom canonique reconnu par DataFair est `df:filter-concepts` (vérifié dans `api/src/applications/service.ts`). Certaines apps récentes utilisent à tort `df:concept-filters` (erreur historique de documentation, zéro occurrence dans le code). Pour les **nouveaux projets**, utilisez impérativement `df:filter-concepts`. Lors d'une migration ou maintenance d'app legacy, corrigez `df:concept-filters` en `df:filter-concepts`.

> **⚠️ Artefact de build `{VERSION}`** : ne jamais laisser de placeholder non substitué dans les metas de `index.html`. Une meta `<meta name="{VERSION}" content="trigger">` (nom littéral `{VERSION}`) s'est retrouvée en prod dans 32 base apps (800+ apps) — elle ne sert à rien et pollue le catalogue. Avant chaque build, vérifier qu'aucun `{...}` non substitué ne subsiste ; lors d'une migration, retirer la meta `{VERSION}` si elle est présente.

## Surcharge locale des couleurs (`_t_*`)

Une application peut être ouverte avec d'autres couleurs que celles de son site, typiquement pour s'intégrer à un site externe : `/data-fair/app/<id>?_t_primary=FFEB3B&_t_secondary=004D40` (6 chiffres hexadécimaux, `#` facultatif — encodé `%23` dans une URL). **L'application n'a rien à coder** et ne doit rien coder :

- Le proxy data-fair transmet les paramètres `_t_*` aux références `_theme.css` et `_public.js` d'`index.html` (et injecte `_public.js` s'il manque). simple-directory recalcule le thème comme son mode assisté : `on-primary`, `text-primary` à contraste corrigé (AA, AAA pour les palettes contrastées), dans les quatre palettes. Les couleurs arrivent par `_theme.css` et par `window.__PUBLIC_SITE_INFO` → `vuetifySessionOptions`, exactement comme celles du site.
- **Ne jamais implémenter de surcharge côté application** : pas de lecture des `_t_*`, pas de couleur de thème posée depuis la query ou la configuration sur l'instance Vuetify. Ce serait une seconde source de vérité, sans les corrections de contraste.
- Pour en profiter, l'application respecte le contrat thème : les deux références canoniques d'`index.html` (cf. ci-dessus) et des couleurs **lues depuis le thème** (`color="primary"`, classes `text-primary`, `theme.current.value.colors.primary`) — jamais une couleur de marque en dur.
- Les `_t_*` ne sont pas de l'état applicatif : ne pas les interpréter comme des filtres, ne pas les retirer de l'URL.
- Un `console.error` `[simple-directory] …` au chargement signale que la couleur demandée n'atteint pas le contraste requis dans une palette (typiquement `hc` en AAA). Ce n'est pas un bug de l'application : la couleur est à revoir par celui qui intègre.
- **Vues embarquées** : une application qui embarque d'autres applications (`/data-fair/app/...`) ou des vues data-fair (`/data-fair/embed/...`, servies par `serveSpa` de `@data-fair/lib-express`, qui transmet les `_t_*` de la même façon) via `<d-frame>` leur passe la surcharge avec une règle identité `_t_*` dans `sync-params` (copiée dans le `src` initial de l'enfant), ou en reportant les `_t_*` dans le `src` sans `sync-params`.
- **Limite** : en dev, Vite sert `index.html` sans proxy : la surcharge se vérifie sur une instance data-fair.

## Capture d'écran / miniatures

DataFair capture les apps (miniature de galerie et de carte, bouton « Capturer » du back-office et des portails, aperçu d'un élément de page, print PDF) via le service `capture` : Chrome headless qui charge **l'application servie nue** (`{publicUrl}/app/{id}`, sans le portail autour) et photographie **le viewport** — ce qui dépasse est coupé, la capture n'est pas un rendu pleine page.

**Référence complète : `references/capture.md`** (routes et paramètres du service, timeouts, mode gif, cache de la miniature, injection d'état, simulation par le dev-server, checklist). À lire dès qu'on touche au timing de rendu, à l'animation ou à `index.html`.

> **Tester en local** : `@data-fair/dev-server` ≥ 2.4.0 reproduit la stratégie d'attente du service — les deux contextes (vignette par défaut / capture manuelle), le format png ou gif, `df:capture-delay`, `x-capture`, les budgets du mode gif — et signale tout en `[capture]` dans la console. Sur une version antérieure la simulation anime toujours et ignore `df:capture-delay` : **mettre à jour la dépendance** avant de conclure quoi que ce soit du comportement dev. Détail et différences résiduelles dans `references/capture.md` § 8.

**Stratégie d'attente du service** (`capture/api/utils/page.ts`) :
1. Si l'app appelle `window.triggerCapture(animationSupported?)` → capture immédiate. Seul chemin rapide.
2. Sinon, après network idle : attente de `triggerCapture` pendant `df:capture-delay` **secondes** (si la méta est présente), sinon +1 s de sécurité puis capture.
3. Timeout du service en dernier recours (`screenshotTimeout`, 20 s par défaut).

| Meta / mécanisme | Rôle |
|---|---|
| `window.triggerCapture(animationSupported?)` | Fonction exposée par puppeteer, installée **avant** le `goto` donc disponible dès le premier script : `!!window.triggerCapture` est un test « suis-je dans une capture ? » fiable. L'appeler dès que la visu est **réellement rendue**. Passer `true` si l'app supporte le mode animation (gif). **Résout vers un booléen** (`animate`) : `Promise<boolean>`, à `await`. |
| `window.animateCaptureFrame()` | À définir **avant** tout appel à `triggerCapture(true)` : en mode gif le service l'appelle aussitôt, et une fonction absente fait échouer toute la capture. Avance le rendu d'un pas de 1/15 s, retourne `true` à la fin. Borner le nombre d'images (budget : 1800 images **et** 40 s d'horloge murale). |
| `<meta name="df:capture-delay" content="2">` | Après network idle, attend `triggerCapture` jusqu'à N **secondes** avant de capturer quand même. Plafonné à `screenshotTimeout` : une valeur en millisecondes (`content="1500"` sur atelier-carto) équivaut à « attendre 20 s ». Valeurs saines : 1 à 5. |
| `<meta name="x-capture" content="trigger">` | **Déprécié** (rétro-compat) : attend `triggerCapture` après network idle, jusqu'au timeout. Remplacer par `df:capture-delay` + appel explicite. |
| `df:capture-width` / `df:capture-height` | Dimensions en pixels. **Trois niveaux de défauts, deux ratios** : le service retient 800×450 si l'appelant n'envoie rien (`capture/api/routers/capture.ts`), le dialogue du back-office préremplit `meta \|\| 800×450`, les portails envoient `meta \|\| 1280×720` (`portals/.../application-capture.vue`). La **miniature par défaut de data-fair est 1050×450 (ratio 21/9) codée en dur** (`api/src/misc/utils/capture.ts`) et **ignore ces métas**. À ne déclarer que si le rendu impose un format précis. |
| `?thumbnail=true` | Ajouté à l'URL cible **uniquement pour la miniature par défaut** (requête sans autre paramètre que `updatedAt`) — pas pour une capture manuelle, qui a pourtant `triggerCapture`. Signifie « vignette », pas « contexte de capture ». |
| `app_*` | Tout paramètre de requête préfixé `app_` est dépréfixé et reporté sur l'URL cible : **seul canal d'injection d'état**. Un état absent des paramètres d'URL n'est pas capturable — le tenir dans `reactiveSearchParams`, et déclarer `df:sync-state` pour que le dialogue du back-office propose de le choisir. |

**Que masquer dans une capture ?** Le critère n'est pas « c'est cliquable » mais **« est-ce que ça porte de l'information dans une image fixe ? »**. Masquer les commandes dont l'image ne peut rien faire et qui ne disent rien de l'état : boutons lecture/pause, curseur d'animation, boutons d'export, barres d'outils, infobulles, aides « cliquez pour… ». **Garder** ce qui documente l'état capturé : barre de filtres avec ses valeurs courantes, période sélectionnée, légende, titre, unité. `app-dashboards` n'a aucun rendu spécifique à la capture, et c'est le bon choix — ses filtres affichent les valeurs qui ont produit les graphiques. Le dépouillement plus poussé se justifie surtout sous `?thumbnail=true` (vignette de galerie de 1050×450), pas sur une capture manuelle qu'un utilisateur a demandée pour illustrer un état précis. Détail dans `references/capture.md` § 6 bis.

> **⚠️ Piège de timing** : une app qui déclare `x-capture: trigger` (déprécié) sans jamais appeler `triggerCapture` (ex. appel conditionné à une ressource qui n'existe pas) fait attendre à chaque capture le **timeout complet** du service. Avec `df:capture-delay`, l'attente est bornée par ce délai (`Math.min(délai, screenshotTimeout)`, `capture/api/utils/page.ts`). Appeler `triggerCapture` de façon fiable — y compris sur résultat vide, erreur de données et configuration invalide.

> **Contenu embarqué dont l'app ne voit pas le rendu** (un `<d-frame>` vers une vue data-fair, une autre application) : l'app ne sait pas quand ce contenu est peint, et un `triggerCapture` appelé au montage photographie une zone vide. Ne l'appeler alors que sur les écrans statiques (configuration incomplète, erreur) ; pour les écrans de données, déclarer `df:capture-delay` et ne pas appeler `triggerCapture` : le service capture après l'inactivité réseau de la page, iframes comprises, puis le délai. Vérifiable avec la simulation de capture du dev-server (`[capture] network idle sans triggerCapture…`).

> **⚠️ Piège de contenu — le plus fréquent** : la miniature par défaut est une **image fixe prise à l'état initial** de l'app. Une visu qui démarre vide (animation à t=0, carte pas encore centrée, formulaire pas encore rempli) produit une vignette vide, affichée partout dans le back-office et les portails avant même l'ouverture de l'app. Utiliser le booléen retourné par `triggerCapture` : `false` = image fixe, donc se placer sur l'état **final ou représentatif** ; `true` = gif, donc repartir du début. Le dev-server ≥ 2.4.0 sait simuler le chemin png (format `png` dans son dialogue de capture) ; les versions antérieures animaient toujours et ne montraient jamais ce cas.

> **⚠️ 450 px est la plus petite hauteur à laquelle l'app est rendue en production** (1050×450). C'est la contrainte de densité de référence : vérifier la lisibilité à cette taille, avec la configuration **la plus dense** que le schéma autorise, pas seulement avec les valeurs par défaut.

> **Règle de migration** : `x-capture` est déprécié — lors de toute migration ou maintenance d'app existante, le **retirer** et le remplacer par `df:capture-delay` + un appel explicite à `window.triggerCapture()` (fiable, y compris en erreur). Une app qui garde `x-capture` sans jamais appeler `triggerCapture` fait attendre le timeout du service de capture à chaque capture backoffice (constaté sur ~100 base apps en prod, 2 600+ apps configurées).
