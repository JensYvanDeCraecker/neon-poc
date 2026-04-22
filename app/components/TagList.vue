<script setup lang="ts">
// Read-only display of tag pills. Keeps the visual language consistent
// wherever tags appear — project card, hero, cluster row, settings.
//
// Pass `:max` to cap the visible count and show "+N" for the overflow.
// `size` toggles between the compact pill (tables, cards) and the
// slightly roomier hero variant.

const props = withDefaults(defineProps<{
  tags: string[]
  max?: number
  size?: 'sm' | 'md'
}>(), {
  size: 'sm',
})

const visible = computed(() => (props.max ? props.tags.slice(0, props.max) : props.tags))
const overflow = computed(() =>
  props.max ? Math.max(0, props.tags.length - props.max) : 0,
)

const pillClass = computed(() =>
  props.size === 'md'
    ? 'px-2 py-0.5 text-[0.7rem]'
    : 'px-1.5 py-0.5 text-[0.65rem]',
)
</script>

<template>
  <ul v-if="tags.length" class="inline-flex flex-wrap items-center gap-1">
    <li
      v-for="tag in visible"
      :key="tag"
      :class="[
        'inline-flex items-center rounded-md border border-border/80 bg-muted/40 font-mono uppercase tracking-wider text-muted-foreground',
        pillClass,
      ]"
    >
      {{ tag }}
    </li>
    <li v-if="overflow">
      <Hint :label="tags.slice(max).join(', ')">
        <span class="font-mono text-[0.65rem] text-muted-foreground cursor-default">
          +{{ overflow }}
        </span>
      </Hint>
    </li>
  </ul>
</template>
