<script setup lang="ts">
// Shared header block used at the top of every create/confirm dialog on
// the prototype. Owns the icon-circle + title + description layout so
// callers don't re-author the same 4-line chrome per dialog.
//
//   <UiDialog v-model:open="open">
//     <UiDialogContent class="sm:max-w-[480px]">
//       <CreateDialogHeader
//         :icon="FolderPlus"
//         title="Create project"
//         description="Projects group Postgres clusters within an organization."
//       />
//       <form …>…</form>
//     </UiDialogContent>
//   </UiDialog>
//
// The icon is passed as a Vue component (e.g. `FolderPlus` from lucide-
// vue-next). For destructive dialogs pass `tone="danger"` to switch the
// icon circle from primary to destructive tint.

import type { Component } from 'vue'

withDefaults(defineProps<{
  icon: Component
  title: string
  description?: string
  tone?: 'default' | 'danger'
}>(), {
  tone: 'default',
})
</script>

<template>
  <UiDialogHeader>
    <div
      :class="[
        'mb-2 flex size-9 items-center justify-center rounded-lg',
        tone === 'danger' ? 'bg-destructive/15 text-destructive' : 'bg-primary/15 text-primary',
      ]"
    >
      <component :is="icon" class="size-4" />
    </div>
    <UiDialogTitle>{{ title }}</UiDialogTitle>
    <UiDialogDescription v-if="description || $slots.description">
      <slot name="description">{{ description }}</slot>
    </UiDialogDescription>
  </UiDialogHeader>
</template>
