<script setup lang="ts">
import { Database, MoreHorizontal, Copy, Trash2 } from 'lucide-vue-next'
import { toast } from 'vue-sonner'

const props = defineProps<{ project: Project; orgSlug: string }>()
const emit = defineEmits<{
  (e: 'request-delete', project: Project): void
}>()

const { list: clusters } = useClusters(computed(() => props.project.id))
const stats = computed(() => {
  const healthy = clusters.value.filter((c) => c.status === 'healthy').length
  const provisioning = clusters.value.filter((c) => c.status === 'provisioning').length
  const degraded = clusters.value.filter((c) => c.status === 'degraded').length
  return { total: clusters.value.length, healthy, provisioning, degraded }
})

const to = computed(() => `/orgs/${props.orgSlug}/projects/${props.project.slug}`)

const copiedId = useCopyFeedback()
async function copyProjectId() {
  try {
    await navigator.clipboard.writeText(props.project.id)
    copiedId.flash()
  } catch {
    toast.error('Copy failed')
  }
}
</script>

<template>
  <!-- The card is a "click anywhere to open" surface with a secondary context
       menu. We can't wrap the whole thing in <NuxtLink> because the dropdown
       trigger is a <button>, and <a><button/></a> is invalid HTML. Instead the
       wrapper is a plain <div>, and a transparent <NuxtLink> sits last-in-DOM
       as an absolute-positioned overlay so it stacks above the content siblings
       and catches clicks. The dropdown trigger uses `z-10` to sit above that
       overlay. -->
  <div
    v-spotlight
    class="group relative flex flex-col overflow-hidden rounded-xl border border-border bg-card/60 p-5 transition-all hover:border-primary/40 hover:bg-card focus-within:border-primary/40"
  >
    <SpotlightGlow />

    <div class="flex items-start justify-between gap-3">
      <div class="min-w-0 pr-8">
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

    <!-- Click overlay: last-in-DOM so it stacks above the content siblings. -->
    <NuxtLink
      :to="to"
      class="absolute inset-0 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      :aria-label="`Open project ${project.name}`"
    />

    <!-- Context menu: z-10 to sit above the NuxtLink overlay. Do NOT wrap the
         trigger in <Hint> — Tooltip's `as-child` and DropdownMenu's `as-child`
         both try to adopt the same <button>, and the menu's click handler gets
         lost. aria-label on the button carries the same information. -->
    <UiDropdownMenu>
      <UiDropdownMenuTrigger as-child>
        <button
          type="button"
          class="absolute right-3 top-3 z-10 grid size-7 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          :aria-label="`Actions for ${project.name}`"
        >
          <MoreHorizontal class="size-3.5" />
        </button>
      </UiDropdownMenuTrigger>
      <UiDropdownMenuContent align="end" class="w-[180px]">
        <UiDropdownMenuItem @select="navigateTo(to)">
          Open
        </UiDropdownMenuItem>
        <UiDropdownMenuItem @select="copyProjectId">
          <Copy class="size-3.5" />
          {{ copiedId.copied.value ? 'Copied' : 'Copy project ID' }}
        </UiDropdownMenuItem>
        <UiDropdownMenuSeparator />
        <UiDropdownMenuItem
          class="text-destructive focus:text-destructive"
          @select="emit('request-delete', project)"
        >
          <Trash2 class="size-3.5" />
          Delete project…
        </UiDropdownMenuItem>
      </UiDropdownMenuContent>
    </UiDropdownMenu>
  </div>
</template>
