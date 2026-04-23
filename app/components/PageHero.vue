<script setup lang="ts">
// The top-of-page hero used on every top-level page. Every hero in the app
// has the same anatomy, which this component encodes:
//
//   - `segments` + `title` props drive the breadcrumb and h1
//   - `#title-aside` slot — content placed inline with the title, on the
//     same baseline (CopyIdPill, status badge, …)
//   - `description` prop — tight paragraph text directly under the title
//     (mt-1, max-w-prose, muted). Use for scannable single-sentence copy.
//   - default slot — everything else below the title: tag strips, metadata
//     rows, stats bars, chip lists. Siblings in the slot are auto-spaced
//     mt-3 from the title/description and space-y-3 between each other.
//
// This matches the five existing heroes. See CLAUDE.md's "Reusable UI
// primitives" list.

defineProps<{
  segments: string[]
  title: string
  description?: string
}>()
</script>

<template>
  <section class="relative border-b border-border/80 bg-grid-fade">
    <div class="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 pb-8 pt-10">
      <PageBreadcrumb :segments="segments" />
      <div class="mt-1 flex flex-wrap items-baseline gap-3">
        <h1 class="text-3xl font-semibold tracking-tight text-foreground">{{ title }}</h1>
        <slot name="title-aside" />
      </div>
      <p v-if="description" class="mt-1 max-w-prose text-sm text-muted-foreground">
        {{ description }}
      </p>
      <div v-if="$slots.default" class="mt-3 space-y-3">
        <slot />
      </div>
    </div>
  </section>
</template>
