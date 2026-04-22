<script setup lang="ts">
import { Plus, Search, FolderGit2 } from 'lucide-vue-next'

const route = useRoute()
const orgSlug = computed(() => route.params.orgSlug as string)

const { findBySlug } = useOrgs()
const org = computed(() => findBySlug(orgSlug.value))

const { list: projects, clusterCount } = useProjects(computed(() => org.value?.id))

const query = ref('')
const filtered = computed(() =>
  query.value
    ? projects.value.filter(
      (p) =>
        p.name.toLowerCase().includes(query.value.toLowerCase()) ||
        p.slug.includes(query.value.toLowerCase()),
    )
    : projects.value,
)

const totalClusters = computed(() =>
  projects.value.reduce((sum, p) => sum + clusterCount(p.id), 0),
)

const createOpen = ref(false)
</script>

<template>
  <div class="relative">
    <!-- Hero band with subtle grid background -->
    <section class="relative border-b border-border/80 bg-grid-fade">
      <div class="mx-auto flex max-w-[1280px] flex-col gap-6 px-4 sm:px-6 lg:px-8 pb-10 pt-12">
        <div class="flex flex-col gap-1">
          <span class="font-mono text-[0.7rem] uppercase tracking-[0.2em] text-primary">
            {{ org?.name ?? '—' }} · Projects
          </span>
          <h1 class="text-3xl font-semibold tracking-tight text-foreground">
            Projects
          </h1>
          <p class="max-w-prose text-sm text-muted-foreground">
            Group Postgres clusters by environment, team, or service. Click a project to manage its clusters and databases.
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-6">
          <div class="flex flex-col">
            <span class="font-mono text-[0.65rem] uppercase tracking-[0.18em] text-muted-foreground">Projects</span>
            <span class="font-mono text-xl font-semibold tabular-nums text-foreground">{{ projects.length }}</span>
          </div>
          <div class="h-8 w-px bg-border" />
          <div class="flex flex-col">
            <span class="font-mono text-[0.65rem] uppercase tracking-[0.18em] text-muted-foreground">Clusters</span>
            <span class="font-mono text-xl font-semibold tabular-nums text-foreground">{{ totalClusters }}</span>
          </div>
          <div class="h-8 w-px bg-border" />
          <div class="flex flex-col">
            <span class="font-mono text-[0.65rem] uppercase tracking-[0.18em] text-muted-foreground">Region</span>
            <span class="font-mono text-xl font-semibold tabular-nums text-foreground">eu-west-1</span>
          </div>
        </div>
      </div>
    </section>

    <section class="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-8">
      <div class="flex flex-wrap items-center gap-3">
        <div class="relative min-w-0 max-w-sm flex-1">
          <Search class="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            v-model="query"
            type="text"
            placeholder="Find a project…"
            class="h-9 w-full rounded-lg border border-border bg-card/60 pl-9 pr-3 text-sm outline-none placeholder:text-muted-foreground/70 focus:border-ring focus:ring-2 focus:ring-ring/50"
          >
        </div>
        <div class="ml-auto">
          <UiButton @click="createOpen = true">
            <Plus class="size-3.5" />
            New project
          </UiButton>
        </div>
      </div>

      <!-- Grid -->
      <div v-if="filtered.length" class="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <ProjectCard
          v-for="project in filtered"
          :key="project.id"
          :project="project"
          :org-slug="orgSlug"
        />
      </div>

      <!-- Empty state: there ARE projects, just none match the query -->
      <div
        v-else-if="projects.length"
        class="mt-6 rounded-xl border border-dashed border-border bg-card/30 px-6 sm:px-8 py-12 text-center"
      >
        <p class="text-sm text-muted-foreground">
          No projects match <span class="font-mono text-foreground">"{{ query }}"</span>.
        </p>
      </div>

      <!-- Empty state: no projects at all -->
      <div
        v-else
        class="mt-6 rounded-xl border border-dashed border-border bg-card/30 px-6 sm:px-8 py-16 text-center"
      >
        <div class="mx-auto flex size-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <FolderGit2 class="size-5" />
        </div>
        <h3 class="mt-3 text-base font-semibold text-foreground">No projects yet</h3>
        <p class="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
          Create your first project to start provisioning Postgres clusters.
        </p>
        <div class="mt-5">
          <UiButton @click="createOpen = true">
            <Plus class="size-3.5" />
            New project
          </UiButton>
        </div>
      </div>
    </section>

    <CreateProjectDialog
      v-if="org"
      v-model:open="createOpen"
      :org-id="org.id"
      :org-slug="org.slug"
    />
  </div>
</template>
