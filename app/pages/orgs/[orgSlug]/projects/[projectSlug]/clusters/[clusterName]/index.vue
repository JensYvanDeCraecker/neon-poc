<script setup lang="ts">
import {
  Plus, Database, MoreHorizontal, Trash2, Copy, Check, Cpu, Settings, Eye, EyeOff,
  Activity, HardDrive, Network, CheckCircle2, Circle, GitBranch, Zap, Shield, FolderInput, Search,
} from 'lucide-vue-next'
import { toast } from 'vue-sonner'

const route = useRoute()
const orgSlug = computed(() => route.params.orgSlug as string)
const projectSlug = computed(() => route.params.projectSlug as string)
const clusterName = computed(() => route.params.clusterName as string)

const { findBySlug: findOrg } = useOrgs()
const org = computed(() => findOrg(orgSlug.value))

const { findBySlug: findProject } = useProjects()
const project = computed(() =>
  org.value ? findProject(org.value.id, projectSlug.value) : undefined,
)

const { list: clustersInProject, remove: removeCluster, update: updateCluster } = useClusters(
  computed(() => project.value?.id),
)
const cluster = computed(() => clustersInProject.value.find((c) => c.name === clusterName.value))

const { list: databases, remove: removeDatabase } = useDatabases(
  computed(() => cluster.value?.id),
)

const databaseQuery = ref('')
const filteredDatabases = computed(() => {
  const q = databaseQuery.value.trim().toLowerCase()
  if (!q) return databases.value
  return databases.value.filter((d) => d.name.toLowerCase().includes(q))
})

const selectedDbName = ref<string | undefined>()
watch(
  databases,
  (dbs) => {
    if (!dbs.length) selectedDbName.value = undefined
    else if (!selectedDbName.value || !dbs.find((d) => d.name === selectedDbName.value)) {
      selectedDbName.value = dbs[0]!.name
    }
  },
  { immediate: true },
)

const connection = computed(() =>
  cluster.value ? mockConnection(cluster.value, selectedDbName.value) : null,
)
const passwordVisible = ref(false)
const activeTab = ref<'overview' | 'databases' | 'connection' | 'settings'>('overview')

const createDbOpen = ref(false)
const deleteClusterOpen = ref(false)
const deleteDbTarget = ref<Database | null>(null)
const deleteDbOpen = ref(false)
const moveClusterOpen = ref(false)

watch(deleteDbOpen, (v) => { if (!v) deleteDbTarget.value = null })

function askDeleteDb(db: Database) {
  deleteDbTarget.value = db
  deleteDbOpen.value = true
}

// Writable computed so TagInput v-model pushes updates straight through
// updateCluster() on each commit (Enter / comma / space / blur).
const clusterTagsModel = computed<string[]>({
  get: () => cluster.value?.tags ?? [],
  set: (next) => {
    if (!cluster.value) return
    updateCluster(cluster.value.id, { tags: next }).then(() => {
      toast.success('Cluster tags updated')
    })
  },
})

async function doDeleteCluster() {
  if (!cluster.value || !org.value || !project.value) return
  const name = cluster.value.name
  await removeCluster(cluster.value.id)
  toast.success('Cluster deleted', { description: name })
  await navigateTo(`/orgs/${org.value.slug}/projects/${project.value.slug}`)
}

async function doDeleteDb() {
  if (!deleteDbTarget.value) return
  const name = deleteDbTarget.value.name
  await removeDatabase(deleteDbTarget.value.id)
  toast.success('Database deleted', { description: name })
  deleteDbTarget.value = null
}

// One copy-feedback ref per button so each tooltip flashes independently.
const copiedDsn = useCopyFeedback()
const copiedPsql = useCopyFeedback()

async function copyWithFeedback(text: string, fb: { flash: () => void }) {
  try {
    await navigator.clipboard.writeText(text)
    fb.flash()
  } catch {
    toast.error('Copy failed')
  }
}

// Toast-only copy for places where there's no tooltip trigger to flash
// — e.g., dropdown menu items that dismiss on select.
async function copyToast(text: string, toastLabel: string) {
  try {
    await navigator.clipboard.writeText(text)
    toast.success(toastLabel)
  } catch {
    toast.error('Copy failed')
  }
}

// Mock event stream for the Overview tab.
const mockEvents = computed(() => {
  if (!cluster.value) return []
  return [
    { ts: '2s ago', level: 'info', message: `Recorded ${cluster.value.connections} active connections` },
    { ts: '38s ago', level: 'info', message: 'WAL archive completed (23 MiB)' },
    { ts: '4m ago', level: 'info', message: 'Health probe returned healthy on all instances' },
    { ts: '11m ago', level: 'info', message: 'Checkpoint completed — 812 buffers written' },
    { ts: '2h ago', level: 'warn', message: 'Replica lag briefly exceeded 120 ms' },
    { ts: '18h ago', level: 'info', message: 'Cluster promoted to current configuration' },
  ]
})
</script>

<template>
  <div v-if="cluster && project && org" class="relative">
    <!-- Hero -->
    <section class="relative overflow-hidden border-b border-border/80 bg-grid-fade">
      <div class="mx-auto flex max-w-[1280px] flex-col gap-6 px-4 sm:px-6 lg:px-8 pb-8 pt-10">
        <div class="flex flex-wrap items-start justify-between gap-4">
          <div class="min-w-0">
            <div class="flex items-center gap-2 font-mono text-[0.7rem] uppercase tracking-[0.2em] text-muted-foreground">
              <span>Cluster</span>
              <span class="text-border">/</span>
              <span class="text-foreground/80">{{ project.slug }}</span>
              <span class="text-border">/</span>
              <span class="text-primary">{{ cluster.name }}</span>
            </div>
            <div class="mt-1 flex items-baseline gap-3">
              <h1 class="text-3xl font-semibold tracking-tight text-foreground">{{ cluster.name }}</h1>
              <CopyIdPill :value="cluster.id" label="Copy cluster ID" />
              <ClusterStatusBadge :status="cluster.status" />
            </div>
            <TagList v-if="cluster.tags.length" :tags="cluster.tags" size="md" class="mt-3" />
            <div class="mt-3 flex flex-wrap items-center gap-6 text-sm">
              <div class="flex items-center gap-1.5 text-muted-foreground">
                <Zap class="size-3.5 text-primary" />
                <span class="font-mono text-xs">PostgreSQL {{ cluster.pgVersion }}</span>
              </div>
              <div class="flex items-center gap-1.5 text-muted-foreground">
                <GitBranch class="size-3.5" />
                <span class="font-mono text-xs">{{ cluster.readyReplicas }} / {{ cluster.instances }} instances</span>
              </div>
              <div class="flex items-center gap-1.5 text-muted-foreground">
                <HardDrive class="size-3.5" />
                <span class="font-mono text-xs">
                  {{ cluster.storageGib }} GiB data<template v-if="cluster.walStorageGib"> · {{ cluster.walStorageGib }} GiB WAL</template>
                </span>
              </div>
              <div class="flex items-center gap-1.5 text-muted-foreground">
                <Shield class="size-3.5" />
                <span class="font-mono text-xs">{{ cluster.region }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-6">
      <UiTabs v-model="activeTab" class="w-full">
        <UiTabsList class="bg-transparent border-b border-border/80 rounded-none w-full justify-start p-0 h-auto">
          <UiTabsTrigger
            value="overview"
            class="rounded-none border-b-2 border-transparent bg-transparent px-4 py-2.5 text-sm text-muted-foreground data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-foreground data-[state=active]:shadow-none"
          >
            <Activity class="size-3.5" /> Overview
          </UiTabsTrigger>
          <UiTabsTrigger
            value="databases"
            class="rounded-none border-b-2 border-transparent bg-transparent px-4 py-2.5 text-sm text-muted-foreground data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-foreground data-[state=active]:shadow-none"
          >
            <Database class="size-3.5" /> Databases
            <span class="ml-1 rounded-sm bg-muted px-1 font-mono text-[0.65rem] text-muted-foreground">{{ databases.length }}</span>
          </UiTabsTrigger>
          <UiTabsTrigger
            value="connection"
            class="rounded-none border-b-2 border-transparent bg-transparent px-4 py-2.5 text-sm text-muted-foreground data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-foreground data-[state=active]:shadow-none"
          >
            <Network class="size-3.5" /> Connection
          </UiTabsTrigger>
          <UiTabsTrigger
            value="settings"
            class="rounded-none border-b-2 border-transparent bg-transparent px-4 py-2.5 text-sm text-muted-foreground data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-foreground data-[state=active]:shadow-none"
          >
            <Settings class="size-3.5" /> Settings
          </UiTabsTrigger>
        </UiTabsList>

        <!-- OVERVIEW -->
        <UiTabsContent value="overview" class="mt-6">
          <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <ClusterMetricCard
              label="CPU"
              :value="cluster.cpuPercent"
              suffix="%"
              :accent="cluster.cpuPercent > 80 ? 'warn' : 'ok'"
            />
            <ClusterMetricCard
              label="Memory"
              :value="cluster.memPercent"
              suffix="%"
              :accent="cluster.memPercent > 80 ? 'warn' : 'ok'"
            />
            <ClusterMetricCard
              label="Storage"
              :value="cluster.storagePercent"
              suffix="%"
              :accent="cluster.storagePercent > 80 ? 'warn' : 'ok'"
              :sub="`${Math.round((cluster.storagePercent / 100) * cluster.storageGib * 10) / 10} GiB of ${cluster.storageGib} GiB`"
            />
            <ClusterMetricCard
              label="Connections"
              :value="cluster.connections"
              suffix=""
              :sub="`max 100`"
            />
          </div>

          <div class="mt-6 grid gap-4 lg:grid-cols-5">
            <!-- Topology -->
            <div class="rounded-xl border border-border bg-card/40 p-5 lg:col-span-3">
              <div class="flex items-center justify-between">
                <div>
                  <h3 class="text-sm font-semibold text-foreground">Topology</h3>
                  <p class="text-xs text-muted-foreground">
                    {{ cluster.readyReplicas }} of {{ cluster.instances }} instance{{ cluster.instances === 1 ? '' : 's' }} ready
                  </p>
                </div>
                <ClusterStatusBadge :status="cluster.status" variant="subtle" />
              </div>

              <div class="mt-5 space-y-2">
                <div
                  v-for="i in cluster.instances"
                  :key="i"
                  class="flex items-center gap-3 rounded-lg border border-border/60 bg-background/40 px-3 py-2.5"
                >
                  <span
                    :class="[
                      'grid size-8 place-items-center rounded-md font-mono text-[0.7rem] font-semibold',
                      i === 1 ? 'bg-primary/15 text-primary' : 'bg-muted text-muted-foreground',
                    ]"
                  >
                    pg-{{ i }}
                  </span>
                  <div class="flex-1 min-w-0">
                    <div class="flex items-center gap-2">
                      <span class="text-sm font-medium text-foreground">
                        {{ i === 1 ? 'primary' : `replica-${i - 1}` }}
                      </span>
                      <span
                        v-if="i <= cluster.readyReplicas"
                        class="inline-flex items-center gap-1 font-mono text-[0.65rem] uppercase tracking-wider text-primary"
                      >
                        <CheckCircle2 class="size-3" /> ready
                      </span>
                      <span
                        v-else
                        class="inline-flex items-center gap-1 font-mono text-[0.65rem] uppercase tracking-wider text-[var(--status-provisioning)]"
                      >
                        <Circle class="size-3 animate-pulse" /> provisioning
                      </span>
                    </div>
                    <p class="font-mono text-[0.7rem] text-muted-foreground">
                      {{ i === 1 ? 'read · write' : 'read-only · streaming replica' }}
                    </p>
                  </div>
                  <div class="hidden text-right font-mono text-xs text-muted-foreground sm:block">
                    <div>cpu {{ Math.max(2, Math.round(cluster.cpuPercent - (i - 1) * 4)) }}%</div>
                    <div>mem {{ Math.max(5, Math.round(cluster.memPercent - (i - 1) * 6)) }}%</div>
                  </div>
                </div>
              </div>
            </div>

            <!-- Event log -->
            <div class="rounded-xl border border-border bg-card/40 p-5 lg:col-span-2">
              <div class="flex items-center justify-between">
                <h3 class="text-sm font-semibold text-foreground">Recent activity</h3>
                <span class="font-mono text-[0.6rem] uppercase tracking-[0.18em] text-muted-foreground">last 24h</span>
              </div>
              <ul class="mt-4 space-y-3">
                <li v-for="ev in mockEvents" :key="ev.message" class="flex items-start gap-3">
                  <span
                    :class="[
                      'mt-1.5 size-1.5 shrink-0 rounded-full',
                      ev.level === 'warn' ? 'bg-[var(--status-provisioning)]' : 'bg-muted-foreground/60',
                    ]"
                  />
                  <div class="min-w-0 flex-1">
                    <p class="text-xs text-foreground">{{ ev.message }}</p>
                    <p class="font-mono text-[0.65rem] text-muted-foreground">{{ ev.ts }}</p>
                  </div>
                </li>
              </ul>
            </div>
          </div>
        </UiTabsContent>

        <!-- DATABASES -->
        <UiTabsContent value="databases" class="mt-6">
          <div class="flex flex-wrap items-center gap-3">
            <div class="relative min-w-0 max-w-sm flex-1">
              <Search class="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                v-model="databaseQuery"
                type="text"
                placeholder="Find a database by name…"
                class="h-9 w-full rounded-lg border border-border bg-card/60 pl-9 pr-3 text-sm outline-none placeholder:text-muted-foreground/70 focus:border-ring focus:ring-2 focus:ring-ring/50"
              >
            </div>
            <div class="ml-auto">
              <UiButton @click="createDbOpen = true">
                <Plus class="size-3.5" />
                New database
              </UiButton>
            </div>
          </div>

          <div v-if="filteredDatabases.length" class="mt-4 overflow-x-auto rounded-xl border border-border bg-card/30">
            <table class="w-full min-w-[640px] text-sm">
              <thead>
                <tr class="border-b border-border text-left">
                  <th class="px-4 py-2.5 font-mono text-[0.65rem] uppercase tracking-wider text-muted-foreground">Name</th>
                  <th class="px-4 py-2.5 font-mono text-[0.65rem] uppercase tracking-wider text-muted-foreground">Size</th>
                  <th class="px-4 py-2.5 font-mono text-[0.65rem] uppercase tracking-wider text-muted-foreground">Created</th>
                  <th class="px-4 py-2.5"></th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="db in filteredDatabases"
                  :key="db.id"
                  class="border-b border-border/60 last:border-b-0 transition-colors hover:bg-card/60"
                >
                  <td class="px-4 py-2.5">
                    <div class="flex items-center gap-2">
                      <span class="grid size-6 place-items-center rounded-md bg-muted text-muted-foreground">
                        <Database class="size-3" />
                      </span>
                      <span class="font-mono text-foreground">{{ db.name }}</span>
                    </div>
                  </td>
                  <td class="px-4 py-2.5">
                    <span class="font-mono text-xs text-muted-foreground">{{ formatMiB(db.sizeMiB) }}</span>
                  </td>
                  <td class="px-4 py-2.5">
                    <span class="font-mono text-xs text-muted-foreground">
                      <TimeAgo :iso="db.createdAt" />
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
                      <UiDropdownMenuContent align="end" class="w-[160px]">
                        <UiDropdownMenuItem @select="copyToast(db.id, 'Copied database ID')">
                          Copy database ID
                        </UiDropdownMenuItem>
                        <UiDropdownMenuSeparator />
                        <UiDropdownMenuItem
                          class="text-destructive focus:text-destructive"
                          @select="askDeleteDb(db)"
                        >
                          <Trash2 class="size-3.5" /> Delete database
                        </UiDropdownMenuItem>
                      </UiDropdownMenuContent>
                    </UiDropdownMenu>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <!-- Has databases, but none match the current query -->
          <div
            v-else-if="databases.length"
            class="mt-4 rounded-xl border border-dashed border-border bg-card/30 px-6 sm:px-8 py-12 text-center"
          >
            <p class="text-sm text-muted-foreground">
              No databases match <span class="font-mono text-foreground">"{{ databaseQuery }}"</span>.
            </p>
          </div>
          <!-- No databases at all -->
          <div v-else class="mt-4 rounded-xl border border-dashed border-border bg-card/30 px-6 sm:px-8 py-16 text-center">
            <div class="mx-auto flex size-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Database class="size-5" />
            </div>
            <h3 class="mt-3 text-base font-semibold text-foreground">No databases yet</h3>
            <p class="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
              Create the first database to start using this cluster.
            </p>
            <div class="mt-5">
              <UiButton @click="createDbOpen = true">
                <Plus class="size-3.5" />
                New database
              </UiButton>
            </div>
          </div>
        </UiTabsContent>

        <!-- CONNECTION -->
        <UiTabsContent value="connection" class="mt-6">
          <div class="mx-auto max-w-3xl space-y-6">
            <!-- Empty state when there are no databases to connect to -->
            <div
              v-if="!databases.length"
              class="rounded-xl border border-dashed border-border bg-card/30 px-6 sm:px-8 py-12 text-center"
            >
              <div class="mx-auto flex size-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Database class="size-5" />
              </div>
              <h3 class="mt-3 text-base font-semibold text-foreground">No databases to connect to yet</h3>
              <p class="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
                Create your first database in this cluster to see a connection string.
              </p>
              <div class="mt-5">
                <UiButton size="sm" @click="createDbOpen = true">
                  <Plus class="size-3.5" />
                  New database
                </UiButton>
              </div>
            </div>

            <template v-else>
              <!-- Role explainer -->
              <div class="rounded-xl border border-primary/25 bg-primary/5 p-4">
                <div class="flex items-start gap-3">
                  <Shield class="mt-0.5 size-4 shrink-0 text-primary" />
                  <div class="space-y-1.5 text-xs">
                    <p class="text-foreground">
                      Connecting as role <span class="font-mono text-primary">{{ connection?.role }}</span> — dedicated to this cluster.
                    </p>
                    <p class="text-muted-foreground leading-relaxed">
                      This role can read and write in every database listed here. It <span class="text-foreground">cannot</span> create, drop, or rename databases from psql — use the control panel for that.
                    </p>
                  </div>
                </div>
              </div>

              <!-- Database selector -->
              <div>
                <div class="flex items-center justify-between">
                  <div class="font-mono text-[0.65rem] uppercase tracking-[0.18em] text-muted-foreground">Database</div>
                  <span class="font-mono text-[0.65rem] text-muted-foreground">{{ databases.length }} available</span>
                </div>
                <div class="mt-2 flex flex-wrap gap-1.5">
                  <button
                    v-for="db in databases"
                    :key="db.id"
                    type="button"
                    :class="[
                      'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono text-xs transition-colors',
                      selectedDbName === db.name
                        ? 'border-primary/40 bg-primary/10 text-primary'
                        : 'border-border bg-card/40 text-muted-foreground hover:bg-card',
                    ]"
                    @click="selectedDbName = db.name"
                  >
                    <Database class="size-3" />
                    {{ db.name }}
                  </button>
                </div>
              </div>

              <!-- DSN -->
              <div>
                <div class="flex items-center justify-between">
                  <div class="font-mono text-[0.65rem] uppercase tracking-[0.18em] text-muted-foreground">Connection string</div>
                  <Hint
                    :label="copiedDsn.copied.value ? 'Copied' : 'Copy DSN to clipboard'"
                    :open="copiedDsn.copied.value || undefined"
                  >
                    <button
                      class="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2 py-0.5 font-mono text-[0.7rem] transition-colors hover:border-primary/50 hover:text-foreground"
                      :class="copiedDsn.copied.value ? 'text-primary' : 'text-muted-foreground'"
                      @click="copyWithFeedback(connection?.dsn ?? '', copiedDsn)"
                    >
                      <Check v-if="copiedDsn.copied.value" class="size-3" />
                      <Copy v-else class="size-3" />
                      {{ copiedDsn.copied.value ? 'copied' : 'copy' }}
                    </button>
                  </Hint>
                </div>
                <div class="relative mt-2 overflow-hidden rounded-xl border border-border bg-background">
                  <div class="pointer-events-none absolute inset-0 bg-dots-fade opacity-50" />
                  <div class="relative flex items-start gap-3 px-4 py-4">
                    <span class="font-mono text-primary select-none">$</span>
                    <pre class="flex-1 overflow-x-auto font-mono text-sm text-foreground leading-relaxed whitespace-pre">postgres://<span class="text-primary">{{ connection?.role }}</span>:<span
                      :class="passwordVisible ? 'text-[var(--status-provisioning)]' : 'text-muted-foreground select-none'"
                    >{{ passwordVisible ? connection?.password : '•'.repeat((connection?.password ?? '').length) }}</span>@<span class="text-foreground">{{ connection?.host }}</span>:<span class="text-muted-foreground">5432</span>/<span class="text-foreground">{{ connection?.database }}</span>?sslmode=require</pre>
                    <Hint :label="passwordVisible ? 'Hide password' : 'Reveal password'">
                      <button
                        class="grid size-7 shrink-0 place-items-center rounded-md border border-transparent text-muted-foreground transition-colors hover:border-border hover:bg-muted hover:text-foreground"
                        :aria-label="passwordVisible ? 'Hide password' : 'Reveal password'"
                        @click="passwordVisible = !passwordVisible"
                      >
                        <Eye v-if="!passwordVisible" class="size-3.5" />
                        <EyeOff v-else class="size-3.5" />
                      </button>
                    </Hint>
                  </div>
                </div>
              </div>

              <!-- psql -->
              <div>
                <div class="flex items-center justify-between">
                  <div class="font-mono text-[0.65rem] uppercase tracking-[0.18em] text-muted-foreground">psql one-liner</div>
                  <Hint
                    :label="copiedPsql.copied.value ? 'Copied' : 'Copy psql command to clipboard'"
                    :open="copiedPsql.copied.value || undefined"
                  >
                    <button
                      class="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2 py-0.5 font-mono text-[0.7rem] transition-colors hover:border-primary/50 hover:text-foreground"
                      :class="copiedPsql.copied.value ? 'text-primary' : 'text-muted-foreground'"
                      @click="copyWithFeedback(connection?.psql ?? '', copiedPsql)"
                    >
                      <Check v-if="copiedPsql.copied.value" class="size-3" />
                      <Copy v-else class="size-3" />
                      {{ copiedPsql.copied.value ? 'copied' : 'copy' }}
                    </button>
                  </Hint>
                </div>
                <div class="mt-2 overflow-hidden rounded-xl border border-border bg-background px-4 py-3">
                  <pre class="overflow-x-auto font-mono text-sm text-foreground whitespace-pre"><span class="text-primary">psql</span> "postgres://<span class="text-primary">{{ connection?.role }}</span>:<span
                    :class="passwordVisible ? 'text-[var(--status-provisioning)]' : 'text-muted-foreground'"
                  >{{ passwordVisible ? connection?.password : '••••••••' }}</span>@<span class="text-foreground">{{ connection?.host }}</span>:5432/<span class="text-foreground">{{ connection?.database }}</span>?sslmode=require"</pre>
                </div>
              </div>

              <!-- Structured -->
              <div class="grid gap-3 sm:grid-cols-2">
                <KVRow label="Host" :value="connection?.host" mono small />
                <KVRow label="Port" :value="String(connection?.port)" mono />
                <KVRow label="Database" :value="connection?.database" mono />
                <KVRow label="Role" :value="connection?.role" mono />
              </div>
            </template>
          </div>
        </UiTabsContent>

        <!-- SETTINGS -->
        <UiTabsContent value="settings" class="mt-6">
          <div class="grid gap-4 lg:grid-cols-3">
            <div class="rounded-xl border border-border bg-card/40 p-5 lg:col-span-2">
              <h3 class="text-sm font-semibold text-foreground">Cluster</h3>
              <p class="mt-1 text-xs text-muted-foreground">Immutable in the prototype. Resizing compute and storage is post-MVP.</p>
              <div class="mt-4 space-y-3">
                <KVRow label="Name" :value="cluster.name" mono />
                <KVRow label="Postgres version" :value="`Postgres ${cluster.pgVersion}`" />
                <KVRow label="Instances" :value="String(cluster.instances)" />
                <KVRow label="Data storage" :value="`${cluster.storageGib} GiB`" />
                <KVRow
                  label="WAL storage"
                  :value="cluster.walStorageGib ? `${cluster.walStorageGib} GiB (dedicated volume)` : 'Shared with data volume'"
                />
                <KVRow label="Cluster ID" :value="cluster.id" mono small />
                <KVRow label="Region" :value="cluster.region" mono small />
                <KVRow label="Connection role" :value="clusterAppRole(cluster)" mono small />
                <KVRow label="Created">
                  <TimeAgo :iso="cluster.createdAt" />
                </KVRow>
                <div class="rounded-lg border border-border/60 bg-background/40 px-3 py-2">
                  <div class="mb-2 font-mono text-[0.7rem] uppercase tracking-wider text-muted-foreground">Tags</div>
                  <TagInput v-model="clusterTagsModel" placeholder="production, hot, tier:gold, …" />
                </div>
              </div>
            </div>
            <div class="space-y-4">
              <div class="rounded-xl border border-border bg-card/40 p-5">
                <h3 class="text-sm font-semibold text-foreground">Move</h3>
                <p class="mt-1 text-xs text-muted-foreground">
                  Move this cluster to a different project within the same organization. Databases and connection role travel with it.
                </p>
                <UiButton
                  variant="outline"
                  class="mt-4"
                  size="sm"
                  @click="moveClusterOpen = true"
                >
                  <FolderInput class="size-3.5" />
                  Move to project…
                </UiButton>
              </div>
              <div class="rounded-xl border border-destructive/30 bg-destructive/5 p-5">
                <h3 class="text-sm font-semibold text-destructive">Danger zone</h3>
                <p class="mt-1 text-xs text-muted-foreground">
                  Deleting the cluster destroys all attached databases and the underlying storage. This cannot be undone.
                </p>
                <UiButton
                  variant="destructive"
                  class="mt-4"
                  size="sm"
                  @click="deleteClusterOpen = true"
                >
                  <Trash2 class="size-3.5" />
                  Delete cluster
                </UiButton>
              </div>
            </div>
          </div>
        </UiTabsContent>
      </UiTabs>
    </section>

    <CreateDatabaseDialog v-model:open="createDbOpen" :cluster-id="cluster.id" />

    <ConfirmDeleteDialog
      v-model:open="deleteClusterOpen"
      :title="`Delete cluster ${cluster.name}`"
      description="This is irreversible. All databases and data stored in this cluster will be destroyed."
      :confirmation-text="cluster.name"
      resource-label="cluster"
      :on-confirm="doDeleteCluster"
    />

    <ConfirmDeleteDialog
      v-model:open="deleteDbOpen"
      :title="`Delete database ${deleteDbTarget?.name ?? ''}`"
      description="Drops the database from Postgres. All data inside it is lost."
      :confirmation-text="deleteDbTarget?.name ?? ''"
      resource-label="database"
      :on-confirm="doDeleteDb"
    />

    <MoveClusterDialog
      v-model:open="moveClusterOpen"
      :cluster="cluster"
      :source-project="project"
      :org-id="org.id"
      :org-slug="orgSlug"
    />
  </div>

  <div v-else class="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-16">
    <div class="rounded-xl border border-dashed border-border bg-card/30 px-6 sm:px-8 py-16 text-center">
      <p class="text-sm text-muted-foreground">Cluster not found.</p>
    </div>
  </div>
</template>
