<script setup lang="ts">
const props = defineProps<{ status: ClusterStatus; variant?: 'default' | 'subtle' }>()

const config = computed(() => {
  switch (props.status) {
    case 'healthy':
      return { dot: 'bg-primary text-primary', label: 'healthy', ring: 'ring-primary/25', text: 'text-primary', tip: 'All instances are ready and accepting connections.' }
    case 'provisioning':
      return { dot: 'bg-[var(--status-provisioning)] text-[var(--status-provisioning)]', label: 'provisioning', ring: 'ring-[var(--status-provisioning)]/25', text: 'text-[var(--status-provisioning)]', tip: 'Setting up instances and storage. No connections yet.' }
    case 'degraded':
      return { dot: 'bg-[var(--status-degraded)] text-[var(--status-degraded)]', label: 'degraded', ring: 'ring-[var(--status-degraded)]/30', text: 'text-[var(--status-degraded)]', tip: 'Cluster is reachable but under resource pressure or missing replicas.' }
    case 'deleting':
      return { dot: 'bg-[var(--status-deleting)] text-[var(--status-deleting)]', label: 'deleting', ring: 'ring-[var(--status-deleting)]/30', text: 'text-[var(--status-deleting)]', tip: 'Cluster is being destroyed. Data will be lost.' }
  }
})

const shouldPulse = computed(() => props.status === 'healthy' || props.status === 'provisioning')
</script>

<template>
  <Hint :label="config.tip" :as-child="false">
    <span
      :class="[
        'inline-flex items-center gap-1.5 font-mono text-[0.7rem] uppercase tracking-wider cursor-default',
        variant === 'subtle' ? 'text-muted-foreground' : config.text,
      ]"
    >
      <span class="relative flex size-2 items-center justify-center">
        <span :class="['status-dot', config.dot]" v-if="shouldPulse" />
        <span v-else :class="['size-2 rounded-full', config.dot]" />
      </span>
      <span>{{ config.label }}</span>
    </span>
  </Hint>
</template>
