<script setup lang="ts">
// Monospace, uppercase, tracked-out breadcrumb used above hero titles.
// Visually it reads as the "path" to the current page: separators are muted
// slashes, the last segment takes the primary accent, and any middle segments
// use the foreground/80 tier. For 3+-segment trails the first segment is
// dimmed one step further (`text-muted-foreground`) because it typically
// plays the role of a category label (`Project`, `Cluster`) that shouldn't
// compete visually with the actual path identifiers that follow it.

const props = defineProps<{ segments: string[] }>()

function segmentClass(i: number): string {
  const isLast = i === props.segments.length - 1
  if (isLast) return 'text-primary'
  if (props.segments.length >= 3 && i === 0) return 'text-muted-foreground'
  return 'text-foreground/80'
}
</script>

<template>
  <div
    class="flex items-center gap-2 font-mono text-[0.7rem] uppercase tracking-[0.2em] text-muted-foreground"
  >
    <template v-for="(segment, i) in segments" :key="i">
      <span v-if="i > 0" class="text-border">/</span>
      <span :class="segmentClass(i)">{{ segment }}</span>
    </template>
  </div>
</template>
