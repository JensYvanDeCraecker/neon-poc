<script setup lang="ts">
import { Database, ArrowUpRight } from 'lucide-vue-next'

const props = defineProps<{ project: Project; orgSlug: string }>()

const { list: clusters } = useClusters(computed(() => props.project.id))
const stats = computed(() => {
  const healthy = clusters.value.filter((c) => c.status === 'healthy').length
  const provisioning = clusters.value.filter((c) => c.status === 'provisioning').length
  const degraded = clusters.value.filter((c) => c.status === 'degraded').length
  return { total: clusters.value.length, healthy, provisioning, degraded }
})

const to = computed(() => `/orgs/${props.orgSlug}/projects/${props.project.slug}`)
</script>

<template>
  <NuxtLink
    v-spotlight
    :to="to"
    class="group relative flex flex-col overflow-hidden rounded-xl border border-border bg-card/60 p-5 transition-all hover:border-primary/40 hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
  >
    <SpotlightGlow />

    <div class="flex items-start justify-between gap-3">
      <div class="min-w-0">
        <div class="flex items-baseline gap-2">
          <h3 class="truncate text-base font-semibold text-foreground">
            {{ project.name }}
          </h3>
          <span class="font-mono text-xs text-muted-foreground">/{{ project.slug }}</span>
        </div>
        <p class="mt-1 font-mono text-[0.7rem] uppercase tracking-wider text-muted-foreground">
          created <TimeAgo :iso="project.createdAt" />
        </p>
        <TagList v-if="project.tags.length" :tags="project.tags" :max="4" class="mt-3" />
      </div>
      <ArrowUpRight
        class="size-4 shrink-0 text-muted-foreground/70 transition-all group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary"
      />
    </div>

    <div class="mt-6 flex items-end justify-between">
      <div>
        <div class="font-mono text-[0.65rem] uppercase tracking-[0.18em] text-muted-foreground">
          Clusters
        </div>
        <div class="mt-1 flex items-baseline gap-2 font-mono">
          <span class="text-2xl font-semibold text-foreground tabular-nums">{{ stats.total }}</span>
          <div class="flex items-center gap-1.5 text-[0.7rem] uppercase">
            <span v-if="stats.healthy" class="flex items-center gap-1 text-primary">
              <span class="size-1.5 rounded-full bg-primary" />{{ stats.healthy }}
            </span>
            <span v-if="stats.provisioning" class="flex items-center gap-1 text-[var(--status-provisioning)]">
              <span class="size-1.5 rounded-full bg-[var(--status-provisioning)]" />{{ stats.provisioning }}
            </span>
            <span v-if="stats.degraded" class="flex items-center gap-1 text-[var(--status-degraded)]">
              <span class="size-1.5 rounded-full bg-[var(--status-degraded)]" />{{ stats.degraded }}
            </span>
          </div>
        </div>
      </div>
      <div class="flex items-center gap-1.5 text-muted-foreground">
        <Database class="size-3.5" />
        <span class="font-mono text-xs">pg</span>
      </div>
    </div>
  </NuxtLink>
</template>
