<script setup lang="ts">
import {
  Plus, Database, MoreHorizontal, Trash2, Cpu, Settings, FolderInput, Search,
} from 'lucide-vue-next'
import { toast } from 'vue-sonner'

const route = useRoute()
const orgSlug = computed(() => route.params.orgSlug as string)
const projectSlug = computed(() => route.params.projectSlug as string)

const { findBySlug: findOrg } = useOrgs()
const org = computed(() => findOrg(orgSlug.value))

const { findBySlug: findProject, remove: removeProject, update: updateProject } = useProjects()
const project = computed(() =>
  org.value ? findProject(org.value.id, projectSlug.value) : undefined,
)

const { list: clusters, remove: removeCluster, databaseCount } = useClusters(
  computed(() => project.value?.id),
)

const clusterQuery = ref('')
const filteredClusters = computed(() => {
  const q = clusterQuery.value.trim().toLowerCase()
  if (!q) return clusters.value
  return clusters.value.filter((c) =>
    c.name.toLowerCase().includes(q) ||
    c.tags.some((t) => t.includes(q)) ||
    c.status.includes(q) ||
    String(c.pgVersion).includes(q),
  )
})

const createOpen = ref(false)
const deleteClusterTarget = ref<Cluster | null>(null)
const deleteClusterOpen = ref(false)
const deleteProjectOpen = ref(false)
const moveClusterTarget = ref<Cluster | null>(null)
const moveClusterOpen = ref(false)

function askDeleteCluster(cluster: Cluster) {
  deleteClusterTarget.value = cluster
  deleteClusterOpen.value = true
}
watch(deleteClusterOpen, (v) => { if (!v) deleteClusterTarget.value = null })

function askMoveCluster(cluster: Cluster) {
  moveClusterTarget.value = cluster
  moveClusterOpen.value = true
}
watch(moveClusterOpen, (v) => { if (!v) moveClusterTarget.value = null })

const activeTab = ref<'clusters' | 'settings'>('clusters')

async function doDeleteCluster() {
  if (!deleteClusterTarget.value) return
  const name = deleteClusterTarget.value.name
  await removeCluster(deleteClusterTarget.value.id)
  toast.success('Cluster deleted', { description: name })
  deleteClusterTarget.value = null
}

async function doDeleteProject() {
  if (!project.value || !org.value) return
  const name = project.value.name
  await removeProject(project.value.id)
  toast.success('Project deleted', { description: name })
  await navigateTo(`/orgs/${org.value.slug}/projects`)
}

// Wrap project.tags in a writable computed so v-model on TagInput pushes the
// full new array through updateProject(). TagInput only emits on commit (Enter
// / comma / space / blur), so this fires once per edit, not per keystroke.
const projectTagsModel = computed<string[]>({
  get: () => project.value?.tags ?? [],
  set: (next) => {
    if (!project.value) return
    updateProject(project.value.id, { tags: next }).then(() => {
      toast.success('Project tags updated')
    })
  },
})

// Dropdown-menu copy: the menu dismisses on select so there's no element to
// flash a tooltip against — a toast is the only visible confirmation.
async function copyClusterId(id: string) {
  try {
    await navigator.clipboard.writeText(id)
    toast.success('Copied cluster ID')
  } catch {
    toast.error('Copy failed')
  }
}
</script>

<template>
  <div v-if="project && org" class="relative">
    <!-- Hero -->
    <section class="relative border-b border-border/80 bg-grid-fade">
      <div class="mx-auto flex max-w-[1280px] flex-col gap-6 px-4 sm:px-6 lg:px-8 pb-8 pt-10">
        <div class="flex flex-wrap items-start justify-between gap-4">
          <div class="min-w-0">
            <div class="flex items-center gap-2 font-mono text-[0.7rem] uppercase tracking-[0.2em] text-muted-foreground">
              <span>Project</span>
              <span class="text-border">/</span>
              <span class="text-foreground/80">{{ org.slug }}</span>
              <span class="text-border">/</span>
              <span class="text-primary">{{ project.slug }}</span>
            </div>
            <div class="mt-1 flex items-baseline gap-3">
              <h1 class="text-3xl font-semibold tracking-tight text-foreground">{{ project.name }}</h1>
              <CopyIdPill :value="project.id" label="Copy project ID" />
            </div>
            <TagList v-if="project.tags.length" :tags="project.tags" size="md" class="mt-3" />
          </div>
        </div>
      </div>
    </section>

    <section class="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-6">
      <!-- Tabs -->
      <UiTabs v-model="activeTab" class="w-full">
        <UiTabsList class="bg-transparent border-b border-border/80 rounded-none w-full justify-start p-0 h-auto">
          <UiTabsTrigger
            value="clusters"
            class="rounded-none border-b-2 border-transparent bg-transparent px-4 py-2.5 text-sm text-muted-foreground data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-foreground data-[state=active]:shadow-none"
          >
            <Cpu class="size-3.5" /> Clusters
            <span class="ml-1 rounded-sm bg-muted px-1 font-mono text-[0.65rem] text-muted-foreground">{{ clusters.length }}</span>
          </UiTabsTrigger>
          <UiTabsTrigger
            value="settings"
            class="rounded-none border-b-2 border-transparent bg-transparent px-4 py-2.5 text-sm text-muted-foreground data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-foreground data-[state=active]:shadow-none"
          >
            <Settings class="size-3.5" /> Settings
          </UiTabsTrigger>
        </UiTabsList>

        <UiTabsContent value="clusters" class="mt-6">
          <div class="flex flex-wrap items-center gap-3">
            <div class="relative min-w-0 max-w-sm flex-1">
              <Search class="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                v-model="clusterQuery"
                type="text"
                placeholder="Find a cluster by name, tag, status…"
                class="h-9 w-full rounded-lg border border-border bg-card/60 pl-9 pr-3 text-sm outline-none placeholder:text-muted-foreground/70 focus:border-ring focus:ring-2 focus:ring-ring/50"
              >
            </div>
            <div class="ml-auto">
              <UiButton @click="createOpen = true">
                <Plus class="size-3.5" />
                New cluster
              </UiButton>
            </div>
          </div>
          <div v-if="filteredClusters.length" class="mt-4 overflow-x-auto rounded-xl border border-border bg-card/30">
            <table class="w-full min-w-[760px] text-sm">
              <thead>
                <tr class="border-b border-border text-left">
                  <th class="px-4 py-2.5 font-mono text-[0.65rem] uppercase tracking-wider text-muted-foreground">Name</th>
                  <th class="px-4 py-2.5 font-mono text-[0.65rem] uppercase tracking-wider text-muted-foreground">Status</th>
                  <th class="px-4 py-2.5 font-mono text-[0.65rem] uppercase tracking-wider text-muted-foreground">Version</th>
                  <th class="px-4 py-2.5 font-mono text-[0.65rem] uppercase tracking-wider text-muted-foreground">Instances</th>
                  <th class="px-4 py-2.5 font-mono text-[0.65rem] uppercase tracking-wider text-muted-foreground">Storage</th>
                  <th class="px-4 py-2.5 font-mono text-[0.65rem] uppercase tracking-wider text-muted-foreground">Databases</th>
                  <th class="px-4 py-2.5 font-mono text-[0.65rem] uppercase tracking-wider text-muted-foreground">Tags</th>
                  <th class="px-4 py-2.5 font-mono text-[0.65rem] uppercase tracking-wider text-muted-foreground">Created</th>
                  <th class="px-4 py-2.5"></th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="cluster in filteredClusters"
                  :key="cluster.id"
                  class="border-b border-border/60 last:border-b-0 transition-colors hover:bg-card/60"
                >
                  <td class="px-4 py-2.5">
                    <NuxtLink
                      :to="`/orgs/${orgSlug}/projects/${projectSlug}/clusters/${cluster.name}`"
                      class="flex items-center gap-2 text-foreground hover:text-primary"
                    >
                      <span class="grid size-6 place-items-center rounded-md bg-primary/15 text-primary">
                        <Database class="size-3" />
                      </span>
                      <span class="font-medium">{{ cluster.name }}</span>
                    </NuxtLink>
                  </td>
                  <td class="px-4 py-2.5">
                    <ClusterStatusBadge :status="cluster.status" />
                  </td>
                  <td class="px-4 py-2.5">
                    <span class="font-mono text-xs text-muted-foreground">Postgres {{ cluster.pgVersion }}</span>
                  </td>
                  <td class="px-4 py-2.5">
                    <span class="font-mono text-xs text-muted-foreground">
                      {{ cluster.readyReplicas }} / {{ cluster.instances }}
                    </span>
                  </td>
                  <td class="px-4 py-2.5">
                    <span class="font-mono text-xs text-muted-foreground">
                      {{ cluster.storageGib }}<template v-if="cluster.walStorageGib"> + {{ cluster.walStorageGib }}</template> GiB
                    </span>
                  </td>
                  <td class="px-4 py-2.5">
                    <span class="font-mono text-xs text-muted-foreground">{{ databaseCount(cluster.id) }}</span>
                  </td>
                  <td class="px-4 py-2.5">
                    <TagList v-if="cluster.tags.length" :tags="cluster.tags" :max="2" />
                    <span v-else class="font-mono text-[0.65rem] text-muted-foreground">—</span>
                  </td>
                  <td class="px-4 py-2.5">
                    <span class="font-mono text-xs text-muted-foreground">
                      <TimeAgo :iso="cluster.createdAt" />
                    </span>
                  </td>
                  <td class="px-4 py-2.5 text-right">
                    <UiDropdownMenu>
                      <Hint label="More actions">
                        <UiDropdownMenuTrigger as-child>
                          <button
                            type="button"
                            class="grid size-7 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                          >
                            <MoreHorizontal class="size-3.5" />
                          </button>
                        </UiDropdownMenuTrigger>
                      </Hint>
                      <UiDropdownMenuContent align="end" class="w-[180px]">
                        <UiDropdownMenuItem @select="navigateTo(`/orgs/${orgSlug}/projects/${projectSlug}/clusters/${cluster.name}`)">
                          Open
                        </UiDropdownMenuItem>
                        <UiDropdownMenuItem @select="copyClusterId(cluster.id)">
                          Copy cluster ID
                        </UiDropdownMenuItem>
                        <UiDropdownMenuItem @select="askMoveCluster(cluster)">
                          <FolderInput class="size-3.5" /> Move to project…
                        </UiDropdownMenuItem>
                        <UiDropdownMenuSeparator />
                        <UiDropdownMenuItem
                          class="text-destructive focus:text-destructive"
                          @select="askDeleteCluster(cluster)"
                        >
                          <Trash2 class="size-3.5" /> Delete cluster
                        </UiDropdownMenuItem>
                      </UiDropdownMenuContent>
                    </UiDropdownMenu>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <!-- Has clusters, but none match the current query -->
          <div
            v-else-if="clusters.length"
            class="mt-4 rounded-xl border border-dashed border-border bg-card/30 px-6 sm:px-8 py-12 text-center"
          >
            <p class="text-sm text-muted-foreground">
              No clusters match <span class="font-mono text-foreground">"{{ clusterQuery }}"</span>.
            </p>
          </div>
          <!-- No clusters at all -->
          <div v-else class="mt-4 rounded-xl border border-dashed border-border bg-card/30 px-6 sm:px-8 py-16 text-center">
            <div class="mx-auto flex size-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Cpu class="size-5" />
            </div>
            <h3 class="mt-3 text-base font-semibold text-foreground">No clusters yet</h3>
            <p class="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
              Provision your first Postgres cluster to start storing data in this project.
            </p>
            <div class="mt-5">
              <UiButton @click="createOpen = true">
                <Plus class="size-3.5" />
                New cluster
              </UiButton>
            </div>
          </div>
        </UiTabsContent>

        <UiTabsContent value="settings" class="mt-6">
          <div class="grid gap-4 lg:grid-cols-3">
            <div class="rounded-xl border border-border bg-card/40 p-5 lg:col-span-2">
              <h3 class="text-sm font-semibold text-foreground">General</h3>
              <p class="mt-1 text-xs text-muted-foreground">Project metadata. Renames and slug changes are post-MVP.</p>
              <div class="mt-4 space-y-3">
                <div class="flex items-center justify-between rounded-lg border border-border/60 bg-background/50 px-3 py-2">
                  <span class="font-mono text-[0.7rem] uppercase tracking-wider text-muted-foreground">Name</span>
                  <span class="text-sm text-foreground">{{ project.name }}</span>
                </div>
                <div class="flex items-center justify-between rounded-lg border border-border/60 bg-background/50 px-3 py-2">
                  <span class="font-mono text-[0.7rem] uppercase tracking-wider text-muted-foreground">Slug</span>
                  <span class="font-mono text-sm text-foreground">{{ project.slug }}</span>
                </div>
                <div class="flex items-center justify-between rounded-lg border border-border/60 bg-background/50 px-3 py-2">
                  <span class="font-mono text-[0.7rem] uppercase tracking-wider text-muted-foreground">Project ID</span>
                  <span class="font-mono text-xs text-muted-foreground">{{ project.id }}</span>
                </div>
                <div class="flex items-center justify-between rounded-lg border border-border/60 bg-background/50 px-3 py-2">
                  <span class="font-mono text-[0.7rem] uppercase tracking-wider text-muted-foreground">Created</span>
                  <span class="text-sm text-muted-foreground">
                    <TimeAgo :iso="project.createdAt" />
                  </span>
                </div>
                <div class="rounded-lg border border-border/60 bg-background/50 px-3 py-2">
                  <div class="mb-2 font-mono text-[0.7rem] uppercase tracking-wider text-muted-foreground">Tags</div>
                  <TagInput v-model="projectTagsModel" placeholder="production, team:platform, …" />
                </div>
              </div>
            </div>
            <div class="rounded-xl border border-destructive/30 bg-destructive/5 p-5">
              <h3 class="text-sm font-semibold text-destructive">Danger zone</h3>
              <p class="mt-1 text-xs text-muted-foreground">
                Deleting a project requires removing all its clusters first.
              </p>
              <UiButton
                variant="destructive"
                class="mt-4"
                size="sm"
                @click="deleteProjectOpen = true"
              >
                <Trash2 class="size-3.5" />
                Delete project
              </UiButton>
            </div>
          </div>
        </UiTabsContent>
      </UiTabs>
    </section>

    <CreateClusterDialog
      v-model:open="createOpen"
      :project-id="project.id"
      :org-slug="orgSlug"
      :project-slug="projectSlug"
    />

    <ConfirmDeleteDialog
      v-model:open="deleteClusterOpen"
      :title="`Delete cluster ${deleteClusterTarget?.name ?? ''}`"
      description="This is irreversible. All databases and data stored in this cluster will be destroyed."
      :confirmation-text="deleteClusterTarget?.name ?? ''"
      resource-label="cluster"
      :on-confirm="doDeleteCluster"
    />

    <ConfirmDeleteDialog
      v-model:open="deleteProjectOpen"
      title="Delete project"
      description="All clusters in this project must be deleted first."
      :confirmation-text="project.slug"
      resource-label="project"
      :on-confirm="doDeleteProject"
    />

    <MoveClusterDialog
      v-if="moveClusterTarget"
      v-model:open="moveClusterOpen"
      :cluster="moveClusterTarget"
      :source-project="project"
      :org-id="org.id"
      :org-slug="orgSlug"
    />
  </div>

  <div v-else class="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-16">
    <div class="rounded-xl border border-dashed border-border bg-card/30 px-6 sm:px-8 py-16 text-center">
      <p class="text-sm text-muted-foreground">Project not found.</p>
    </div>
  </div>
</template>
