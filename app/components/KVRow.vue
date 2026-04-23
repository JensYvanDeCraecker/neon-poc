<script setup lang="ts">
defineProps<{
  label: string
  value?: string
  mono?: boolean
  small?: boolean
}>()
</script>

<template>
  <div class="flex items-center justify-between gap-4 rounded-lg border border-border/60 bg-background/40 px-3 py-2">
    <span class="font-mono text-[0.7rem] uppercase tracking-wider text-muted-foreground">{{ label }}</span>
    <span
      :class="[
        'truncate text-right',
        mono ? 'font-mono' : '',
        small ? 'text-xs text-muted-foreground' : 'text-sm text-foreground',
      ]"
    >
      <slot>{{ value }}</slot>
    </span>
  </div>
</template>
