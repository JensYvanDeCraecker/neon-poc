<script setup lang="ts">
import { FolderInput, ArrowRight, Loader2, FolderGit2 } from 'lucide-vue-next'
import { toast } from 'vue-sonner'

const open = defineModel<boolean>('open', { required: true })

const props = defineProps<{
  cluster: Cluster
  /** The project the cluster currently lives in. */
  sourceProject: Project
  /** Used to list candidate target projects within the same org. */
  orgId: string
  /** URL slug for the org — needed to build the post-move navigation path. */
  orgSlug: string
}>()

const { move } = useClusters()
const { list: allProjects, clusterCount } = useProjects(toRef(() => props.orgId))

const candidates = computed(() =>
  allProjects.value.filter((p) => p.id !== props.sourceProject.id),
)

const selectedProjectId = ref<string | undefined>()
const pending = ref(false)
const error = ref<string | null>(null)

function reset() {
  selectedProjectId.value = undefined
  pending.value = false
  error.value = null
}

watch(open, (v) => {
  if (!v) reset()
  else selectedProjectId.value = candidates.value[0]?.id
})

async function submit() {
  if (!selectedProjectId.value) return
  error.value = null
  pending.value = true
  try {
    const updated = await move(props.cluster.id, selectedProjectId.value)
    const target = allProjects.value.find((p) => p.id === updated.projectId)!
    toast.success('Cluster moved', { description: `Now in ${target.name}` })
    open.value = false
    await navigateTo(
      `/orgs/${props.orgSlug}/projects/${target.slug}/clusters/${updated.name}`,
    )
    reset()
  }
  catch (err: any) {
    error.value = err?.message ?? 'Something went wrong'
  }
  finally {
    pending.value = false
  }
}
</script>

<template>
  <UiDialog v-model:open="open">
    <UiDialogContent class="sm:max-w-[520px]">
      <UiDialogHeader>
        <div class="mb-2 flex size-9 items-center justify-center rounded-lg bg-primary/15 text-primary">
          <FolderInput class="size-4" />
        </div>
        <UiDialogTitle>Move cluster</UiDialogTitle>
        <UiDialogDescription>
          Move <span class="font-mono text-foreground">{{ cluster.name }}</span>
          to another project within <span class="text-foreground">{{ sourceProject.name }}</span>'s organization.
          Databases move with the cluster.
        </UiDialogDescription>
      </UiDialogHeader>

      <!-- source → target summary -->
      <div class="flex items-center gap-3 rounded-lg border border-border/60 bg-background/40 px-3 py-2.5">
        <div class="flex min-w-0 flex-1 items-center gap-2">
          <FolderGit2 class="size-3.5 shrink-0 text-muted-foreground" />
          <span class="truncate text-sm text-muted-foreground">{{ sourceProject.name }}</span>
        </div>
        <ArrowRight class="size-3.5 shrink-0 text-muted-foreground" />
        <div class="flex min-w-0 flex-1 items-center gap-2">
          <FolderGit2 class="size-3.5 shrink-0 text-primary" />
          <span class="truncate text-sm font-medium text-foreground">
            {{ candidates.find((p) => p.id === selectedProjectId)?.name ?? '—' }}
          </span>
        </div>
      </div>

      <div v-if="!candidates.length" class="rounded-lg border border-dashed border-border bg-card/30 px-4 py-6 text-center">
        <p class="text-sm text-muted-foreground">No other projects in this organization.</p>
        <p class="mt-1 font-mono text-[0.7rem] text-muted-foreground">Create a project first to move this cluster into it.</p>
      </div>

      <div v-else>
        <div class="mb-2 font-mono text-[0.65rem] uppercase tracking-[0.18em] text-muted-foreground">
          Move to
        </div>
        <ul class="space-y-1.5">
          <li v-for="p in candidates" :key="p.id">
            <label
              :class="[
                'flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 transition-colors',
                selectedProjectId === p.id
                  ? 'border-primary/50 bg-primary/5'
                  : 'border-border bg-card/40 hover:bg-card',
              ]"
            >
              <input
                v-model="selectedProjectId"
                type="radio"
                :value="p.id"
                name="target-project"
                class="sr-only"
              >
              <span
                :class="[
                  'grid size-4 shrink-0 place-items-center rounded-full border-2',
                  selectedProjectId === p.id ? 'border-primary' : 'border-border',
                ]"
              >
                <span
                  v-if="selectedProjectId === p.id"
                  class="block size-1.5 rounded-full bg-primary"
                />
              </span>
              <div class="flex-1 min-w-0">
                <div class="flex items-baseline gap-2">
                  <span class="truncate text-sm font-medium text-foreground">{{ p.name }}</span>
                  <span class="font-mono text-[0.7rem] text-muted-foreground">/{{ p.slug }}</span>
                </div>
                <p class="font-mono text-[0.65rem] uppercase tracking-wider text-muted-foreground">
                  {{ clusterCount(p.id) }} cluster{{ clusterCount(p.id) === 1 ? '' : 's' }}
                </p>
              </div>
              <TagList v-if="p.tags.length" :tags="p.tags" :max="2" />
            </label>
          </li>
        </ul>
      </div>

      <p v-if="error" class="font-mono text-xs text-destructive">{{ error }}</p>

      <UiDialogFooter>
        <UiDialogClose as-child>
          <UiButton type="button" variant="ghost" :disabled="pending">Cancel</UiButton>
        </UiDialogClose>
        <UiButton
          type="button"
          :disabled="pending || !selectedProjectId || !candidates.length"
          @click="submit"
        >
          <Loader2 v-if="pending" class="size-3.5 animate-spin" />
          <FolderInput v-else class="size-3.5" />
          {{ pending ? 'Moving…' : 'Move cluster' }}
        </UiButton>
      </UiDialogFooter>
    </UiDialogContent>
  </UiDialog>
</template>
