# Intégration iframe / d-frame

## Modèle mental : parent vs enfant

Quand vous intégrez une vue DataFair via `<d-frame>`, deux espaces de paramètres URL coexistent :

| Espace | Clés typiques | Préfixage |
|---|---|---|
| Parent (notre app) | `_d_{datasetId}__id_eq`, `_d_{datasetId}__c_*` | Préfixé par l'id du dataset pour les apps data-fair |
| Enfant (iframe) | `_id_eq`, `_c_*`, `_d_*` | Conventions REST data-fair natives |

L'attribut `sync-params` du `<d-frame>` traduit les clés du parent vers l'enfant. Une règle `enfantKey:parentPrefix_` fait la **substitution** : `_d_{id}_id_eq` côté parent → `_id_eq` côté enfant. Une règle sans `:parentPrefix_` est une **identité** (la clé passe inchangée).

**Conséquence** : votre code n'a besoin de connaître que la convention **parent**. C'est `:sync-params` qui adapte ce qui est passé à l'enfant. Voir `references/embeds-params.md` pour le détail par type d'embed.

**Le mode du thème ne se transmet pas** : `sync-params` ne sait que traduire des clés, pas poser une valeur (`dark:1` se lit comme le motif `dark` avec le préfixe parent `1`, et ne passe rien). Il n'y a d'ailleurs rien à passer : l'enfant est servi depuis la même origine et résout lui-même son mode (cookie `theme`, `prefers-color-scheme`, `prefers-contrast`). Une valeur fixe pour l'enfant se met dans le `src`. Seule exception, une surcharge locale des couleurs `_t_*` présente dans l'URL du parent : une règle identité `_t_*` la transmet à l'enfant (cf. « Surcharge locale des couleurs (`_t_*`) » de `references/contract.md`).

## Paramètres réactifs

Deux mécanismes complémentaires, **à utiliser ensemble** :

| Mécanisme | Rôle | Sens |
|---|---|---|
| `createDFrameAdapter` (`:adapter="..."` sur `<d-frame>`) | L'app **embarque** d'autres vues (côté parent) | Enfant → parent : `stateChange` du d-frame enfant est reflété dans le `reactiveSearchParams` de l'app |
| `window.vIframeOptions = { reactiveParams }` | L'app est **embarquée** dans un d-frame externe (côté enfant) | Parent → enfant : `updateSrc` reçu est appliqué aux params de l'URL **sans recharger l'iframe** |

Une même app peut être les deux à la fois (visu embedded dans un portail ET qui embed elle-même d'autres vues) : il faut alors **les deux**.

```ts
// Côté parent : synchroniser les params vers les embeds d-frame
import createDFrameAdapter from '@data-fair/frame/lib/vue-reactive/state-change-adapter.js'
import reactiveSearchParams from '@data-fair/lib-vue/reactive-search-params-global.js'

const dFrameAdapter = createDFrameAdapter(reactiveSearchParams)
```

```ts
// Côté enfant : éviter le rechargement complet quand l'app est embedded
// dans un d-frame parent (portail, dashboard, autre app). À mettre dans
// src/main.ts, au niveau module, AVANT createApp().
// @ts-expect-error vIframeOptions n'est pas typé globalement
window.vIframeOptions = { reactiveParams: reactiveSearchParams }
```

Sans `window.vIframeOptions`, le shim `v-iframe-compat/d-frame-content.js` (injecté par DataFair dans toute iframe) tombe dans son fallback `window.location.href = src` à chaque `updateSrc` → **rechargement complet → clignotement** de la visu.

**Injection du shim en prod** (`api/src/applications/proxy.ts`) — le shim n'est **pas toujours injecté** :
- URL avec `?d-frame=true` **et** meta `df:sync-state` ou `df:overflow` → `v-iframe-compat/d-frame-content.min.js`. C'est la voie **moderne** : ce shim gère à la fois la synchro d'état (`updateSrc`) et le redimensionnement (`data-iframe-height` → message `df-child:height`).
- Sinon (URL sans `?d-frame=true`, **chemin legacy**) : meta `df:sync-state` → `@koumoul/v-iframe` (content-window) ; meta `df:overflow` → `iframe-resizer` (contentWindow).
- Sans ces metas → **aucun shim** : pas de synchro d'état ni de redimensionnement.
- Le dev-server injecte le shim d-frame **systématiquement** (sans condition) → ne pas se fier au comportement dev pour valider les metas.

> **⚠️ `iframe-resizer` est un héritage du chemin legacy** (sans `?d-frame=true`). Pour tout nouvel embed ou migration, c'est d-frame qui porte le redimensionnement : voir la sous-section « Redimensionnement » ci-dessous. Ne pas compter sur `iframe-resizer` pour une app embarquée via `<d-frame>`.

## Se comporter en enfant d'un d-frame externe

Quand l'app est embarquée dans un portail, un dashboard ou une autre app via `<d-frame>`, le parent envoie des messages `updateSrc` à chaque changement de paramètres synchronisés. Le shim `v-iframe-compat` injecté par DataFair dans toute iframe essaie trois stratégies, dans l'ordre :

1. `window.vIframeOptions.reactiveParams` → applique les params à un objet réactif (pas de rechargement)
2. `window.vIframeOptions.router` → `router.replace(newRoute)` (pas de rechargement)
3. Fallback → `window.location.href = src` → **rechargement complet**

Pour éviter le clignotement, exposer `reactiveSearchParams` au shim dès l'initialisation de l'app (avant `createApp` dans `src/main.ts`) :

```ts
import reactiveSearchParams from '@data-fair/lib-vue/reactive-search-params-global.js'

;(window as any).vIframeOptions = { reactiveParams: reactiveSearchParams }
```

**Quand c'est nécessaire** :
- L'app est destinée à être embedded dans un portail, un dashboard, ou une autre app via `<d-frame>`.
- Et le parent utilise `sync-params` (ou modifie le `src` du d-frame).

**Quand ce n'est pas nécessaire** :
- Visu simple affichée en pleine page sans être embedded.
- Visu embedded sans `sync-params` côté parent (rare, le parent ne fait que recharger l'iframe au changement de `src`).

Voir `snippets/main.ts` pour le setup complet et `references/migration-guide.md` section "v-iframe → d-frame" pour ne pas supprimer ce bloc lors d'une migration.

## Fond de l'application : opaque seule, transparent embarquée

`<v-app>` peint le fond `background` du thème. Seule en pleine page, c'est ce qu'il faut (et le thème sombre en dépend : sans ce fond, le texte clair tombe sur le blanc du navigateur ; le service capture charge aussi l'app seule pour la miniature). Embarquée dans une page de portail, une card ou un panneau de dashboard, ce même fond fait un rectangle `background` sur un conteneur `surface`. L'app ne connaît pas la couleur de son hôte : embarquée, elle s'efface et le laisse peindre.

Dans `App.vue`, un booléen posé une fois et la classe utilitaire `bg-transparent` de `@data-fair/lib-vuetify` **≥ 2.5.2** (`style/global.scss` la fournit, le color pack de Vuetify étant désactivé) :

```vue
<template>
  <v-app :class="{ 'bg-transparent': embedded }">
    <v-main :class="{ 'h-screen overflow-hidden': !embedded }">
      <!-- measured here, not on v-main, which the application wrap stretches to the viewport -->
      <div
        :class="{ 'h-100': !embedded }"
        data-iframe-height
      >
        ...
```

```ts
// embedded, the app lets its host paint the background
const embedded = window.self !== window.top
```

- `window.self !== window.top` détecte **tout** iframe, `<d-frame>` ou non : ne pas conditionner sur `?d-frame=true`, qui n'est qu'une des façons d'embarquer l'app.
- Un `class="bg-transparent"` **inconditionnel** sur `<v-app>` est une erreur (pleine page blanche) ; sans la classe dans la lib, c'est en plus un no-op silencieux.
- C'est le seul endroit où toucher au fond de l'app : pas de règle sur `.v-application`, pas de `body { background }`, pas de style inline.
- Même booléen pour la hauteur : seule, l'app remplit l'écran (`h-screen overflow-hidden`) ; embarquée, elle est aussi haute que son contenu. `data-iframe-height` va sur un wrapper interne et non sur `<v-main>` : `.v-application__wrap` a `min-height: 100vh` et étire `<v-main>` au viewport, donc une iframe en `resize="auto"` mesurée sur `<v-main>` ne rétrécit jamais. Ne pas contourner par `.v-application__wrap { min-height: 0 }`.

## Communication avec le parent (postMessage)

**Écouter la config en draft** — l'UI DataFair n'émet réellement que **2 formats** (vérifié dans `application-config.vue`) :

```ts
window.addEventListener('message', (event) => {
  if (event.data?.type === 'set-config' && event.data?.content) {
    const { content } = event.data
    if (content.configuration) {
      // Tolérance défensive : format enveloppé, jamais émis par l'UI actuelle
      config.value = content.configuration
    } else if (content.chart || content.datasets || content.layers || content.metrics) {
      // Format réel UI → app : la config directement dans content.
      // ⚠️ Fusionner avec la config existante plutôt qu'écraser : certains
      // émetteurs n'envoient qu'un sous-arbre modifié (perte des champs frères sinon).
      config.value = { ...toRaw(config.value), ...content }
    } else if (content.field && 'value' in content) {
      // Update par path : { field: 'chart.colors.0', value: '#ff0000' }
      const newConfig = JSON.parse(JSON.stringify(config.value))
      setByPath(newConfig, content.field, content.value)
      config.value = newConfig
    }
  }
})
```

> **Hors `df:sync-config`** : l'UI ne poste pas de `set-config` — elle recharge l'iframe de prévisualisation à chaque sauvegarde du brouillon.

**Notifier le parent des changements** (visu → DataFair) :

```ts
if (window.parent !== window) {
  window.parent.postMessage({
    type: 'set-config',
    content: { field: 'chart.colors.0', value: '#ff0000' }
  }, '*')
}
```

> **⚠️ Envoyer une copie simple, jamais un objet issu de `useConfig()`.** `postMessage` clone son message (algorithme *structured clone*) et lève `DataCloneError` sur un proxy réactif de Vue — or tout ce qui sort de `config.value` (un dataset, un sous-objet) en est un. L'erreur part dans le `catch` de l'appelant et le parent ne reçoit rien : vu sur app-contribs, dont le jeu de contributions était créé mais jamais inscrit dans la configuration. Copier le message avant de l'envoyer : `window.parent.postMessage(JSON.parse(JSON.stringify(message)), origin)`.

## d-frame

Utiliser `@data-fair/frame` (composant `d-frame`) pour intégrer des vues DataFair (tableau, carte, formulaire) dans l'app.

**Enregistrer l'élément** : `import '@data-fair/frame/lib/d-frame.js'` (dans `src/main.ts` ou le composant qui l'utilise) appelle `customElements.define('d-frame', …)`. Sans cet import, `<d-frame>` reste un élément inconnu, de taille nulle, sans erreur.

**Setup dans le composable config** (voir `snippets/d-frame.ts`) :

```ts
import createDFrameAdapter from '@data-fair/frame/lib/vue-reactive/state-change-adapter.js'
import reactiveSearchParams from '@data-fair/lib-vue/reactive-search-params-global.js'

const dFrameAdapter = createDFrameAdapter(reactiveSearchParams)
```

**Utilisation dans un composant** :

```vue
<template>
  <d-frame
    :src="`/data-fair/embed/dataset/${accessKey ? accessKey + '%3A' : ''}${datasetId}/table`"
    :adapter="dFrameAdapter"
    :iframe-title="`${t('table')} - ${dataset.title}`"
    resize="no"
  />
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { useConfig } from '@/composables/config'

const { dFrameAdapter, accessKey } = useConfig()
const { t } = useI18n()
</script>
```

**Titre de l'iframe (RGAA 2.1)** : tout attribut `iframe-*` du `<d-frame>` est recopié sur l'iframe sans le préfixe (`updateIframeExtraAttrs`, `DFrameElement.js`). Poser `iframe-title` au motif des portails, « Type - titre » (`` `${t('application')} - ${title}` ``). La copie a lieu à la connexion de l'élément seulement (0.18) : un titre qui change ensuite impose de remonter le `<d-frame>` (`:key`).

L'adapter synchronise automatiquement les paramètres de recherche entre l'app parent et l'embed. L'accessKey propage les droits d'accès : ce n'est **pas** une prop de `d-frame` (le composant n'a pas d'attribut `access-key`) mais un préfixe de l'id de la ressource dans le chemin de l'URL (`{accessKey}%3A{id}`), interprété côté data-fair — même mécanique pour `/data-fair/app/{accessKey}%3A{appId}`.

### Redimensionnement

Le redimensionnement des embeds d-frame remplace l'ancien `iframe-resizer` (chemin legacy sans `?d-frame=true`). Il repose sur un protocole natif : l'app **enfant** mesure ses éléments porteurs d'un attribut `data-iframe-height`, et le composant **parent** `d-frame` applique la hauteur reçue.

**Côté enfant** (l'app embarquée) — poser `data-iframe-height` sur le ou les éléments dont la hauteur doit piloter l'iframe :

```vue
<template>
  <v-container data-iframe-height>
    ...
  </v-container>
</template>
```

- `data-iframe-height="<offset>"` ajoute un décalage en pixels sous l'élément.
- `data-iframe-height="false"` / `"no"` neutralise l'élément.
- Le shim `d-frame-content` injecté par DataFair mesure le maximum des positions basses et envoie `df-child:height` au parent (`lib/DFrameContent.ts`). Le `data-iframe-height` est donc lu **même sans code app** : il suffit que l'app soit servie avec `?d-frame=true` et déclare `df:sync-state` ou `df:overflow`.

**Côté parent** (l'app qui intègre) — contrôler la politique de hauteur via l'attribut `resize` du `<d-frame>` :

| `resize` | Comportement |
|---|---|
| `auto` | Hauteur pilotée par les messages `df-child:height` de l'enfant (`data-iframe-height`). |
| `yes` | Même protocole, mais l'iframe est prête dès le premier message de hauteur. |
| `no` | Hauteur fixe : attribut `height`, sinon ratio d'aspect (`aspect-ratio`). |

```vue
<template>
  <d-frame
    :src="src"
    :adapter="dFrameAdapter"
    resize="auto"
  />
</template>
```

> **Règle** : `resize="auto"` seulement si l'enfant grandit (application en `df:overflow="true"`, formulaire `/embed/dataset/<id>/form`, qui pose `data-iframe-height`) ; sinon `resize="no"` avec `height` ou `aspect-ratio`. En `auto`, la hauteur annoncée par l'enfant **remplace** `height` et `aspect-ratio` (`updateStyle`, `DFrameElement.js`) : un formulaire dans un `<d-frame height="400px">` déborde. Le tableau `/embed/dataset/<id>/table` ne pose pas `data-iframe-height` (hauteur fixe, défilement interne).

> **Sans attribut `resize`, le mode vaut `auto`** (`DFrameElement.js`, `@data-fair/frame` 0.18) : un `<d-frame>` suit la hauteur annoncée par son contenu. Une app **à hauteur fixe** (`df:overflow="false"`, qui remplit son viewport et défile à l'intérieur) qui embarque une vue data-fair pose donc `resize="no"` sans `height` ni `aspect-ratio` : le `<d-frame>` occupe alors toute la hauteur de son conteneur (un enfant flex en `flex-grow-1` avec `min-height: 0`). Une telle app ne pose ni `data-iframe-height` ni `window.iFrameResizer`.

> **⚠️ Le parent décide, l'enfant annonce.** Une app qui déclare `df:overflow="true"` **annonce** qu'elle peut grandir, mais c'est le `resize` du `<d-frame>` parent qui **active** la prise en compte (`resize="auto"`). C'est ainsi que `app-dashboards` pilote ses éléments : il lit la meta `df:overflow` de l'app embarquée pour choisir entre hauteur contrainte et hauteur fluide (`src/components/element-dframe.vue`).

> Voir la documentation `@data-fair/frame` : `doc/pages/dynamic-height.vue` (tagging `data-iframe-height`, offset), `doc/pages/dynamic-src.vue` (variant vue-router) et `doc/pages/iframe-resizer.vue` (comparaison / rétro-ingénierie).
