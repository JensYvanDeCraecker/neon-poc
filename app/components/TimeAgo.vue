<script setup lang="ts">
// Renders a relative time string ("2h ago") wrapped in a tooltip showing the
// absolute timestamp. A common pattern in developer tools: the compact label
// scans quickly, the hover reveals the precise moment for log correlation.

const props = defineProps<{ iso: string }>()

const relative = computed(() => relativeTime(props.iso))
const absolute = computed(() => absoluteTime(props.iso))
</script>

<template>
  <Hint :label="absolute" :as-child="false">
    <span class="cursor-default">{{ relative }}</span>
  </Hint>
</template>
