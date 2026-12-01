<template>
  <div
    id="df-navigation-right-target"
    class="position-sticky top-0 flex-shrink-0 align-self-start overflow-y-auto pt-6"
  />
</template>

<script lang="ts">
import { ref, onUnmounted } from 'vue'

// read by navigation-right.vue to render into the target instead of a drawer
export const hasNavigationRightTarget = ref(false)
</script>

<script setup lang="ts">
hasNavigationRightTarget.value = true
onUnmounted(() => { hasNavigationRightTarget.value = false })
</script>

<style>
/* the width of a vuetify navigation drawer, the height of the scroller and not of the window (app bars) */
#df-navigation-right-target {
  width: 256px;
  max-height: 100%;
}
#df-navigation-right-target:empty {
  display: none;
}
/* the content and the panel side by side inside the scroller */
.v-main__scroller:has(> #df-navigation-right-target) {
  display: flex;
}
</style>
