<template>
  <v-empty-state
    :icon="mdiAlertCircleOutline"
    :headline="headline"
    :text="text"
  />
</template>

<script setup lang="ts">
import { computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { mdiAlertCircleOutline } from '@mdi/js'
import { reportApplicationError } from '@data-fair/lib-vue/application-error.js'

const { kind, field, detail, message, report = true } = defineProps<{
  /** a standard situation, its text is translated */
  kind?: 'incompleteConfig' | 'fieldNotFound' | 'fieldType' | 'datasetNotFound'
  /** label of the column, for fieldNotFound and fieldType */
  field?: string
  /** completes the standard text (replaces it for incompleteConfig) */
  detail?: string
  /** a free text for a case specific to the application, replaces the standard text */
  message?: string
  /** report the error to data-fair (POST /error), true by default */
  report?: boolean
}>()

const { t } = useI18n({ useScope: 'local' })

const headline = computed(() => t(kind === 'incompleteConfig' ? 'incompleteConfig' : 'cannotRender'))

const text = computed(() => {
  if (message) return message
  if (kind === 'incompleteConfig') return detail || t('incompleteConfigText')
  const standard = kind ? t(kind, { field: field ?? '' }) : ''
  return [standard, detail].filter(Boolean).join(' ')
})

watch(() => report && [headline.value, text.value].filter(Boolean).join('. '), (fullText) => {
  if (fullText) reportApplicationError(fullText)
}, { immediate: true })
</script>

<i18n lang="yaml">
fr:
  cannotRender: Cette visualisation ne peut pas s'afficher
  incompleteConfig: Configuration incomplète
  incompleteConfigText: Complétez la configuration de cette visualisation.
  fieldNotFound: La colonne « {field} » est introuvable dans le jeu de données.
  fieldType: La colonne « {field} » n'a plus le type attendu.
  datasetNotFound: Le jeu de données de cette visualisation est introuvable.
en:
  cannotRender: This visualization cannot be displayed
  incompleteConfig: Incomplete configuration
  incompleteConfigText: Complete the configuration of this visualization.
  fieldNotFound: The column "{field}" cannot be found in the dataset.
  fieldType: The column "{field}" no longer has the expected type.
  datasetNotFound: The dataset of this visualization cannot be found.
</i18n>
