<script setup lang="ts">
import { FolderGit2, Users, Settings, BookOpen, Activity } from 'lucide-vue-next'

const props = defineProps<{ orgSlug?: string }>()
const route = useRoute()

type NavItem = { label: string; href: string; icon: any; count?: number; match?: RegExp }

const { findBySlug } = useOrgs()
const org = computed(() => (props.orgSlug ? findBySlug(props.orgSlug) : undefined))
const { list: projects } = useProjects(computed(() => org.value?.id))

const nav = computed<NavItem[]>(() => {
  if (!props.orgSlug) return []
  const base = `/orgs/${props.orgSlug}`
  return [
    { label: 'Projects', href: `${base}/projects`, icon: FolderGit2, count: projects.value.length, match: /\/projects(\/|$)/ },
    { label: 'Members', href: `${base}/members`, icon: Users, match: /\/members$/ },
    { label: 'Settings', href: `${base}/settings`, icon: Settings, match: /\/settings$/ },
  ]
})

function isActive(item: NavItem): boolean {
  return item.match ? item.match.test(route.path) : route.path === item.href
}
</script>

<template>
  <aside
    class="sticky top-14 flex h-[calc(100vh-3.5rem)] w-[240px] shrink-0 flex-col border-r border-border/80 bg-sidebar"
  >
    <!-- Org header block -->
    <div class="px-4 pt-4 pb-3">
      <div class="font-mono text-[0.65rem] uppercase tracking-[0.18em] text-muted-foreground">
        Organization
      </div>
      <div class="mt-1 flex items-center gap-2">
        <span
          class="grid size-6 shrink-0 place-items-center rounded-md bg-primary/15 font-mono text-xs font-semibold uppercase text-primary"
        >
          {{ org?.name.slice(0, 2) ?? '—' }}
        </span>
        <span class="truncate text-sm font-semibold text-sidebar-foreground">
          {{ org?.name ?? 'Select an organization' }}
        </span>
      </div>
    </div>

    <UiSeparator class="bg-sidebar-border" />

    <!-- Primary nav -->
    <nav class="flex flex-col gap-0.5 px-2 py-3">
      <NuxtLink
        v-for="item in nav"
        :key="item.href"
        :to="item.href"
        :class="[
          'group relative flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm transition-colors',
          isActive(item)
            ? 'bg-sidebar-accent text-sidebar-accent-foreground'
            : 'text-sidebar-foreground/75 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground',
        ]"
      >
        <span
          v-if="isActive(item)"
          class="absolute left-0 top-1/2 h-4 w-[3px] -translate-y-1/2 rounded-r-full bg-primary"
          aria-hidden="true"
        />
        <component :is="item.icon" class="size-3.5 shrink-0" />
        <span class="flex-1">{{ item.label }}</span>
        <span
          v-if="typeof item.count === 'number'"
          class="font-mono text-[0.65rem] text-muted-foreground"
        >
          {{ item.count }}
        </span>
      </NuxtLink>
    </nav>

    <div class="mt-auto px-2 pb-3">
      <UiSeparator class="bg-sidebar-border mb-3" />
      <div class="flex flex-col gap-0.5 px-0.5">
        <a
          href="#"
          class="flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm text-sidebar-foreground/65 transition-colors hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground"
        >
          <BookOpen class="size-3.5" />
          Documentation
          <span class="ml-auto font-mono text-[0.6rem] text-muted-foreground">↗</span>
        </a>
        <a
          href="#"
          class="flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm text-sidebar-foreground/65 transition-colors hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground"
        >
          <Activity class="size-3.5" />
          Status
          <span class="ml-auto font-mono text-[0.6rem] text-primary">all good</span>
        </a>
      </div>
      <div class="mt-3 rounded-md border border-sidebar-border bg-sidebar-accent/30 px-3 py-2.5">
        <div class="font-mono text-[0.6rem] uppercase tracking-[0.18em] text-primary">
          Prototype
        </div>
        <p class="mt-0.5 text-xs text-muted-foreground leading-snug">
          All data is mocked in the browser. No backend, no persistence.
        </p>
      </div>
    </div>
  </aside>
</template>
