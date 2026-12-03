---
name: data-fair-browse
description: >
  Use when an agent drives a running data-fair platform through a browser
  MCP (chrome-devtools or Playwright), usually under a non-human identity
  provided by `@data-fair/nhi-proxy`: how to pick the right level of
  interaction — in-page WebMCP tools first (`navigator.modelContext.listTools()` /
  `callTool()`), then direct HTTP API calls, and raw browser clicks last —
  which WebMCP tools each surface exposes (portail public, back-office
  data-fair, portals-manager, simple-directory), what the NHI proxy session
  implies (cookies on the target host only, identity fixed by the profile,
  401/403 = missing role), and how to verify a real rendering. Triggers:
  "outils WebMCP d'une page", `navigator.modelContext`, "modelContext",
  "outils d'agent de la page", "identité NHI", "nhi-proxy", "piloter la
  plateforme au navigateur", "remplir le formulaire via l'agent", "vérifier
  le rendu". This is about *using* a deployed platform, not developing its
  services.
---

# Piloter une plateforme data-fair au navigateur

Pour un agent qui **utilise** une plateforme data-fair déployée via un navigateur MCP (chrome-devtools ou Playwright), le plus souvent sous une **identité non humaine** (NHI). Le fil conducteur : la page connaît déjà ses propres opérations, il faut les lui demander avant de simuler un humain.

Ce skill ne couvre **pas** le développement du code (applications → `data-fair-app`, plugins de traitement → `data-fair-processing`, formulaires → `vjsf`), ni le contenu éditorial des pages de portail (→ `portals-pages`, qui s'appuie sur celui-ci).

## 1. L'identité NHI

Le navigateur est lancé derrière `@data-fair/nhi-proxy`, qui échange une clé NHI contre des sessions simple-directory courtes et injecte les cookies. Le câblage détaillé est dans `nhi-proxy/docs/usage.md`, qui n'est pas publié dans le paquet npm. L'essentiel :

- **Lancer** un proxy par identité : `npx @data-fair/nhi-proxy serve --profile "<profil>"` (profils : `nhi-proxy profiles`, un port chacun, 7331 pour le premier). Au démarrage, il affiche la config Playwright MCP et le pin SPKI. Sonde : `curl --proxy http://127.0.0.1:7331 --cacert ~/.config/nhi-proxy/<profil>/ca.crt https://koumoul.com/simple-directory/api/auth/me`.
- **Page publique** (portail, rendu visiteur) : elle peut se consulter avec le navigateur MCP normal, sans NHI ni proxy.
- **Navigateur MCP derrière le proxy** : chrome-devtools (`--proxyServer=http://127.0.0.1:<port> --chromeArg=--ignore-certificate-errors-spki-list=<pin>`) ou Playwright (config `--config` affichée au démarrage du proxy). Ces options sont lues au lancement du MCP : il ne répond que tant que son proxy tourne (sinon `ERR_PROXY_CONNECTION_FAILED`) et n'accepte que la CA du profil dont il porte le pin. Ne pas en installer un de sa propre initiative. **Préférer la config du proxy (pin SPKI process-wide) à l'option Playwright `--ignore-https-errors`** : cette dernière ne couvre pas les service workers (§5).
- **Script Playwright autonome** (captures, tests, tournage) : `chromium.launch({ proxy: { server: 'http://127.0.0.1:7331' } })`, puis `browser.newContext({ ignoreHTTPSErrors: true })`, car le proxy re-signe l'hôte cible avec sa propre CA. Le navigateur reçoit la session sous forme de cookies ordinaires dès la première navigation : pas de `storageState` à récolter. Ajouter `bypassCSP: true` pour injecter du style dans la page (annotations), que le CSP des services interdit.
- **Ne jamais lire** `~/.config/nhi-proxy/**` au-delà de `config.json` : la clé de signature y est stockée.

Ce qu'il faut savoir côté agent :

- les cookies (`id_token`, `id_token_sign`, `id_token_org`, `id_token_dep`…) sont injectés sur **l'hôte cible uniquement** ; tout autre hôte est tunnelé tel quel. Un sous-domaine de portail est donc vu en **visiteur anonyme** — c'est le bon contexte pour vérifier un rendu public, et la raison pour laquelle un appel d'API lancé depuis cette page part sans session ;
- l'identité (organisation, département, rôle) est **figée par le profil du proxy** ; les cookies injectés écrasent ceux posés par `document.cookie`, donc **aucune bascule de contexte par cookie**. Pour créer une ressource dans un autre compte, poser `owner` (avec `department`) **à la création** ;
- la session est **renouvelée automatiquement**. Un `401`/`403` persistant signale un **rôle manquant sur l'identité**, pas une session expirée : demander le rôle à un admin plutôt que réessayer ;
- un **`502` dont le corps commence par `nhi-proxy:`** vient du proxy, pas de la cible : l'échange de session (`POST /simple-directory/api/auth/nhi-token`) a échoué, en général un `429` du limiteur d'authentification de simple-directory (`authRateLimit` : 5 échanges par 60 s, compté **par IP et par `client_id`**, succès comme échecs). Le proxy s'interdit alors tout nouvel échange pendant 60 s (ou `Retry-After`) et répond `502` à toutes les requêtes qui ne peuvent plus servir la session en main. Les appels d'API eux-mêmes ne consomment rien : c'est le nombre d'échanges qui compte — proxys relancés en boucle, plusieurs proxys (sessions parallèles) sur la même machine ou le même profil, version antérieure à 0.2.2 qui échangeait à chaque requête. Parade : attendre 60 s sans insister, un seul proxy par profil et par machine, écritures séquentielles et scripts idempotents (relançables sans doublon) ;
- certaines opérations d'administration exigent en plus le **mode admin** du compte (`user.adminMode`) ;
- sonde valable partout : `GET /simple-directory/api/auth/me` → `200` + le compte. `/auth/me` sans préfixe répond `404` même connecté : ne pas s'en servir comme sonde ;
- **cible en local** (`http://localhost:5600`) : curl et Chromium contournent le proxy pour localhost, la requête part sans cookies et la réponse anonyme ressemble à un bug. Voir les deux contournements dans `nhi-proxy/docs/usage.md`.

## 2. L'échelle de recours

Trois barreaux, du plus fiable au plus coûteux. **Ne pas descendre d'un barreau sans avoir constaté que celui du dessus ne couvre pas le besoin.**

### ① Les outils WebMCP de la page

Les interfaces data-fair enregistrent leurs propres opérations sur `navigator.modelContext` (standard WebMCP). Elles partagent l'état de la page : un `setFieldValue` met à jour le formulaire affiché, passe par la validation du schéma et renvoie les erreurs — là où un `browser_type` se contente d'écrire du texte dans un input.

```js
// dans evaluate_script (chrome-devtools) ou browser_evaluate (Playwright)
navigator.modelContext.listTools().map(t => t.name)
await navigator.modelContext.callTool({ name: 'list_datasets', arguments: { size: 10 } })
```

**Toujours commencer par lister.** Le jeu d'outils dépend de la route courante (§3) et l'enregistrement est **asynchrone** : naviguer, attendre que l'outil visé apparaisse, puis appeler. Snippets prêts à coller dans `references/webmcp.md`.

### ② L'appel d'API direct

Quand aucun outil ne couvre l'opération, ou pour un travail en volume / déterministe (créer 30 pages, patcher un schéma, lire un état exact) :

- **`fetch` same-origin depuis la page** (`evaluate_script` / `browser_evaluate`) : les cookies NHI partent automatiquement. C'est la voie normale quand on est déjà dans le navigateur ;
- **`curl --proxy` depuis le shell** : plus court pour une lecture ponctuelle, indépendant de l'état de la page.

Dans les deux cas l'authentification vient de la session injectée par le proxy — pas d'en-tête à poser. Certaines API n'acceptent d'ailleurs **que** la session : celle du gestionnaire de portails refuse les clés d'API (`401`).

Les comportements de l'API des jeux de données qui piègent un script (slug, `409` pendant un traitement, lectures en cache, types inférés, extensions, limites de débit, métadonnées) sont dans `references/datasets-api.md`.

**Piège numéro un** : l'origine. Une API n'existe que sur l'hôte qui la sert (`/portals-manager/api` sur l'hôte du gestionnaire, jamais sur le sous-domaine du portail). Après avoir navigué ailleurs pour vérifier un rendu, un `fetch` relatif part sur la mauvaise origine et renvoie le HTML de la SPA → `Unexpected end of JSON input`. Revenir sur l'hôte de l'API, ou passer une URL absolue avec `curl`.

### ③ Le navigateur brut

Clics, saisies, captures. Réservé à trois cas :

- **vérifier un rendu réel** — c'est toujours le dernier mot, quel que soit le barreau utilisé pour produire le résultat (§4) ;
- **rejouer un cas fonctionnel complet** tel qu'un utilisateur le vit (parcours, permissions, messages d'erreur d'interface) ;
- **une fonctionnalité sans outil et sans API** (réglage purement client, interaction de composant).

Les comportements des composants Vuetify 4 qui font échouer un clic scripté (champs de sélection recouverts, menus téléportés, interrupteurs, transitions, `d-frame`) sont dans `references/vuetify.md`.

## 3. Carte des surfaces

Ce qui existe où. Les noms ci-dessous sont ceux réellement enregistrés ; la liste exhaustive par page est dans `references/webmcp.md`.

| Surface | Outils WebMCP |
| --- | --- |
| **Portail public** (`portals/portal`) | Toujours actifs, **même si le chat de l'agent est désactivé** (`agentChat.active: false`) : `list_datasets`, `describe_dataset`, recherche/agrégation de données, `navigate`, `list_pages`, `get_current_location`, `pageFilters_get`/`pageFilters_set`, `list_applications`/`list_events`/`list_news`/`list_reuses`, `get_user_geolocation`. |
| **Back-office data-fair** (`/data-fair`) | Un socle posé par le layout (navigation, jeux de données, données, applications, connecteurs, géo) **plus** des outils propres à la route : métadonnées, schéma, annotation sémantique, libellés de colonnes, expressions, configuration de propriété, création de jeu de données ou d'application, guidage de page. **Le jeu change à chaque navigation.** |
| **Gestionnaire de portails** (`/portals-manager`) | Les formulaires VJSF exposent leur état : `pageConfig_*` sur l'édition d'une page, `portalConfig_*` sur la configuration d'un portail (§5). |
| **Simple Directory** | Aucun outil WebMCP. Passer au barreau ②. |
| **Applications embarquées** (`<d-frame>`) | Les outils d'une iframe ne sont **pas** dans le registre de la frame du haut (§5). |

## 4. Vérifier

Une réponse `200` n'est pas une vérification. Pour tout résultat visible par un utilisateur, finir par le barreau ③ :

1. ouvrir la page avec un paramètre anti-cache (`?v=N`) ;
2. console sans erreur (hors `favicon.ico`) ;
3. images chargées (`naturalWidth > 0`) — un `404` trahit une référence pointant vers une autre instance ;
4. intégration d'application : un `<d-frame>` avec une iframe dans son **shadow root**, et le contenu réellement rendu dedans ;
5. **contexte anonyme** (`browser.newContext()`, ou simplement un hôte que le proxy ne touche pas) : ce que voit un visiteur, pas l'identité NHI ;
6. capture en **desktop (1440 px) et en mobile** — les tailles de titre et les grilles ne se jugent pas autrement.

## 5. Pièges

- **Outil absent juste après la navigation** → l'enregistrement est asynchrone (imports dynamiques). Attendre son apparition dans `listTools()` au lieu de conclure qu'il n'existe pas.
- **`subagent_*` ne rend pas un résultat** → ces outils renvoient un JSON `{ prompt, tools, model }` : une consigne et la liste des outils à employer, destinée à un sous-agent. C'est à l'agent appelant de faire le travail avec les outils cités. Ne pas attendre une réponse métier.
- **Chemins des formulaires VJSF** → `setFieldValue` prend un chemin dans l'état du formulaire, qui inclut les conteneurs de mise en page (`/$comp-1/title`, pas `/title`). Les lire dans `getData`/`describeState` ; commencer par `<prefix>fillFormSkill`, qui renvoie le mode d'emploi du formulaire courant.
- **Écriture WebMCP perdue sur `/dataset/:id`** → les outils d'écriture (`set_dataset_metadata`, `annotate_schema`, `set_column_labels`, `reorder_columns`, `add_columns`…) ne modifient que le formulaire de la page (« Applied to the form (not saved yet) ») : rien n'est enregistré tant que personne ne clique « Enregistrer » dans la même session de page. Un script qui ferme le navigateur juste après perd tout. Enchaîner les outils de schéma, puis cliquer une seule fois « Enregistrer » (une seule réindexation).
- **Outils d'une iframe invisibles** → chaque frame tient son propre registre (un serveur MCP par frame sur un `BroadcastChannel`) ; seul le chat de la plateforme les agrège. Évaluer dans la frame propriétaire.
- **`Tool already registered`** → le registre est global à la page et les outils sont libérés au démontage du composant. Recharger la page plutôt que d'insister.
- **`browser_type` / `browser_fill_form` (Playwright) concatènent** avec le contenu existant. Vider le champ ou recharger le formulaire avant de le re-remplir — ou utiliser l'outil WebMCP, qui remplace la valeur.
- **Rôle modifié mais toujours refusé** → le JWT en cookie est périmé ; recharger une page de l'hôte pour déclencher le keepalive.
- **`net::ERR_FAILED` sur toutes les requêtes d'une application data-fair** → le service worker `/data-fair/app-sw.js` prend le contrôle du scope `/data-fair/app/` et **ses requêtes échappent à `ignoreHTTPSErrors`** (option posée par cible de page) : le certificat re-signé du proxy est refusé, alors que `curl --proxy` et une navigation directe vers la même URL passent en `200`. Le symptôme arrive quelques minutes après l'ouverture (expiration du cookie `id_token`) et un simple relaunch du navigateur ne fait que le repousser. Lancer le navigateur avec le pin SPKI du proxy (`launchOptions.args: ["--ignore-certificate-errors-spki-list=<pin>"]`, couvre tout le processus) ou bloquer les service workers (`--block-service-workers`, Playwright MCP).

## Références

- `references/webmcp.md` — snippets (attente, listing, appel, appel dans une iframe, `fetch` same-origin, `curl` via proxy), inventaire des outils par surface, outils des formulaires VJSF.
- `references/vuetify.md` — clics scriptés sur Vuetify 4 : champs de sélection recouverts, menus et dialogues téléportés, interrupteurs, transitions de stepper, `d-frame`.
- `references/datasets-api.md` — résolution des slugs, cycle de vie et `409`, caches de lecture, types inférés, extensions et `_geopoint`, applications sur un portail, limites de débit, métadonnées (`modified`, `datasetsMetadata`) ; listes par propriétaire et département, permissions (implicites ou explicites, formes de `department`), cloisonnement par ligne (`filterActiveAccount`, `lineOwnership`), jeux REST et pièces jointes de lignes, pièces jointes de métadonnées, données de référence (`storageRatio`), routes de reprise superadmin (`_refinalize`).
- `nhi-proxy/docs/usage.md` — câblage du proxy (profils, Playwright MCP, curl, pièges localhost).
- `portals-pages` — contenu des pages de portail, qui applique cette échelle.
