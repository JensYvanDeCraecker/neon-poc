<script setup lang="ts">
// Shared empty-container card used across list tabs and fallback panels.
//
// Two variants:
//   - `initial` (default): tall (py-16), renders an icon circle, title,
//     description, and an optional CTA in the default slot.
//   - `filter`: shorter (py-12), intended for "no results for this query"
//     states. Render the message via the default slot or the `description`
//     prop.
//
// Usage:
//   <EmptyState :icon="Cpu" title="No clusters yet"
//               description="Provision your first Postgres cluster…">
//     <UiButton @click="createOpen = true">
//       <Plus class="size-3.5" /> New cluster
//     </UiButton>
//   </EmptyState>
//
//   <EmptyState variant="filter">
//     No clusters match <span class="font-mono text-foreground">"{{ q }}"</span>.
//   </EmptyState>

import type { Component } from 'vue'

withDefaults(defineProps<{
  variant?: 'initial' | 'filter'
  icon?: Component
  title?: string
  description?: string
}>(), {
  variant: 'initial',
})
</script>

<template>
  <div
    :class="[
      'rounded-xl border border-dashed border-border bg-card/30 px-6 sm:px-8 text-center',
      variant === 'filter' ? 'py-12' : 'py-16',
    ]"
  >
    <template v-if="variant === 'initial'">
      <div
        v-if="icon"
        class="mx-auto flex size-12 items-center justify-center rounded-xl bg-primary/10 text-primary"
      >
        <component :is="icon" class="size-5" />
      </div>
      <h3 v-if="title" class="mt-3 text-base font-semibold text-foreground">{{ title }}</h3>
      <p v-if="description" class="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
        {{ description }}
      </p>
      <div v-if="$slots.default" class="mt-5">
        <slot />
      </div>
    </template>
    <template v-else>
      <p class="text-sm text-muted-foreground">
        <slot>{{ description }}</slot>
      </p>
    </template>
  </div>
</template>
