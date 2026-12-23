<template>
  <v-tooltip
    v-if="showTooltip"
    location="top"
  >
    <template #activator="{ props: tooltipProps }">
      <v-avatar
        v-bind="tooltipProps"
        :size="size"
        :image="avatarUrl"
        :aria-label="label"
        role="img"
        class="bg-transparent"
      />
    </template>
    {{ label }}
  </v-tooltip>
  <v-avatar
    v-else
    :size="size"
    :image="avatarUrl"
    class="bg-transparent"
  />
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useDisplayOwner } from '@data-fair/lib-vue/owner.js'

const props = withDefaults(defineProps<{
  owner: Record<string, any>
  size?: number
  /** If true, a tooltip with the owner's name and department will be shown (default: true) */
  showTooltip?: boolean
  /** If true, the owner's name will be omitted from the tooltip when the department is present */
  omitOwnerName?: boolean
}>(), {
  size: 28,
  showTooltip: true,
  omitOwnerName: false
})

const { departmentLabel } = useDisplayOwner()

const avatarUrl = computed(() => {
  if (props.owner.department) return `/simple-directory/api/avatars/${props.owner.type}/${props.owner.id}/${props.owner.department}/avatar.png`
  else return `/simple-directory/api/avatars/${props.owner.type}/${props.owner.id}/avatar.png`
})

const label = computed(() => {
  let label = ''
  if (!props.omitOwnerName || !props.owner.department) label += props.owner.name
  if (props.owner.department) label += (!props.omitOwnerName ? ' - ' : '') + departmentLabel(props.owner.department, props.owner.departmentName)
  if (props.owner.role) label += ` (${props.owner.role})`
  return label
})
</script>
