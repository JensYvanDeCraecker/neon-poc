<script setup lang="ts">
// Card wrapper used for Settings-tab sections and the Move/Danger cards on
// the cluster detail page. The component owns the consistent chrome
// (rounded-xl border bg padding + heading + description), leaving the actual
// body content to the default slot.
//
//   <SettingsCard title="Cluster" description="Immutable in the prototype.">
//     <KVRow ... />
//     <KVRow ... />
//   </SettingsCard>
//
//   <SettingsCard
//     tone="danger"
//     title="Danger zone"
//     description="Deleting the cluster destroys all attached databases…"
//   >
//     <UiButton variant="destructive" size="sm" @click="…">
//       <Trash2 class="size-3.5" /> Delete cluster
//     </UiButton>
//   </SettingsCard>
//
// `tone` swaps the border, background, and title color to the destructive
// palette — no other difference.

withDefaults(defineProps<{
  title: string
  description?: string
  tone?: 'default' | 'danger'
}>(), {
  tone: 'default',
})
</script>

<template>
  <div
    :class="[
      'rounded-xl p-5',
      tone === 'danger'
        ? 'border border-destructive/30 bg-destructive/5'
        : 'border border-border bg-card/40',
    ]"
  >
    <h2
      :class="[
        'text-sm font-semibold',
        tone === 'danger' ? 'text-destructive' : 'text-foreground',
      ]"
    >
      {{ title }}
    </h2>
    <p v-if="description" class="mt-1 text-xs text-muted-foreground">
      {{ description }}
    </p>
    <div v-if="$slots.default" class="mt-4">
      <slot />
    </div>
  </div>
</template>
