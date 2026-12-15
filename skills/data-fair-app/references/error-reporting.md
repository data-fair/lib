# Signaler qu'on ne peut pas s'afficher

Une application qui ne peut pas s'afficher le montre au visiteur et le signale à data-fair, toujours de la même façon. Le visiteur voit un message clair au lieu d'un écran vide, et le propriétaire de l'application l'apprend sans tomber dessus par hasard.

## La règle

Quand l'application ne peut pas s'afficher :

1. elle affiche `@data-fair/lib-vuetify/application-error.vue` à la place de la visualisation ;
2. ce composant signale le message à data-fair (`POST {application.href}/error`) par `reportApplicationError` de `@data-fair/lib-vue/application-error.js`, dans tous les modes, en brouillon comme sur l'application publiée ;
3. elle appelle `triggerCapture` sur ce chemin, comme sur tout chemin terminal (`capture.md`).

Ne jamais appeler `POST /error` à la main, ni le réserver au mode brouillon : c'est data-fair qui décide de ce que devient le signalement selon qui ouvre l'application.

| Qui ouvre l'application | Ce que devient le signalement |
|---|---|
| Un admin, dans le formulaire de configuration (`draft=true`) | `errorMessageDraft` : message au-dessus du formulaire, bouton Valider désactivé |
| Un admin, sur l'application publiée (back-office, ou connecté sur un portail) | `status: 'error'`, `errorMessage` et une notification, jusqu'à la prochaine écriture de la config (revalider la même suffit une fois le dataset réparé) |
| Un visiteur sans le droit de modifier la config | 403, ignoré sans bruit par `reportApplicationError` |
| L'aperçu de l'assistant | le message est dans le rapport de l'aperçu ; hors brouillon, l'application passe aussi en erreur si l'utilisateur peut modifier la config |

## Les situations

| `kind` | Quand | Texte affiché |
|---|---|---|
| `incompleteConfig` | aucun dataset choisi, champ obligatoire vide, combinaison de réglages impossible | titre « Configuration incomplète », texte = `detail` (ce qu'il faut choisir) |
| `fieldNotFound` | une colonne citée par la config n'existe plus dans le dataset | « La colonne « {field} » est introuvable dans le jeu de données. » |
| `fieldType` | une colonne citée par la config n'a plus le type attendu | « La colonne « {field} » n'a plus le type attendu. » |
| `datasetNotFound` | le dataset de l'application a été supprimé (404 sur la première requête de données) | « Le jeu de données de cette visualisation est introuvable. » |

Props du composant :

- `kind` : une des situations ci-dessus, texte traduit en français et en anglais ;
- `field` : libellé de la colonne pour `fieldNotFound` et `fieldType` (le `label` gardé dans la config, la clé à défaut) ;
- `detail` : complète le texte standard (le remplace pour `incompleteConfig`) ;
- `message` : texte libre pour un cas propre à l'application, remplace le texte standard ;
- `report` : `true` par défaut ; `false` seulement pour un état que le propriétaire ne peut pas corriger (voir plus bas).

Le message signalé est « titre. texte », dans la langue de la personne qui ouvre l'application.

## Les colonnes : au cas par cas

data-fair rafraîchit le `schema` de `configuration.datasets` quand il sert l'application (`refreshConfigDatasetsRefs`, `api/src/applications/utils.ts`) : `window.APPLICATION.configuration.datasets[i].schema` est le schéma actuel, sans requête de plus. Une colonne renommée ou supprimée depuis le paramétrage en est absente.

Le schéma n'est présent que si le sélecteur de dataset du `config-schema.json` le demande (`select=id,title,schema` dans l'URL de `getItems`, et `schema` dans les `properties` de l'item). Sans lui, le contrôle des colonnes est inactif en production alors que les tests sur mocks passent. Schéma absent : ne rien bloquer.

Chaque application décide quelles colonnes l'empêchent de s'afficher :

- un graphique qui perd la colonne de son axe ou de sa valeur ne peut plus rien montrer : `fieldNotFound` ;
- une légende de carte qui perd la colonne de sa couleur est fausse : `fieldNotFound` ;
- une fiche de carte qui perd un champ secondaire reste utilisable : ne pas bloquer, afficher la fiche sans ce champ et retirer la colonne de la requête.

data-fair répond 400 à toute la requête dès qu'une seule colonne citée est inconnue (`select`, `sort`, `field`, `metric_field`, `extra_metrics`, filtre). Une colonne secondaire envoyée dans la requête principale bloque donc aussi, tant qu'elle n'en est pas retirée. Cela vaut pour les filtres prédéfinis qui produisent un paramètre (`Object.keys(filters2params([filter])).length`) ; les filtres par concept (`_c_`) sont ignorés par l'API quand ils ne correspondent à rien. Ne jamais bloquer sur une colonne calculée (clé en `_`, comme `_i`), elle peut manquer au schéma.

Vérifier avant la première requête de données, l'application afficherait sinon ce refus comme une panne. Exemple, dans le `createConfig` de l'application :

```ts
const missingField = computed(() => {
  const keys = schema.value?.map(p => p.key)
  if (!keys || error.value) return undefined
  const filters = (config.value.filters ?? []).filter(f => Object.keys(filters2params([f])).length)
  return [config.value.sourceField, config.value.targetField, ...filters.map(f => f.field)]
    .find(f => f?.key && !f.key.startsWith('_') && !keys.includes(f.key))
})
```

## Le dataset supprimé

La première requête de données répond 404 (et les autres aussi : une application qui en envoie plusieurs applique ceci à chacune, sinon une notification technique s'ajoute à l'écran d'erreur). Passer `notifError: false` à cette requête `useFetch`, afficher `datasetNotFound` sur un 404 et garder la notification pour les autres échecs :

```ts
const { data, error: fetchError } = useFetch(url, { query, notifError: false })
const datasetNotFound = computed(() => fetchError.value?.status === 404)
const { sendUiNotif } = useUiNotif()
watch(fetchError, (err) => {
  if (err && !datasetNotFound.value) sendUiNotif({ msg: '', error: err })
})
```

## Ce qu'on ne signale jamais

Seul ce que le propriétaire peut corriger lui est signalé. Pour le reste, afficher un état sans signaler (`report: false`, ou un autre composant) :

- les droits du visiteur : un 401 ou 403 sur les données dépend de la personne qui regarde, l'application affiche « accès réservé » ;
- le navigateur du visiteur (WebGL absent, par exemple) : un message de compatibilité ;
- les pannes passagères (5xx, réseau, délai dépassé) : la notification habituelle ;
- les bugs de l'application : ils sont pour les développeurs.

## Tests e2e

Le mock de `setupMocks` répond 204 à `POST {application.href}/error` (`snippets/e2e-fixtures.ts`) : sans lui, chaque test d'erreur laisse une requête en échec dans la console. Un test par situation gérée, qui vérifie le texte affiché et le message signalé :

```ts
test('a configured column the dataset no longer has', async ({ page }) => {
  const app = buildApplication(baseConfig({ sourceField: { key: 'commune', label: 'Commune' } }))
  const reports = collectReports(page, app)
  await setupMocks(page, app)
  await page.goto('/app/')
  await expect(page.locator('.v-empty-state__text')).toHaveText('La colonne « Commune » est introuvable dans le jeu de données.')
  await expect.poll(() => reports).toEqual(["Cette visualisation ne peut pas s'afficher. La colonne « Commune » est introuvable dans le jeu de données."])
})
```
