<!-- adapted from https://github.com/data-fair/simple-directory/blob/master/ui/src/components/confirm-menu.vue -->
<template>
  <v-menu
    v-model="menu"
    :close-on-content-click="false"
    :location="location"
  >
    <template #activator="{ props }">
      <slot
        :props="props"
        name="activator"
      >
        <v-btn
          v-bind="props"
          :color="yesColor"
        >
          {{ buttonText || yesText }}
        </v-btn>
      </slot>
    </template>
    <v-card
      :width="500"
      data-iframe-height
    >
      <v-card-title>
        {{ title || t('confirmTitle') }}
      </v-card-title>
      <v-card-text>
        <v-alert
          v-if="alert"
          :color="yesColor"
          variant="outlined"
        >
          {{ alert }}
        </v-alert>
        <slot />
        <template v-if="checkText">
          <v-checkbox
            v-model="checked"
            :color="yesColor"
            :label="checkText"
            hide-details
          />
        </template>
      </v-card-text>
      <v-card-actions>
        <v-spacer />
        <v-btn
          variant="text"
          @click="menu = false"
        >
          {{ t('cancel') }}
        </v-btn>
        <v-btn
          :color="yesColor"
          :disabled="disabled || (!!checkText && !checked)"
          :loading="action.loading.value"
          variant="flat"
          @click="confirm"
        >
          {{ yesText }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-menu>
</template>

<i18n lang="yaml">
en:
  confirmTitle: Confirmation
  cancel: Cancel
fr:
  confirmTitle: Confirmation
  cancel: Annuler
</i18n>

<script setup lang="ts">
import type { PropType, Ref } from 'vue'
import type { VMenu } from 'vuetify/components'

// the object returned by useAsyncAction: its loading shows on the confirm button, an error keeps the menu open
type ConfirmAction = { execute: () => Promise<unknown>, loading: Readonly<Ref<boolean>>, error: Readonly<Ref<string | undefined>> }

const { action } = defineProps({
  action: { type: Object as PropType<ConfirmAction>, required: true },
  yesText: { type: String, required: true },
  title: { type: String, default: '' },
  alert: { type: String, default: '' },
  buttonText: { type: String, default: '' },
  checkText: { type: String, default: '' },
  yesColor: { type: String, default: 'primary' },
  location: { type: String as PropType<VMenu['location']>, default: undefined },
  disabled: { type: Boolean, default: false },
})

const { t } = useI18n()

const menu = defineModel<boolean>({ default: false })
const checked = ref(false)

watch(menu, () => {
  checked.value = false
})

const confirm = async () => {
  await action.execute()
  if (!action.error.value) menu.value = false
}
</script>
