<script setup lang="ts">
// Search input + right-aligned action button row. Used above every list
// table/grid on the prototype (projects grid, members table, clusters
// table, databases table).
//
//   <ListHeader v-model="query" placeholder="Find a cluster by name, tag, status…">
//     <UiButton @click="createOpen = true">
//       <Plus class="size-3.5" /> New cluster
//     </UiButton>
//   </ListHeader>
//
// The default slot is the action button (or an empty slot if no action).
// The search input is always rendered.

import { Search } from 'lucide-vue-next'

const model = defineModel<string>({ required: true })

withDefaults(defineProps<{
  placeholder?: string
}>(), {
  placeholder: 'Search…',
})
</script>

<template>
  <div class="flex flex-wrap items-center gap-3">
    <div class="relative min-w-0 max-w-sm flex-1">
      <Search class="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
      <input
        v-model="model"
        type="text"
        :placeholder="placeholder"
        :aria-label="placeholder"
        class="h-9 w-full rounded-lg border border-border bg-card/60 pl-9 pr-3 text-sm outline-none placeholder:text-muted-foreground/70 focus:border-ring focus:ring-2 focus:ring-ring/50"
      >
    </div>
    <div v-if="$slots.default" class="ml-auto">
      <slot />
    </div>
  </div>
</template>
