<script setup lang="ts">
const props = defineProps<{
  label: string
  value: number
  suffix?: string
  sub?: string
  accent?: 'ok' | 'warn'
}>()

const pct = computed(() => (props.suffix === '%' ? Math.min(100, Math.max(0, props.value)) : null))
const trackColor = computed(() =>
  props.accent === 'warn'
    ? 'bg-[var(--status-provisioning)]'
    : 'bg-primary',
)
</script>

<template>
  <div class="group relative overflow-hidden rounded-xl border border-border bg-card/40 p-4 transition-colors hover:bg-card/70">
    <div class="font-mono text-[0.65rem] uppercase tracking-[0.18em] text-muted-foreground">{{ label }}</div>
    <div class="mt-2 flex items-baseline gap-1">
      <span class="font-mono text-2xl font-semibold tabular-nums text-foreground">{{ value }}</span>
      <span v-if="suffix" class="font-mono text-sm text-muted-foreground">{{ suffix }}</span>
    </div>
    <p v-if="sub" class="mt-0.5 font-mono text-[0.65rem] text-muted-foreground">{{ sub }}</p>
    <!-- Progress track for percentage metrics -->
    <div v-if="pct !== null" class="mt-3 h-1 w-full overflow-hidden rounded-full bg-muted">
      <div
        :class="['h-full rounded-full transition-all duration-500', trackColor]"
        :style="{ width: `${pct}%` }"
      />
    </div>
  </div>
</template>
