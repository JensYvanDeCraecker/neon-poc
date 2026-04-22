<script setup lang="ts">
defineProps<{ withWord?: boolean }>()
</script>

<template>
  <NuxtLink
    to="/"
    class="flex items-center gap-2 group outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
    aria-label="neon-poc home"
  >
    <span
      class="relative grid size-7 place-items-center rounded-[8px] border border-border bg-gradient-to-br from-card via-card to-background transition-colors group-hover:border-primary/50"
    >
      <span class="absolute inset-0 rounded-[8px] bg-primary/10 opacity-0 transition-opacity group-hover:opacity-100" />
      <svg viewBox="0 0 20 20" class="relative size-4" aria-hidden="true">
        <path
          d="M3 15 L3 5 L6 5 L14 13 L14 5 L17 5 L17 15 L14 15 L6 7 L6 15 Z"
          fill="currentColor"
          class="text-primary"
        />
      </svg>
    </span>
    <span v-if="withWord" class="hidden sm:flex items-baseline gap-1.5 leading-none">
      <span class="text-[0.95rem] font-semibold tracking-tight text-foreground">neon</span>
      <span class="font-mono text-[0.7rem] text-muted-foreground">/poc</span>
    </span>
  </NuxtLink>
</template>
