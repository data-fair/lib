# Fichiers de configuration racine — contenus complets

## Pièges et règles

Ces fichiers ne se devinent pas et se recopient mal : reprendre celui d'une application maintenue au hasard fait hériter de ses divergences.

> **Ce boilerplate est la cible**, inspirée des services (`data-fair`, `catalogs`, `processings`). Sur une **reprise**, migrer vers lui plutôt que d'imiter une application voisine, qui peut en diverger.

Contenus intégraux à copier : **`references/root-files.md`** (package.json et peerDependencies, husky/commitlint, `.nvmrc`, **ports de développement / `.env`**, `.zellij.kdl`, `eslint.config.js`, `tsconfig.json`, `vite.config.ts`, `playwright.config.ts`, `.gitignore`). Les pièges à connaître même sans générer de fichier :

- **Ports de développement dans un `.env` git-ignoré**, générés par `df-dev-env` : sans ça une seule application tourne à la fois. Deux oublis coûteux, tous deux silencieux — `hmr.port` non aligné sur `APP_PORT` (Vite garde un websocket sur 3000 et l'app tient deux ports), et le `dotenv --` manquant devant `zellij` (chaque pane est un process fils, les variables n'y arrivent pas). Sur une application existante encore en ports fixes, la marche à suivre est dans `references/root-files.md` § « Migrer une application existante ».
- **peerDependencies de `@data-fair/lib-vue` à déclarer explicitement** — `dayjs` est le piège courant : jamais importé directement, son absence ne se voit ni au `type-check` ni au build tant que npm l'a hissé depuis une dépendance transitive, puis casse ailleurs.
- **`build-types` avant `type-check` et `build`** sur un clone neuf : `src/config/.type/` est git-ignoré et réexporté par `src/config/index.ts` — ordonner la CI en conséquence.
- **`.nvmrc` obligatoire dès que `.zellij.kdl` existe** (version majeure seule, ex. `24`) : sans lui, chaque pane sort en `[ EXIT CODE: 127 ]` sans aucun message — l'oubli le plus facile en générant les fichiers racine d'un nouveau projet.
- **eslint : `neostandard({ ts: true })` + vue + vuetify (preset **`flat/recommended-v4`**, pas `flat/recommended` qui est celui de Vuetify 3) + `@data-fair/lib-utils/eslint/recommended.js`**, avec le contournement du double enregistrement du plugin `vue` — obligatoire dès **ESLint 9.39+** — config complète dans `references/root-files.md`.
- **Deux plafonds de version que « tout mettre à jour » ne doit pas franchir**, à revérifier avant chaque montée plutôt qu'à recopier :
  - **TypeScript reste en 6.0** (`typescript: ~6.0.x`, avec `vue-tsc` 3). `typescript-eslint` 8.72 déclare encore `typescript: ">=4.8.4 <6.1.0"`. TypeScript 7 est publié ; il sortirait de la plage supportée par le parseur.
  - **ESLint 10 est désormais possible** avec `neostandard ^0.14` (`eslint: "^9.22.0 || ^10.0.0"`) ; `eslint-plugin-vue`, `eslint-plugin-vuetify` et `@typescript-eslint/parser` acceptent tous la 10. Le plafond « ESLint 9 » ne tenait qu'à `neostandard` 0.13.

  Contrôle : `npm view neostandard peerDependencies` et `npm view typescript-eslint peerDependencies`.
- **Vuetify 4.3 alourdit le bundle principal d'environ 24 ko gzip** (mesuré sur une même application : 125,6 ko en 4.2.6, 149,8 ko en 4.3.1) : le cœur de Vuetify y importe les composables de `@vuetify/v0` (points de rupture, locale, rtl, observateurs de taille), que l'application ne peut pas éliminer. Avant de passer une application en 4.3+, comparer les tailles de `vite build` et signaler l'écart plutôt que monter à l'aveugle ; une application peut rester épinglée en `~4.2.6`. À revérifier à chaque mineure de Vuetify.
- **Déclarer `@typescript-eslint/parser`, pas le méta-paquet `typescript-eslint`.** La config nomme le parseur par sa chaîne (`parser: '@typescript-eslint/parser'`) ; le méta-paquet ne servait qu'à le hisser en transitif.
- **`@data-fair/lib-common-types` va en `devDependencies`** : il n'est consommé qu'en `import type`, donc effacé au build. En `dependencies` il gonfle l'installation de production et la surface de `npm audit --omit=dev` pour rien.
- **`vueI18n({})` sans option `include`** dans `vite.config.ts` : un `include` hérité de l'ancien plugin fait parser des SFC entiers comme du JSON et le build échoue sur `SyntaxError: Unexpected token '<'` en pointant `ui-notif.vue`.
- **Police du site cassée en dev seulement** : le dev server de Vite réécrit les URLs root-relative d'`index.html` en `base + url` → le `<link>` vers `/simple-directory/api/sites/_theme.css` part en `/app/simple-directory/…`, servi en `200 text/html` (fallback SPA de Vite), rendu en serif par défaut. Corrigé dans `@data-fair/dev-server` ≥ 2.3.4 (redirection vers son proxy `/simple-directory`) : **mettre à jour la dépendance**, pas de correctif dans l'app.
- **Husky + commitlint comme les services** : `pre-commit` → `lint` (sans `--fix`), `commit-msg` → commitlint, `pre-push` → `quality` ; config dans un fichier `commitlint.config.ts`, comme tout l'écosystème. Ne pas rejouer les e2e en CI.
- **`server.warmup.clientFiles` dans `vite.config.ts`** : `warmup: { clientFiles: ['./src/main.ts', './src/**/*.vue'] }`. Sans lui, le serveur ne transforme le graphe de modules qu'à la **première requête**, et la suite e2e court contre ce démarrage à froid. Les symptômes ne ressemblent pas à leur cause : `Execution context was destroyed, most likely because of a navigation` sur le premier `page.evaluate`, ou `Failed to fetch dynamically imported module` dès qu'un composant passe par `defineAsyncComponent`. Le réflexe — un projet Playwright « warmup » monté en `dependencies` d'`e2e` — traite le symptôme et **coûte une page de plus à chaque exécution** ; `server.warmup` traite la cause et sert aussi le développement quotidien.
- **Tests Playwright dans `tests/`**, `.spec.ts` (jamais `.test.ts`), projets `unit`/`e2e` dans un seul `playwright.config.ts` (`references/root-files.md` § « Tests »), `webServer` conditionné au projet e2e. Des specs sans `playwright.config.ts` ne tournent jamais, et rien ne le signale. Base commune des e2e dans `tests/e2e/fixtures.ts`, à partir de `snippets/e2e-fixtures.ts` (cf. « Stratégie de tests et console propre »).

### Les e2e tournent contre le serveur de développement, pas contre `dist/`

C'est la convention, et elle n'est pas gratuite. Ce qu'il achète : pas de build avant chaque exécution, les traces pointent le fichier source, et `page.route` intercepte les mêmes URL qu'en production.

Ce qu'il ne couvre pas, c'est exactement ce que le bundler change :

| Non testé en dev | Pourquoi ça peut diverger |
|---|---|
| Ordre des couches CSS | Il dépend du chunk qui se charge en premier, donc du code splitting — c'est le motif même de la déclaration `@layer` d'`index.html` |
| Découpage en chunks | `defineAsyncComponent` ne produit un chunk séparé qu'au build |
| Minification, tree-shaking | Un `import` conservé en dev peut disparaître au build |
| Réécriture des URLs d'`index.html` | Vite réécrit `/favicon.ico` en `base + favicon.ico` au build, pas en dev |

Aucune de ces divergences n'est théorique : la panne de police décrite plus haut est précisément une divergence dev/build. Un jeu de tests réduit contre `vite preview` (qui sert `dist/`) est le complément naturel — il supprime au passage toute course au démarrage à froid, `preview` ne servant que des fichiers statiques. Forme du `webServer` dans ce cas : `vite build --outDir=dist-test` puis `vite preview --outDir=dist-test`.

> **Vite 8 embarque rolldown** (`rolldown ~1.2.4` en dépendance de `vite`), plus Rollup. Conséquence visible au build : `<script src="/simple-directory/api/sites/_public.js"> in "/index.html" can't be bundled without type="module" attribute`. **Cet avertissement est normal et le script est bien conservé dans `dist/index.html`**. Ne pas le « corriger » en ajoutant `type="module"` : le script doit rester classique pour être exécuté avant le module `main.ts`, qui est différé, sans quoi `window.__PUBLIC_SITE_INFO` n'est pas posé quand `createSession` le teste.
- **Pas de `.editorconfig`** — aucun dépôt maison n'en a ; le supprimer sur une reprise, une fois `neostandard` en place.

### Stratégie de tests et console propre

- **Les tests unitaires d'abord** : la logique vit dans les utilitaires et les composables (cf. « Notes pour les agents »), c'est là qu'elle se teste, sans navigateur. Les e2e ne servent qu'aux **parcours complets** et aux **visuels**, et ne rejouent jamais ce qu'un test unitaire couvre déjà : un e2e par parcours, pas un par règle.
- **Console propre, vérifiée par chaque e2e.** Une erreur console est le symptôme le plus souvent oublié : la page s'affiche, le test passe, et l'avertissement Vue, l'échec de requête ou la portée i18n cassée restent invisibles. La fixture `consoleGuard` de `snippets/e2e-fixtures.ts` est **automatique** (`auto: true`) : elle fait échouer tout test sur une erreur ou un avertissement console, ou une exception de page, sans que le spec ait à y penser. Les specs importent donc `test` et `expect` depuis `./fixtures`, jamais depuis `@playwright/test` — un spec qui importe le `test` de Playwright échappe au garde sans rien dire.
- **Pas de contrôle console écrit à la main dans un spec** (un `page.on('console')` local, filtré sur `[intlify]` ou sur un seul scénario) : il ne couvre que ce scénario-là, et c'est précisément ce que la fixture automatique remplace.
- **Un message provoqué exprès se nomme, dans le spec qui le provoque** : `test.use({ expectedConsole: ['status of 500'] })`, une sous-chaîne par message. Jamais de filtre large (`type() === 'error'` ignoré, regex sur `Failed`), et jamais au niveau de la fixture pour toute la suite.
- **La seule exception permanente est `Unexpected token '%'`**, artefact du harnais : Vite sert `index.html` sans substituer `%APPLICATION%`, le script inline ne parse pas, et `window.APPLICATION` vient de `page.addInitScript`. Ne pas tenter de supprimer l'artefact en substituant le placeholder dans un `page.route` sur le document : Chrome considère alors le document comme servi depuis le réseau public et bloque le websocket de Vite vers `localhost` (`ERR_BLOCKED_BY_LOCAL_NETWORK_ACCESS_CHECKS`), et `server.hmr: false` ni `server.ws: false` ne retirent ce websocket du client Vite 8.
- **Appli WebGL (carte maplibre) : `GPU stall due to ReadPixels`** peut remonter plusieurs fois par test dès que le canvas se dessine. C'est un message de performance du pilote GPU logiciel de Chrome headless (SwiftShader) : ni l'application ni maplibre n'appellent `readPixels`, et aucune option de lancement de Chrome ne le fait taire. Inutile de chercher plus loin : le nommer dans `expectedConsole` des specs qui affichent la carte, avec un commentaire qui renvoie ici.
- **N'écouter que `console` et `pageerror`.** Un écouteur sur l'événement `error` de `window` reçoit aussi `ResizeObserver loop completed with undelivered notifications`, bénin, fréquent avec Vuetify et jamais affiché dans la console du navigateur : du bruit qui ferait échouer des tests sans rien signaler.


Ces fichiers ne se devinent pas et se recopient mal : reprendre celui d'une application maintenue au hasard fait hériter de ses divergences. Les pièges principaux sont résumés dans la section suivante ; ce fichier porte les contenus intégraux à copier.

> **Statut** : ce boilerplate est la **cible**, inspirée des services `data-fair` / `catalogs` / `processings`. Sur un nouveau projet, l'appliquer tel quel ; sur une reprise, migrer vers lui.

## package.json — dépendances et version

> **⚠️ Champ `version` : ne jamais modifier ni bumper la version de l'application.** Les agents ne doivent absolument jamais, en aucun cas, modifier le numéro de version dans `package.json`. La gestion des versions (semver, releases, tags git) est strictement réservée aux mainteneurs humains et aux pipelines de publication. Lors d'une création, migration ou refonte, conserver la version existante sans y toucher.

**Les peerDependencies de `@data-fair/lib-vue` doivent être déclarées explicitement.** La lib les déclare en `peerDependencies` et ne les installe donc pas :

```
@vueuse/core >=10 · dayjs 1 · ofetch 1 · reconnecting-websocket 4 · vue 3 · vue-router 4||5
```

`dayjs` est le piège courant : il n'est jamais importé directement (on passe par `createLocaleDayjs` / `useLocaleDayjs`), donc son absence ne se voit ni au `type-check` ni au build tant que npm l'a hissé depuis une dépendance transitive — puis casse ailleurs. Ne déclarer que les peers réellement utilisées (`reconnecting-websocket` et `vue-router` ne servent qu'aux apps qui font du WS ou du routage).

**Scripts** : cf. « Scripts obligatoires » du SKILL.md. Deux précisions :

- `"dev": "df-dev-env && dotenv -- zellij --layout .zellij.kdl"` **suppose que `.zellij.kdl` existe** — sans lui le script échoue. C'est la convention, pas une option. `df-dev-env` génère le `.env` au premier lancement (cf. « Ports de développement »), `dotenv --` le rend visible de tous les panes. Ni `dev-app` ni `dev-server` ne portent plus de variable en préfixe : `vite` lit le `.env` par `loadEnv`, `df-dev-server` par `dotenv`.
- `build-types` doit tourner **avant** `type-check` et `build` sur un clone neuf : `src/config/.type/` est git-ignoré et `src/config/index.ts` le réexporte. Ordonner la CI en conséquence (`build-types` → `lint` → `type-check` → `build`) — le `"build": "vite build"` nu ne le garantit pas seul.
- **Scripts de test au tiret comme les services** : `test` / `test-unit` / `test-e2e` (`playwright test --max-failures=1`, `--project=unit` / `--project=e2e`). **Le `=` est voulu** : `--project` prend plusieurs valeurs, et un filtre passé après `--project e2e` est avalé comme nom de projet (`npm run test-e2e -- 37-` cherche un projet nommé « 37- »). Une variante `test:e2e` / `test:unit` (deux-points) se remplace par la forme tiret en reprise. Pas de variante `--ui` en script : le flag se passe à la volée (`npm run test-e2e -- --ui`). `test` et `test-e2e` sont préfixés de `df-dev-env && dotenv --` (ils ont besoin d'`E2E_PORT`) ; `test-unit` ne lance pas de `webServer` et n'a besoin d'aucun port.
- **E2E contre `df-dev-server` : l'exception, pas le modèle.** Le modèle ci-dessus ne lance que Vite et mocke tout (`window.APPLICATION`, session, données) : l'e2e est hermétique et tourne au `pre-push` sans rien d'autre. Une application dont l'e2e lit la config live (`GET /config` de `df-dev-server`, alimenté par `.dev-config.json`) et interroge un vrai data-fair dépend de deux serveurs : `df-dev-server` ne sert pas l'application, il **relaie `/app/*` vers Vite** sur `APP_PORT`. Le `webServer` doit alors être un tableau qui démarre Vite **puis** `df-dev-server`, sinon la sonde `/app/` n'aboutit jamais sans `npm run dev` ouvert à côté (« Timed out waiting 60000ms from config.webServer », typiquement au `pre-push`) :

```ts
webServer: isUnitOnly
  ? undefined
  : [
      { command: 'PUBLIC_URL= npm run dev-app', url: `http://localhost:${APP_PORT}/app/`, reuseExistingServer: !process.env.CI },
      { command: 'npm run dev-server', url: `http://localhost:${DEV_SERVER_PORT}/app/`, reuseExistingServer: !process.env.CI }
    ]
```

`baseURL` pointe sur `DEV_SERVER_PORT`, et `base` doit valoir `/app/` (le `||` de `vite.config.ts`, ou `PUBLIC_URL=/app/` dans la commande tant que la config porte `??`). Un tel e2e dépend du réseau et des données de l'instance distante : en reprise, préférer le ramener au modèle mocké.

La garde console (`tests/e2e/fixtures.ts`, `snippets/e2e-fixtures.ts`) s'applique aussi à ce montage, sans les mocks ni l'exception `Unexpected token '%'` (`df-dev-server` substitue le placeholder). `page.on('console')` et `page.on('pageerror')` reçoivent les messages des **iframes** : ceux des visus tierces embarquées par la configuration de dev remontent, et se nomment dans les specs qui les chargent (`test.use({ expectedConsole: … })`, une liste exportée par la fixture). Cas rencontré sur app-dashboards : le style du tileserver de carto-stats n'est autorisé en CORS que pour `http://localhost:5888`, alors que l'e2e tourne sur `E2E_PORT`. Ne pas filtrer pour autant une erreur répétée d'une visu enfant : 500 `Avoided redundant navigation to current location` y signalaient une boucle d'écho dashboard ↔ visu, invisible sans la garde.

## Husky, commitlint et `npm run quality`

Comme les services (`data-fair`, `portals`, `catalogs`, `processings`) et les plugins, une application installe **husky + commitlint** et fait passer la qualité au push. Ne pas faire tourner les e2e en CI : le hook pre-push les a déjà lancés sur la machine du dev (cf. le commentaire `commits.yml` des services : *« husky already did it on the dev computer »*).

**devDependencies** — `husky ^9.1.7` est la seule version commune à tout l'écosystème ; pour commitlint, s'aligner sur les plugins :

```
husky ^9.1.7 · @commitlint/cli ^19.8 · @commitlint/config-conventional ^19.8
```

(Les services sont hétérogènes : `^20.5` chez catalogs/processings/portals — certains sans `@commitlint/cli` explicite, le `npx --no-install` du hook le résolvant en transitif. Ne pas les imiter là-dessus : déclarer les deux paquets.)

**Scripts** : `"prepare": "husky || true"` (le `|| true` évite qu'un `npm install` sans dépôt git — archive, CI — ne casse) et `"quality"` (cf. « Scripts obligatoires »). Le `lint` n'a **pas** de `--fix` : c'est `lint-fix` qui le porte, comme dans les services.

**Fichiers `.husky/`** (le répertoire `.husky/_` est auto-généré et git-ignoré par husky v9) :

```
.husky/pre-commit → npm run lint
.husky/commit-msg → npx --no-install commitlint --edit "$1"
.husky/pre-push   → npm run quality
```

(Chez les plugins processings, `pre-push` lance `npm run test` — ils n'ont pas de script `quality`.)

**Config commitlint : un fichier `commitlint.config.ts`**, comme les services et les plugins :

```ts
export default { extends: ['@commitlint/config-conventional'] }
```

C'est la convention de tout l'écosystème (et la seule forme qui accueille proprement des règles custom, cf. portals : `scope-enum`, `scope-empty`). Une clé `commitlint` dans `package.json` fonctionne aussi (cosmiconfig) mais n'est pas la convention — la migrer vers le fichier si on en croise une. Sans configuration du tout, commitlint refuse tous les messages (`Please add rules to your commitlint.config.js [empty-rules]`).

> **⚠️ Pourquoi `pre-commit` exécute `npm run lint` sans `--fix`** : un `--fix` dans le hook réécrirait les fichiers au moment du commit (modifications non stagées, surprises). D'où le couple `lint` (signale) / `lint-fix` (réécrit), identique aux services.

## .nvmrc

**Obligatoire dès que `.zellij.kdl` existe** : chaque pane lance `nvm use` (sans argument) avant la vraie commande. Sans `.nvmrc` à la racine, `nvm use` échoue avec `No .nvmrc file found` et sort en code 127 — le `&&` court-circuite, la vraie commande (`npm run dev-app` / `dev-server`) ne démarre jamais, et comme le pane redirige `nvm use` vers `/dev/null 2>&1`, l'erreur reste invisible : le pane affiche juste `[ EXIT CODE: 127 ]` sans message. C'est l'oubli le plus facile à faire en générant les fichiers racine d'un nouveau projet — le vérifier systématiquement.

**Version majeure seule** pour les applications :

```
24
```

## Ports de développement — le `.env`

Une application tient trois ports en développement. Tant qu'ils sont en dur (3000 pour Vite, 5888 pour `df-dev-server`), **une seule application tourne à la fois** — c'était la convention avant `@data-fair/dev-server` 2.5.0.

`df-dev-env`, bin du paquet, génère un `.env` **git-ignoré** portant trois ports libres consécutifs tirés dans 20000–29999 :

```
# généré par df-dev-env — ne pas commiter
APP_PORT=24730
DEV_SERVER_PORT=24731
E2E_PORT=24732
APP_PATH=/app/
```

Plage choisie sous le range éphémère du noyau (32768–60999, où un port peut déjà être tenu par une connexion sortante) et au-dessus du bloc `191xx` du docker compose de `data-fair`. Le générateur vérifie que les trois ports bindent avant d'écrire ; en cas de collision malgré tout, `df-dev-env --force` tire un nouveau triplet — en conservant l'`APP_PATH` du fichier remplacé, pour que le remède à une collision de ports ne replace pas en silence sous `/app/` une application servie à la racine. Un `--app-path` explicite prime sur la valeur conservée.

Le fichier est généré **une fois**, au premier `npm run dev`, puis laissé tel quel : le port doit rester stable (favoris, onglets, `webServer` Playwright).

**Trois consommateurs, trois mécanismes de chargement — c'est le piège principal :**

| Consommateur | Mécanisme |
|---|---|
| `df-dev-server` | `import 'dotenv/config'`, intégré au paquet, rien à faire |
| `vite.config.ts` | `loadEnv(mode, process.cwd(), '')` — **Vite ne peuple pas `process.env` depuis un `.env`**, un `process.env.APP_PORT` ne verrait jamais le fichier |
| scripts npm (zellij, Playwright) | `dotenv -- <cmd>`, devDependency `dotenv-cli` |

> **⚠️ `dotenv --` devant `zellij` n'est pas optionnel.** Dans un layout zellij chaque pane est un process fils : sans lui, `$DEV_SERVER_PORT` est vide dans tous les panes et le bandeau d'URL affiche `http://localhost:`. C'est exactement ce que fait `data-fair` (`"dev-zellij": "dotenv -- zellij --layout .zellij.kdl"`).

> **⚠️ `E2E_PORT` doit rester distinct de `APP_PORT`.** Avec `reuseExistingServer: !process.env.CI`, un Playwright pointant sur `APP_PORT` accroche le Vite de développement déjà lancé : la suite dépend alors d'un serveur qu'on arrête à tout moment, et chaque fichier édité pendant l'exécution recharge les pages de test par le HMR.

`APP_PATH` n'est pas un port mais suit le précédent de `DEV_HOST` dans le `.env` généré de `data-fair` : `df-dev-server` en dérive son `app.url` (`http://localhost:$APP_PORT$APP_PATH`), ce qui rend impossible la désynchronisation entre le port de Vite et celui de l'URL proxifiée. `APP_URL` reste prioritaire pour une app qui n'est pas servie sur `localhost` (les apps nuxt, `carto-stats`).

### Migrer une application existante

Pour une application encore sur les ports en dur (3000 / 5888), dans l'ordre :

1. `npm i -D @data-fair/dev-server@^2.5.0 dotenv-cli`
2. **`package.json`** : `"dev": "df-dev-env && dotenv -- zellij --layout .zellij.kdl"` ; `"dev-server": "df-dev-server"` — **retirer le préfixe `APP_URL=http://localhost:3000/app/`** ; `"dev-app": "vite"`, nu comme `dev-server` ; `"test"` et `"test-e2e"` gagnent le préfixe `df-dev-env && dotenv --` ; `"test-unit"` ne change pas, il ne lance aucun `webServer` et n'a donc besoin d'aucun port.
3. **`vite.config`** : passer à la forme factory `loadEnv`, avec `hmr.port` aligné sur `server.port` — code exact au § « vite.config.ts » ci-dessus, ne pas le reproduire ici.
4. **`playwright.config.ts`** : lire `E2E_PORT`, passer `APP_PORT` par `webServer.env` — code exact au § « Tests — Playwright » ci-dessus.
5. Supprimer `tests/helpers/port.ts` et la ligne `tests/.test-port` du `.gitignore` : le port vient désormais du `.env`.
6. **`.gitignore`** : ajouter `.env`, `.dev-config.json` et `.dev-attachments`, **puis** `git rm -r --cached --ignore-unmatch .dev-config.json .dev-attachments` — une ligne de `.gitignore` n'a aucun effet sur un fichier déjà suivi.
7. **`.zellij.kdl`** : ajouter le bandeau d'URL en dernière ligne (§ « .zellij.kdl » ci-dessous).

**Trois pièges** :

> **⚠️ Une application qui a déjà un `.env`.** `df-dev-env` est idempotent : s'il trouve un `.env`, il ne le réécrit pas. Une application qui porte déjà un `.env` pour une tout autre raison ne reçoit donc **aucun port** — le cas se rencontre avec un `.env` qui ne sert qu'à figer un `PUBLIC_URL`. Depuis 2.5.0 le générateur ne se tait plus dessus : il relit le fichier et avertit quand `APP_PORT` en est absent. Correction : ajouter les trois lignes de port à la main, ou lancer `df-dev-env --force` puis recoller le contenu préexistant par-dessus.

> **⚠️ Une application servie à la racine plutôt que sous `/app/`.** Depuis dev-server 2.5.0, `APP_PATH` **vaut `/app/` par défaut** (il valait la chaîne vide avant) — le cas des apps Vite, et c'est ce qui fait fonctionner un clone neuf avant même qu'on ait lancé `df-dev-env`. Une application servie à la racine doit donc déclarer `APP_PATH=` explicitement — chaîne vide, non nullish, donc bien conservée. En pratique son script `dev` appelle `df-dev-env --app-path=` : le flag n'agit qu'à la génération, et `--force` conserve ensuite la valeur. Passer un `--app-path` qui contredit un `.env` déjà écrit ne le réécrit pas non plus — le générateur le dit, plutôt que de laisser l'application démarrer sur le mauvais chemin. C'est une **rupture volontaire**, posée à la montée de version : elle touche toute application qui appelle `df-dev-server` sans son propre `APP_URL` et qui n'est pas servie sous `/app/` — typiquement une app Nuxt, dont la racine sert directement l'application. Une application qui garde son propre `APP_URL` n'est pas concernée — `APP_URL` prime toujours.

> **⚠️ Retirer le préfixe `APP_URL=…/app/` du script `dev-server` n'est sûr qu'une fois le `.env` en place.** C'est le défaut `/app/` ci-dessus qui rend l'opération sûre sur un clone neuf ; sans lui le proxy viserait silencieusement la racine de Vite pendant que Vite sert sous `/app/`, et l'application ne chargerait tout simplement pas, sans aucune erreur.

## .zellij.kdl

Trois panes : un shell libre, `dev-app` (Vite) et `dev-server` (`df-dev-server`). Le `nvm use` de chaque pane aligne la version de Node — d'où la dépendance stricte au `.nvmrc` ci-dessus. Les services ont un layout plus riche (panes `ui`/`api`/`worker`/`deps`) qui ne s'applique pas aux apps, mais leur **bandeau d'URL en dernière ligne**, lui, est repris : depuis que le port est généré, il n'est plus mémorisable. Il exige le `dotenv --` du script `dev` (cf. « Ports de développement »).

```kdl
layout {
    pane {
      split_direction "vertical"
      pane name="MonApp" borderless=true {
        command "bash"
        args "-ic" "nvm use > /dev/null 2>&1 && bash"
      }
    }
    pane {
      split_direction "vertical"
      pane name="app" {
        command "bash"
        args "-ic" "nvm use > /dev/null 2>&1 && npm run dev-app"
      }
      pane name="dev-server" {
        command "bash"
        args "-ic" "nvm use > /dev/null 2>&1 && npm run dev-server"
      }
    }
    pane size=1 borderless=true {
        command "bash"
        args "-ic" "echo -n -e \"Dev server available at \\e[1;96mhttp://localhost:$DEV_SERVER_PORT\\033[0m\""
    }
}
```

## eslint.config.js

Ne pas s'aligner sur une application voisine : une config `.eslintrc` legacy, ou une config flat qui n'utilise que `tseslint.configs.recommended` + `eslint-plugin-vue`, deux presets qui ne portent **aucune règle de formatage**. Un dépôt ainsi configuré n'impose ni indentation, ni quotes, ni point-virgule sur ses `.ts` — le style ne tient plus qu'aux réglages d'éditeur de chacun. La cible ci-dessous est calquée sur `data-fair/ui`.

```js
import neostandard from 'neostandard'
import pluginVue from 'eslint-plugin-vue'
import pluginVuetify from 'eslint-plugin-vuetify'
import dfLibRecommended from '@data-fair/lib-utils/eslint/recommended.js'

// eslint-plugin-vuetify's flat/base already registers the `vue` plugin, and
// ESLint 9.39+ refuses a redefined plugin: drop `plugins` from the vue config.
const vueFlatRecommended = pluginVue.configs['flat/recommended'].map(({ plugins, ...rest }) => rest)

export default [
  ...dfLibRecommended,
  ...vueFlatRecommended,
  ...pluginVuetify.configs['flat/recommended-v4'],
  ...neostandard({ ts: true, env: ['browser'] }),
  {
    rules: {
      'vue/multi-word-component-names': 'off',
      'vue/require-default-prop': 'off',
      'no-undef': 'off', // typescript handles it
      // the iconset is mdi-svg: an mdi-* string renders an empty icon, without any error
      'vue/no-restricted-static-attribute': ['error', {
        key: '/^((prepend|append)-(inner-)?)?icon$|-icon$/',
        value: '/^mdi-/',
        message: 'mdi-svg iconset: import the path from @mdi/js instead of an mdi-* string.'
      }]
    }
  },
  {
    files: ['**/*.vue'],
    languageOptions: { parserOptions: { parser: '@typescript-eslint/parser' } }
  },
  { ignores: ['dist/', 'node_modules/', 'src/config/.type/', 'tests/output/'] }
]
```

> **⚠️ Ordre et double enregistrement du plugin `vue`.** Le `flat/base` de `eslint-plugin-vuetify` enregistre lui-même le plugin `vue`, et **ESLint 9.39+ lève une erreur si un plugin est redéfini** (ESLint 10 aussi). Empiler naïvement `pluginVue.configs['flat/recommended']` et `pluginVuetify.configs['flat/recommended-v4']` casse donc `npm run lint`. Le contournement — retirer la clé `plugins` de la config de vue avec un `.map(({ plugins, ...rest }) => rest)` — vient de `data-fair/ui`, seul service déjà en ESLint 9.39+ ; `catalogs`/`processings` (ESLint 9.35, presets `flat/base`) n'en ont pas encore besoin mais y passeront en montant de version. Et `neostandard` vient **après** vue et vuetify, pas avant.

- `neostandard({ ts: true, env: ['browser'] })` apporte le **style** et les globals navigateur (`neostandard` en devDependencies).
- `eslint-plugin-vuetify` détecte les composants, props et classes Vuetify dépréciés — précieux sur une migration depuis Vuetify 2. **Preset `flat/recommended-v4`, jamais `flat/recommended`** : ce dernier est le preset Vuetify 3 et laisse passer en silence les ruptures de Vuetify 4 — `align` / `justify` sur `v-row` (retirés : l'alignement ne s'applique plus), classes de typographie MD2 retirées (`text-h6`, `text-body-2`, `text-subtitle-1`…). Pour la correspondance MD2 → MD3, faire foi au MCP Vuetify (`get_upgrade_rules` de `v3` à `v4`, règle `v4/typography-classes`) plutôt qu'au `--fix` du plugin, qui ne propose pas toujours la même cible (`text-h6` : `text-headline-small` au `--fix`, `text-title-large` au guide). Passer app-dashboards du premier au second en a révélé 9. **Ne pas appliquer le `--fix` des classes de typographie à l'aveugle** : une classe Vuetify 3 retirée ne fait plus rien, l'application déployée rend donc *sans* elle, et la remplacer par son équivalent Vuetify 4 change le rendu (titres d'éléments passés de 16 px gras à 24 px sur app-dashboards). Pour garder l'existant, supprimer la classe morte ; ne la remplacer que si le style d'origine est voulu, après comparaison avec la production. Les services le configurent ainsi dans leur `ui/`.
- **Aucune règle de `eslint-plugin-vuetify` ne vérifie les icônes.** Avec le jeu `mdi-svg` (celui de `snippets/main.ts`), une chaîne `icon="mdi-calendar"` rend une icône **vide**, sans erreur ni avertissement : l'icône s'importe depuis `@mdi/js` (`:icon="mdiCalendar"`). La règle `vue/no-restricted-static-attribute` de la config ci-dessus attrape les attributs statiques ; une chaîne dans une liaison (`:icon="'mdi-x'"`) ou dans le script lui échappe.
- `@data-fair/lib-utils/eslint/recommended.js` est livré avec `lib-utils`, déjà installé : il bloque les imports de modules dépréciés (`@koumoul/sd-vue`, `http-errors`, `rfdc`…). Il ne fait que ça — il ne remplace pas `neostandard`.
- `src/config/.type/` doit être ignoré : c'est du généré.

> **Piège** : `"lint-fix"` (`eslint --fix .`) **réécrit** les fichiers qu'il atteint. Sur une migration, tout répertoire legacy encore présent sera reformaté au premier `npm run lint-fix`. L'ajouter aux `ignores` tant qu'il n'est pas supprimé — `lint`, lui, se contente de signaler.

## Pas de `.editorconfig`

Aucun dépôt maison n'en a. Sur une reprise, le supprimer — mais seulement après avoir vérifié qu'ESLint porte bien les règles de style (`neostandard`), sinon le dépôt se retrouve sans aucune convention.

## tsconfig.json

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "strict": true,
    "jsx": "preserve",
    "sourceMap": true,
    "resolveJsonModule": true,
    "esModuleInterop": true,
    "lib": ["ES2023", "DOM", "DOM.Iterable"],
    "skipLibCheck": true,
    "noEmit": true,
    "allowImportingTsExtensions": true,
    "isolatedModules": true,
    "verbatimModuleSyntax": true,
    "types": ["node"],
    "paths": { "@/*": ["./src/*"] }
  },
  "include": ["src/**/*.ts", "src/**/*.d.ts", "src/**/*.vue", "tests/**/*.ts"],
  "exclude": ["node_modules", "dist"]
}
```

> **`"types": ["node"]` et `@types/node` en devDependencies** : depuis TypeScript 6, `types` vaut `[]` par défaut, les paquets `@types/*` ne sont plus chargés d'office. Sans cette ligne, les specs qui utilisent `Buffer`, `process`, `node:http` ou `node:net` cassent le `type-check` (`Cannot find name 'Buffer'`). Les types de Vite (`import.meta.env`) restent fournis par une référence `/// <reference types="vite/client" />` dans un `.d.ts` de `src/`.

> **`lib` en `ES2023`** : c'est à partir d'ES2023 que TypeScript connaît `useGrouping: 'min2'`, l'option du format nommé `decimal` (skill `data-fair-ui`, `references/i18n.md`). Avec `ES2022`, le `type-check` refuse ce format.

> **Pas de `baseUrl`** : `baseUrl` est déprécié depuis TypeScript 5/6 et sera retiré dans TS 7.0. `paths` résout automatiquement par rapport au dossier du `tsconfig.json` dès lors que les chemins cibles commencent explicitement par `./` (`"./src/*"` et non `"src/*"`).

`include` doit couvrir `tests/**` : sans lui les fichiers de test échappent au `type-check`, et l'alias `@/` n'y résout pas. À corriger dès qu'on touche au dépôt. L'alias `@/*` est constant côté apps (les services utilisent `~/*` ou `#api/*` — ne pas transposer).

## vite.config.ts

Extension : `vite.config.ts` pour les nouveaux projets (cohérent avec le TypeScript strict du reste du dépôt). Vite accepte aussi `.mjs` et `.js` : ne pas renommer sur une simple maintenance.

```ts
import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import vuetify, { transformAssetUrls } from 'vite-plugin-vuetify'
import vueI18n from '@intlify/unplugin-vue-i18n/vite'
import { settingsPath } from '@data-fair/lib-vuetify/vite.js'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const port = Number(env.APP_PORT ?? 3000)
  return {
    base: env.PUBLIC_URL || '/app/',
    plugins: [
      vue({ template: { transformAssetUrls } }),
      vueI18n({}),
      vuetify({ autoImport: true, styles: { configFile: settingsPath } })
    ],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    server: {
      port,
      strictPort: !!env.APP_PORT,
      // hmr follows the server port: a websocket left on 3000 makes the app hold two
      // ports and defeats the port shift
      hmr: { port, protocol: 'ws' },
      // without it the module graph is only transformed on the first request,
      // and the e2e suite races against that cold start
      warmup: { clientFiles: ['./src/main.ts', './src/**/*.vue'] }
    }
  }
})
```

> **⚠️ Police du site en dev — bug traité côté df-dev-server, pas dans l'app.** Le dev server de Vite réécrit les URLs root-relative d'`index.html` en `base + url` : `/simple-directory/api/sites/_theme.css` devient `/app/simple-directory/…`, que Vite sert en **`200 text/html`** (fallback SPA — encore plus silencieux qu'un 404) → `--d-body-font-family` garde son placeholder et l'app rend dans la serif par défaut du navigateur, **en dev seulement** (le build de prod ne réécrit rien). `@data-fair/dev-server` **≥ 2.3.4** redirige `<base>/simple-directory/*` vers son proxy `/simple-directory` (couvre `_theme.css` et `_public.js`). Symptôme « typo correcte en prod, serif en dev » → **mettre à jour `@data-fair/dev-server`**, ne pas ajouter de plugin Vite dans l'app.

> **⚠️ `vueI18n({})` — sans option `include`.** Certaines applications passent `include: '.../lib-vuetify/**/*.vue'`, hérité de l'ancien `@intlify/vite-plugin-vue-i18n`. Dans `@intlify/unplugin-vue-i18n`, `include` désigne les **fichiers ressources** i18n (JSON/YAML) : le plugin tente alors de parser un SFC entier comme du JSON et le build échoue sur `SyntaxError: Unexpected token '<'` en pointant `@data-fair/lib-vuetify/ui-notif.vue`. Les blocs `<i18n>` des SFC sont pris en charge sans aucune option. Symptôme trompeur : l'erreur n'apparaît qu'une fois un composant de `lib-vuetify` réellement importé — le build passe tant que `App.vue` est un squelette.

> **⚠️ `loadEnv`, pas `process.env`.** Vite ne peuple pas `process.env` depuis les fichiers `.env` — un `port: Number(process.env.APP_PORT ?? 3000)` retombe silencieusement sur 3000 et l'application collisionne à nouveau. `loadEnv(mode, process.cwd(), '')` est natif, sans dépendance, et laisse la priorité à un `process.env` déjà posé : c'est ce qui permet à Playwright d'injecter `APP_PORT=E2E_PORT` dans son `webServer`. Le préfixe vide n'expose rien au bundle client, gouverné séparément par `envPrefix`.

> **⚠️ `hmr.port` aligné sur `port`.** C'est l'oubli le plus coûteux : sans lui Vite laisse son websocket sur 3000, l'application tient deux ports au lieu d'un, et le décalage ne sert plus à rien. Le contrôle qui l'attrape : `ss -ltnp` ne doit montrer aucun port hors du triplet du `.env`.

`base` vaut `/app/` par défaut, ce qu'attend `df-dev-server` ; la CI le surcharge par `PUBLIC_URL`.

> **⚠️ `||`, pas `??`, pour `base`.** Le `webServer` Playwright lance Vite avec `PUBLIC_URL=` (vide, voir « Tests »). `??` ne remplace que `null`/`undefined` : avec `env.PUBLIC_URL ?? '/app/'` la base devient `''` et Vite sert ses modules à la racine (`/@vite/client`, `/src/main.ts`). Vite seul s'en sort par son fallback SPA, mais derrière `df-dev-server`, qui ne relaie que `/app/*` vers Vite, ces modules reviennent en `text/html` : page blanche, console « Expected a JavaScript-or-Wasm module script but the server responded with a MIME type of "text/html" ». `||` ramène la chaîne vide sur `/app/`.

## Tests — Playwright, dans `tests/`

Cible : dossier `tests/`, extension `.spec.ts` (jamais `.test.ts`), Playwright découpé en **projets** `unit`/`e2e`.

```ts
// playwright.config.ts
import { defineConfig, devices } from '@playwright/test'

const PORT = Number(process.env.E2E_PORT ?? 3100)
const BASE_URL = `http://localhost:${PORT}`

// webServer is global to the config: make it conditional so a unit-only run does not start
// Vite (rather than splitting into two files). Playwright accepts `--project x` and
// `--project=x`: both forms must be read.
const selectedProjects = process.argv.flatMap((arg, i) => {
  if (arg === '--project') return [process.argv[i + 1]]
  if (arg.startsWith('--project=')) return [arg.slice('--project='.length)]
  return []
})
const isUnitOnly = selectedProjects.length > 0 && selectedProjects.every(p => p === 'unit')

export default defineConfig({
  testMatch: /.*\.spec\.ts$/,
  forbidOnly: !!process.env.CI,
  // no per-project workers in Playwright: the browser suite runs alone, the unit project keeps the default pool
  workers: isUnitOnly ? undefined : 1,
  outputDir: './tests/output',
  use: { baseURL: BASE_URL },
  projects: [
    { name: 'unit', testDir: './tests/unit' },
    { name: 'e2e', testDir: './tests/e2e', use: { ...devices['Desktop Chrome'] } }
  ],
  webServer: isUnitOnly
    ? undefined
    : {
        command: 'PUBLIC_URL= npm run dev-app',
        url: BASE_URL,
        env: { ...process.env, APP_PORT: String(PORT) },
        reuseExistingServer: !process.env.CI
      }
})
```

**Un seul worker pour l'e2e**, et le pool par défaut pour les tests unitaires. `workers` est global à la config — il n'existe pas de réglage par projet — donc le conditionner sur le même `isUnitOnly` que le `webServer`. Sans réglage, Playwright en ouvre la moitié des cœurs.

Un worker est un navigateur. La suite est bien plus rapide à plusieurs (mesuré sur une application de 146 tests, 8 cœurs : 2 min 44 à 1 worker, 2 min 11 à 2, ~1 min 20 à 4), mais une machine de développement est rarement au repos — dev-servers, `vue-tsc`, elasticsearch, autres sessions — et sous contention les tests dépassent leur timeout sans rien dire du code : le bouton attendu n'apparaît pas en 30 secondes. Un même run échoue alors sur un test différent à chaque fois, signature à reconnaître. Comme la suite tourne au `pre-push`, ce faux échec bloque une publication et coûte bien plus que la minute gagnée ; sur une machine chargée, la série est même souvent plus rapide que le parallèle. Le projet `unit` ne lance aucun navigateur et garde le pool par défaut.

Le plafond ne vise donc que la machine de développement et le hook `pre-push`. En CI, c'est le projet `unit` qui a vocation à tourner — léger, sans navigateur ni serveur Vite ; l'e2e reste local, là où la contention est précisément la règle.

```json
{
  "test": "df-dev-env && dotenv -- playwright test --max-failures=1",
  "test-unit": "playwright test --project=unit",
  "test-e2e": "df-dev-env && dotenv -- playwright test --project=e2e"
}
```

Trois détails du modèle qui se perdent facilement :

- **`PUBLIC_URL=` vidé dans la commande du `webServer`** — protège d'un `PUBLIC_URL` exporté dans le shell du dev (l'URL CDN du build, par exemple). Ne fonctionne que si `vite.config.ts` écrit `base: env.PUBLIC_URL || '/app/'` (voir « vite.config.ts ») : c'est ce `||` qui ramène la valeur vide sur `/app/`.
- **`E2E_PORT` vient du `.env`**, pas d'un `$RANDOM` dans le script ni d'un fichier `tests/.test-port`. Ces deux formes réimplémentaient, en double, le « tire une fois, persiste, réutilise » que porte désormais le `.env` (cf. « Ports de développement »). En reprise, supprimer `tests/helpers/port.ts` et la ligne `tests/.test-port` du `.gitignore`.
- **`APP_PORT` passé par `webServer.env`, jamais par `--port`.** Un `vite --port` ne change pas `hmr.port`, qui viendrait toujours d'`APP_PORT` et pointerait à côté : le HMR se connecterait au serveur de développement pendant que les tests tournent ailleurs.
- **`tests/e2e/fixtures.ts`** part de `snippets/e2e-fixtures.ts` (garde console automatique, mocks session et `_public.js`, injection de `window.APPLICATION`, `gotoApp`) ; les mocks propres à l'application (routes de données, configurations de test) s'ajoutent dans le même fichier.

Pour les tests e2e, mocker `**/simple-directory/**` (session) et les endpoints de données, et injecter `window.APPLICATION` via `page.addInitScript` avec `writable: false` **avant** le script inline de `index.html` : en `vite` nu, `window.APPLICATION=%APPLICATION%` lève une `SyntaxError` (placeholder non substitué) que le parser ignore ensuite.

> **Un test e2e qui ne peut pas échouer ne prouve rien.** Un `toHaveCount(0)` sur un élément que la configuration de test ne produit jamais passe trivialement. Écrire le **contrôle positif** en regard (même configuration, ressource valide → l'élément est présent), ou vérifier par mutation que l'assertion échoue bien quand on casse le code visé.

## .gitignore

```
node_modules
dist
.env
.dev-config.json
.dev-attachments
src/config/.type
tests/output
playwright-report
```

`src/config/.type/` est généré par `df-build-types` ; `public/config-schema.json`, lui, **est commité**.

`.env`, `.dev-config.json` et `.dev-attachments/` (pièces jointes de l'application stockées par `df-dev-server`) sont de l'**état local**, jamais commités. Attention en reprise : **un `.gitignore` n'a aucun effet sur un fichier déjà suivi**. La ligne ne suffit pas, il faut `git rm -r --cached --ignore-unmatch .dev-config.json .dev-attachments`.

## CI

Les applications sont réparties sur **deux hébergeurs** : la majorité sur GitLab, une partie sur GitHub (`github.com/data-fair/app-*` : app-form, app-charts, app-dashboards, app-calendar…). Vérifier avec `git remote get-url origin` avant de supposer l'un ou l'autre.

- **Sur GitLab**, l'application porte un `.gitlab-ci.yml` avec le pipeline `npm ci && npm run build-types && npm run lint && npm run type-check && npm run build` (quelques dépôts y ajoutent `test-unit` ou `npm audit --omit=dev --audit-level=critical` ; ce dernier fait échouer la CI sur un nouvel avis critique, sans changement de code).
- **Sur GitHub**, aucune application n'a de `.github/workflows` : pas de CI du tout. Un `.gitlab-ci.yml` présent sur un dépôt GitHub est un reste de migration et ne tourne pas.

> **⚠️ La CI GitLab tourne en npm 10, le poste en npm 11.** Un lock réécrit par npm 11 peut être refusé par le `npm ci` de npm 10 alors que tout passe en local, `pre-push` compris : dépendance optionnelle d'un pair que npm 11 omet (`Missing: @vue/devtools-api` sous `vuetify` ≥ 4.3), paquets de plateforme marqués `extraneous` (`EBADPLATFORM` sur `@esbuild/*`). Après toute modification du lock d'une application construite sur GitLab, contrôler par `npx -y npm@10 ci --dry-run --ignore-scripts`, et en cas d'échec régénérer par `npx -y npm@10 install --package-lock-only --ignore-scripts`. Changer l'image du runner n'est pas une option : le job `build_tag` dépend de `semver-extract`, fourni par l'image par défaut.

Jamais d'e2e en CI : la qualité complète (dont les e2e) est portée par le hook `pre-push`, qui est la seule barrière sur un dépôt GitHub : même philosophie que le `commits.yml` des services GitHub (*« husky already did it on the dev computer »*). La publication npm se fait à la main depuis le poste du développeur. Quand une CI existe, respecter l'ordre `build-types` → `lint` → `type-check` → `build` (cf. § package.json).
