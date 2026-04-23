# Primitive Extraction (Wave 2) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Extract three high-reuse primitives — `<SettingsCard>` (with `tone="default|danger"` variant), `<ListHeader>`, and `<CreateDialogHeader>` — and migrate all existing call sites. 16 migrations total across 9 files, one commit per primitive.

**Architecture:** All three primitives are slot-driven Vue 3 SFCs following the established component conventions (`withDefaults(defineProps<...>())`, typed props with minimal API, header docblock, consistent with `app/components/EmptyState.vue` / `PageHero.vue` / `CopyIdPill.vue`). Each task is an independent find-and-replace pass per primitive — no cross-task dependencies except "Task 3 can use ListHeader" etc., but each primitive stands alone.

**Tech Stack:** Nuxt 4, Vue 3, Tailwind 4, shadcn-vue. No tests exist in this repo — verification per task is curl against the running dev server on `http://localhost:3000` (logs tail to `/tmp/nuxt-dev.log`) plus a grep sweep to confirm no orphaned copies of the extracted pattern remain.

---

## File Structure

**New files:**
- `app/components/SettingsCard.vue` — wrapper card for Settings-tab sections, with `tone="default|danger"` variant
- `app/components/ListHeader.vue` — search input + action-button row used above list/table sections
- `app/components/CreateDialogHeader.vue` — icon-circle + title + description header used in every create dialog

**Modified files (per-task detail inside each task):**
- 6 Settings-card call sites (Task 1)
- 3 Danger-zone card call sites (Task 1)
- 4 list-header call sites (Task 2)
- 6 dialog-header call sites (Task 3)
- `CLAUDE.md` — add all three to the primitives line (Task 4)

**Task ordering rationale:**
1. `<SettingsCard>` first — highest usage count (9 sites), two variants in one component. Unblocks most.
2. `<ListHeader>` second — independent; 4 call sites that all follow identical shape.
3. `<CreateDialogHeader>` third — 6 dialog usages; independent; cosmetic-only.
4. CLAUDE.md bulk-update last — documents all three in one edit.

Each migration is mechanical: a stable "find" block → a one-line component usage. If any call site diverges structurally from the reference, the implementer must stop and report rather than force-fit.

---

## Verification helper (use after every task)

```bash
BEFORE=$(wc -l < /tmp/nuxt-dev.log)
curl -s -o /dev/null -w "projects:  %{http_code}\n" http://localhost:3000/orgs/arinti/projects
curl -s -o /dev/null -w "project:   %{http_code}\n" http://localhost:3000/orgs/arinti/projects/production
curl -s -o /dev/null -w "cluster:   %{http_code}\n" http://localhost:3000/orgs/arinti/projects/production/clusters/primary
curl -s -o /dev/null -w "members:   %{http_code}\n" http://localhost:3000/orgs/arinti/members
curl -s -o /dev/null -w "settings:  %{http_code}\n" http://localhost:3000/orgs/arinti/settings
sleep 1
tail -n +$((BEFORE+1)) /tmp/nuxt-dev.log | grep -iE "warn|error|fail" | tail -8 || echo "clean"
```

Expected after every task: every route returns `200`, grep outputs `clean`.

---

## Task 1: Extract `<SettingsCard>` (default + danger variants) and migrate 9 call sites

**Files:**
- Create: `app/components/SettingsCard.vue`
- Modify: `app/pages/orgs/[orgSlug]/settings.vue` — 2 cards (General + Danger zone)
- Modify: `app/pages/orgs/[orgSlug]/projects/[projectSlug]/index.vue` — 2 cards in Settings tab (General + Danger zone)
- Modify: `app/pages/orgs/[orgSlug]/projects/[projectSlug]/clusters/[clusterName]/index.vue` — 3 cards (Cluster + Move + Danger zone)

### Step 1: Create `app/components/SettingsCard.vue`

```vue
<script setup lang="ts">
// Card wrapper used for Settings-tab sections and the Move/Danger cards on
// the cluster detail page. The component owns the consistent chrome
// (rounded-xl border bg padding + heading + description), leaving the actual
// body content to the default slot.
//
//   <SettingsCard title="Cluster" description="Immutable in the prototype.">
//     <KVRow ... />
//     <KVRow ... />
//   </SettingsCard>
//
//   <SettingsCard
//     tone="danger"
//     title="Danger zone"
//     description="Deleting the cluster destroys all attached databases…"
//   >
//     <UiButton variant="destructive" size="sm" @click="…">
//       <Trash2 class="size-3.5" /> Delete cluster
//     </UiButton>
//   </SettingsCard>
//
// `tone` swaps the border, background, and title color to the destructive
// palette — no other difference.

withDefaults(defineProps<{
  title: string
  description?: string
  tone?: 'default' | 'danger'
}>(), {
  tone: 'default',
})
</script>

<template>
  <div
    :class="[
      'rounded-xl p-5',
      tone === 'danger'
        ? 'border border-destructive/30 bg-destructive/5'
        : 'border border-border bg-card/40',
    ]"
  >
    <h3
      :class="[
        'text-sm font-semibold',
        tone === 'danger' ? 'text-destructive' : 'text-foreground',
      ]"
    >
      {{ title }}
    </h3>
    <p v-if="description" class="mt-1 text-xs text-muted-foreground">
      {{ description }}
    </p>
    <div v-if="$slots.default" class="mt-4">
      <slot />
    </div>
  </div>
</template>
```

Sanity note on the `mt-4` slot wrapper: every current call site puts its content at `mt-4` below the description (KVRow stack, button, etc.). Component encodes this rhythm so callers don't repeat it.

### Step 2: Migrate `app/pages/orgs/[orgSlug]/settings.vue`

Find the General card:

```vue
        <div class="rounded-xl border border-border bg-card/40 p-5 lg:col-span-2">
          <h3 class="text-sm font-semibold text-foreground">General</h3>
          <div class="mt-4 space-y-3">
            <KVRow label="Name" :value="org.name" />
            <KVRow label="Slug" :value="org.slug" mono />
            <KVRow label="Org ID" :value="org.id" mono small />
            <KVRow label="Created" :value="relativeTime(org.createdAt)" />
            <KVRow label="Projects" :value="String(projects.length)" />
          </div>
        </div>
```

Replace with:

```vue
        <SettingsCard title="General" class="lg:col-span-2">
          <div class="space-y-3">
            <KVRow label="Name" :value="org.name" />
            <KVRow label="Slug" :value="org.slug" mono />
            <KVRow label="Org ID" :value="org.id" mono small />
            <KVRow label="Created" :value="relativeTime(org.createdAt)" />
            <KVRow label="Projects" :value="String(projects.length)" />
          </div>
        </SettingsCard>
```

(Note: `mt-4 space-y-3` → `space-y-3` because the component's slot wrapper already provides the `mt-4`. The `lg:col-span-2` grid positioning stays on the root via `class=` attribute, which Vue auto-merges with the component's root classes.)

Find the Danger zone card:

```vue
        <div class="rounded-xl border border-destructive/30 bg-destructive/5 p-5">
          <h3 class="text-sm font-semibold text-destructive">Danger zone</h3>
          <p class="mt-1 text-xs text-muted-foreground">
            Deleting an organization with active projects is refused. Remove all projects first.
          </p>
          <UiButton
            variant="destructive"
            class="mt-4"
            size="sm"
            @click="deleteOpen = true"
          >
            <Trash2 class="size-3.5" />
            Delete organization
          </UiButton>
        </div>
```

Replace with:

```vue
        <SettingsCard
          tone="danger"
          title="Danger zone"
          description="Deleting an organization with active projects is refused. Remove all projects first."
        >
          <UiButton
            variant="destructive"
            size="sm"
            @click="deleteOpen = true"
          >
            <Trash2 class="size-3.5" />
            Delete organization
          </UiButton>
        </SettingsCard>
```

(Note: the button's `class="mt-4"` was providing the space below the description. That's now in the component's `div.mt-4` wrapper around the slot, so the button's own `mt-4` class is dropped.)

### Step 3: Migrate `app/pages/orgs/[orgSlug]/projects/[projectSlug]/index.vue`

Find the General card (Settings tab):

```vue
            <div class="rounded-xl border border-border bg-card/40 p-5 lg:col-span-2">
              <h3 class="text-sm font-semibold text-foreground">General</h3>
              <p class="mt-1 text-xs text-muted-foreground">Project metadata. Renames and slug changes are post-MVP.</p>
              <div class="mt-4 space-y-3">
                <KVRow label="Name" :value="project.name" />
                <KVRow label="Slug" :value="project.slug" mono />
                <KVRow label="Project ID" :value="project.id" mono small />
                <KVRow label="Created">
                  <TimeAgo :iso="project.createdAt" />
                </KVRow>
                <div class="rounded-lg border border-border/60 bg-background/40 px-3 py-2">
                  <div class="mb-2 font-mono text-[0.7rem] uppercase tracking-wider text-muted-foreground">Tags</div>
                  <TagInput v-model="projectTagsModel" placeholder="production, team:platform, …" />
                </div>
              </div>
            </div>
```

Replace with:

```vue
            <SettingsCard
              title="General"
              description="Project metadata. Renames and slug changes are post-MVP."
              class="lg:col-span-2"
            >
              <div class="space-y-3">
                <KVRow label="Name" :value="project.name" />
                <KVRow label="Slug" :value="project.slug" mono />
                <KVRow label="Project ID" :value="project.id" mono small />
                <KVRow label="Created">
                  <TimeAgo :iso="project.createdAt" />
                </KVRow>
                <div class="rounded-lg border border-border/60 bg-background/40 px-3 py-2">
                  <div class="mb-2 font-mono text-[0.7rem] uppercase tracking-wider text-muted-foreground">Tags</div>
                  <TagInput v-model="projectTagsModel" placeholder="production, team:platform, …" />
                </div>
              </div>
            </SettingsCard>
```

Find the Danger zone:

```vue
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
```

Replace with:

```vue
            <SettingsCard
              tone="danger"
              title="Danger zone"
              description="Deleting a project requires removing all its clusters first."
            >
              <UiButton
                variant="destructive"
                size="sm"
                @click="deleteProjectOpen = true"
              >
                <Trash2 class="size-3.5" />
                Delete project
              </UiButton>
            </SettingsCard>
```

### Step 4: Migrate `app/pages/orgs/[orgSlug]/projects/[projectSlug]/clusters/[clusterName]/index.vue`

Three cards in this file's Settings tab.

**4a — Cluster card.** Find:

```vue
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
```

Replace with:

```vue
            <SettingsCard
              title="Cluster"
              description="Immutable in the prototype. Resizing compute and storage is post-MVP."
              class="lg:col-span-2"
            >
              <div class="space-y-3">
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
            </SettingsCard>
```

**4b — Move card.** Find:

```vue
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
```

Replace with:

```vue
              <SettingsCard
                title="Move"
                description="Move this cluster to a different project within the same organization. Databases and connection role travel with it."
              >
                <UiButton
                  variant="outline"
                  size="sm"
                  @click="moveClusterOpen = true"
                >
                  <FolderInput class="size-3.5" />
                  Move to project…
                </UiButton>
              </SettingsCard>
```

**4c — Danger zone card.** Find:

```vue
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
```

Replace with:

```vue
              <SettingsCard
                tone="danger"
                title="Danger zone"
                description="Deleting the cluster destroys all attached databases and the underlying storage. This cannot be undone."
              >
                <UiButton
                  variant="destructive"
                  size="sm"
                  @click="deleteClusterOpen = true"
                >
                  <Trash2 class="size-3.5" />
                  Delete cluster
                </UiButton>
              </SettingsCard>
```

### Step 5: Render check

Run the verification helper from the top of this plan. All routes must return `200`, log scan must output `clean`.

### Step 6: Grep check

Run:

```bash
grep -rn 'rounded-xl border border-border bg-card/40 p-5' /workspace/app/pages /workspace/app/components 2>/dev/null
grep -rn 'rounded-xl border border-destructive/30 bg-destructive/5 p-5' /workspace/app/pages /workspace/app/components 2>/dev/null
```

Expected: both return no results (or only lines inside `SettingsCard.vue` itself, which is acceptable). Any remaining hits mean a call site was missed.

### Step 7: Commit

```bash
git add app/components/SettingsCard.vue \
        app/pages/orgs/\[orgSlug\]/settings.vue \
        app/pages/orgs/\[orgSlug\]/projects/\[projectSlug\]/index.vue \
        app/pages/orgs/\[orgSlug\]/projects/\[projectSlug\]/clusters/\[clusterName\]/index.vue
git commit -m "$(cat <<'EOF'
Extract <SettingsCard> + migrate 9 call sites

One component covers every settings-panel card on the prototype:
6 default-tone cards (General / Cluster / Move) across the three
settings surfaces, plus 3 danger-tone cards (Danger zone on org,
project, cluster) via `tone="danger"`. The card owns the rounded-
xl border / bg / padding chrome, the title, the description, and
the `mt-4` spacing above the content slot.

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
EOF
)"
```

---

## Task 2: Extract `<ListHeader>` and migrate 4 call sites

**Files:**
- Create: `app/components/ListHeader.vue`
- Modify: `app/pages/orgs/[orgSlug]/projects/index.vue` — search+button row above projects grid
- Modify: `app/pages/orgs/[orgSlug]/members.vue` — search+button row above members table
- Modify: `app/pages/orgs/[orgSlug]/projects/[projectSlug]/index.vue` — search+button row above clusters table
- Modify: `app/pages/orgs/[orgSlug]/projects/[projectSlug]/clusters/[clusterName]/index.vue` — search+button row above databases table

### Step 1: Create `app/components/ListHeader.vue`

```vue
<script setup lang="ts">
// Search input + right-aligned action button row. Used above every list
// table/grid on the prototype (projects grid, members table, clusters
// table, databases table).
//
//   <ListHeader v-model="query" placeholder="Find a cluster by name, tag, status…">
//     <UiButton @click="createOpen = true">
//       <Plus class="size-3.5" /> New cluster
//     </UiButton>
//   </ListHeader>
//
// The default slot is the action button (or an empty slot if no action).
// The search input is always rendered.

import { Search } from 'lucide-vue-next'

const model = defineModel<string>({ required: true })

withDefaults(defineProps<{
  placeholder?: string
}>(), {
  placeholder: 'Search…',
})
</script>

<template>
  <div class="flex flex-wrap items-center gap-3">
    <div class="relative min-w-0 max-w-sm flex-1">
      <Search class="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
      <input
        v-model="model"
        type="text"
        :placeholder="placeholder"
        class="h-9 w-full rounded-lg border border-border bg-card/60 pl-9 pr-3 text-sm outline-none placeholder:text-muted-foreground/70 focus:border-ring focus:ring-2 focus:ring-ring/50"
      >
    </div>
    <div v-if="$slots.default" class="ml-auto">
      <slot />
    </div>
  </div>
</template>
```

### Step 2: Migrate `app/pages/orgs/[orgSlug]/projects/index.vue`

Find:

```vue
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
```

Replace with:

```vue
      <ListHeader v-model="query" placeholder="Find a project…">
        <UiButton @click="createOpen = true">
          <Plus class="size-3.5" />
          New project
        </UiButton>
      </ListHeader>
```

Then **remove** the now-unused `Search` import if it's not referenced elsewhere in this file. Check the script's lucide-vue-next import — if `Search` is the only consumer removed, drop it. Keep `Plus` and `FolderGit2` if they're still used (they are — in the CTA button and the EmptyState icon).

### Step 3: Migrate `app/pages/orgs/[orgSlug]/members.vue`

Find:

```vue
        <div class="flex flex-wrap items-center gap-3">
          <div class="relative min-w-0 max-w-sm flex-1">
            <Search class="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              v-model="memberQuery"
              type="text"
              placeholder="Find a member by name, email, role…"
              class="h-9 w-full rounded-lg border border-border bg-card/60 pl-9 pr-3 text-sm outline-none placeholder:text-muted-foreground/70 focus:border-ring focus:ring-2 focus:ring-ring/50"
            >
          </div>
          <div class="ml-auto">
            <UiButton @click="invite">
              <UserPlus class="size-3.5" />
              Invite member
            </UiButton>
          </div>
        </div>
```

Replace with:

```vue
        <ListHeader v-model="memberQuery" placeholder="Find a member by name, email, role…">
          <UiButton @click="invite">
            <UserPlus class="size-3.5" />
            Invite member
          </UiButton>
        </ListHeader>
```

Remove `Search` from the `lucide-vue-next` import in this file's script block — it's no longer referenced.

### Step 4: Migrate `app/pages/orgs/[orgSlug]/projects/[projectSlug]/index.vue`

Find (inside the Clusters tab of the Tabs content):

```vue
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
```

Replace with:

```vue
          <ListHeader v-model="clusterQuery" placeholder="Find a cluster by name, tag, status…">
            <UiButton @click="createOpen = true">
              <Plus class="size-3.5" />
              New cluster
            </UiButton>
          </ListHeader>
```

Remove `Search` from the `lucide-vue-next` import.

### Step 5: Migrate `app/pages/orgs/[orgSlug]/projects/[projectSlug]/clusters/[clusterName]/index.vue`

Find (inside the Databases tab):

```vue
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
```

Replace with:

```vue
          <ListHeader v-model="databaseQuery" placeholder="Find a database by name…">
            <UiButton @click="createDbOpen = true">
              <Plus class="size-3.5" />
              New database
            </UiButton>
          </ListHeader>
```

Remove `Search` from the `lucide-vue-next` import in this file.

### Step 6: Render check

Run the verification helper. Every route `200`, log `clean`.

### Step 7: Grep check

Run:

```bash
grep -rn 'flex flex-wrap items-center gap-3' /workspace/app/pages 2>/dev/null
```

Expected: no remaining hits in `/workspace/app/pages` (pattern may still exist inside `ListHeader.vue` itself, which is fine). If any page still uses this class combo for a search+button row, it was missed.

Also:

```bash
grep -rn 'Search class=' /workspace/app/pages 2>/dev/null
```

Expected: no hits inside pages. (The `Search` icon only lives inside `ListHeader.vue` now.)

### Step 8: Commit

```bash
git add app/components/ListHeader.vue \
        app/pages/orgs/\[orgSlug\]/projects/index.vue \
        app/pages/orgs/\[orgSlug\]/members.vue \
        app/pages/orgs/\[orgSlug\]/projects/\[projectSlug\]/index.vue \
        app/pages/orgs/\[orgSlug\]/projects/\[projectSlug\]/clusters/\[clusterName\]/index.vue
git commit -m "$(cat <<'EOF'
Extract <ListHeader> + migrate 4 call sites

One component covers the search-input + right-aligned action-button
row that sits above every list/table on the prototype: projects
grid, members table, clusters table, databases table. v-model on
the query ref, default slot for the action button. Search icon is
owned by the component, so pages drop their lucide-vue-next
`Search` imports.

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
EOF
)"
```

---

## Task 3: Extract `<CreateDialogHeader>` and migrate 6 dialogs

**Files:**
- Create: `app/components/CreateDialogHeader.vue`
- Modify: `app/components/CreateOrgDialog.vue`
- Modify: `app/components/CreateProjectDialog.vue`
- Modify: `app/components/CreateClusterDialog.vue`
- Modify: `app/components/CreateDatabaseDialog.vue`
- Modify: `app/components/ConfirmDeleteDialog.vue`
- Modify: `app/components/MoveClusterDialog.vue`

### Step 1: Create `app/components/CreateDialogHeader.vue`

```vue
<script setup lang="ts">
// Shared header block used at the top of every create/confirm dialog on
// the prototype. Owns the icon-circle + title + description layout so
// callers don't re-author the same 4-line chrome per dialog.
//
//   <UiDialog v-model:open="open">
//     <UiDialogContent class="sm:max-w-[480px]">
//       <CreateDialogHeader
//         :icon="FolderPlus"
//         title="Create project"
//         description="Projects group Postgres clusters within an organization."
//       />
//       <form …>…</form>
//     </UiDialogContent>
//   </UiDialog>
//
// The icon is passed as a Vue component (e.g. `FolderPlus` from lucide-
// vue-next). For destructive dialogs pass `tone="danger"` to switch the
// icon circle from primary to destructive tint.

import type { Component } from 'vue'

withDefaults(defineProps<{
  icon: Component
  title: string
  description?: string
  tone?: 'default' | 'danger'
}>(), {
  tone: 'default',
})
</script>

<template>
  <UiDialogHeader>
    <div
      :class="[
        'mb-2 flex size-9 items-center justify-center rounded-lg',
        tone === 'danger' ? 'bg-destructive/15 text-destructive' : 'bg-primary/15 text-primary',
      ]"
    >
      <component :is="icon" class="size-4" />
    </div>
    <UiDialogTitle>{{ title }}</UiDialogTitle>
    <UiDialogDescription v-if="description || $slots.description">
      <slot name="description">{{ description }}</slot>
    </UiDialogDescription>
  </UiDialogHeader>
</template>
```

Note on the description rendering: the `v-if` checks for either the `description` prop or the `#description` slot. Simple dialogs pass `description` as a prop; dialogs with rich inline content (`MoveClusterDialog`'s description contains `<span class="font-mono">` highlights for the cluster name and org name) pass a `#description` slot. Either way `<UiDialogDescription>` wraps the content so a11y semantics are preserved.

### Step 2: Migrate `app/components/CreateOrgDialog.vue`

Find in the template:

```vue
      <UiDialogHeader>
        <div class="mb-2 flex size-9 items-center justify-center rounded-lg bg-primary/15 text-primary">
          <Building2 class="size-4" />
        </div>
        <UiDialogTitle>Create organization</UiDialogTitle>
        <UiDialogDescription>
          An organization is the top-level tenant boundary. Projects, clusters, and members all live inside it.
        </UiDialogDescription>
      </UiDialogHeader>
```

Replace with:

```vue
      <CreateDialogHeader
        :icon="Building2"
        title="Create organization"
        description="An organization is the top-level tenant boundary. Projects, clusters, and members all live inside it."
      />
```

### Step 3: Migrate `app/components/CreateProjectDialog.vue`

Find:

```vue
      <UiDialogHeader>
        <div class="mb-2 flex size-9 items-center justify-center rounded-lg bg-primary/15 text-primary">
          <FolderPlus class="size-4" />
        </div>
        <UiDialogTitle>Create project</UiDialogTitle>
        <UiDialogDescription>
          Projects group Postgres clusters within an organization.
        </UiDialogDescription>
      </UiDialogHeader>
```

Replace with:

```vue
      <CreateDialogHeader
        :icon="FolderPlus"
        title="Create project"
        description="Projects group Postgres clusters within an organization."
      />
```

### Step 4: Migrate `app/components/CreateClusterDialog.vue`

Find:

```vue
      <UiDialogHeader>
        <div class="mb-2 flex size-9 items-center justify-center rounded-lg bg-primary/15 text-primary">
          <Cpu class="size-4" />
        </div>
        <UiDialogTitle>Create cluster</UiDialogTitle>
        <UiDialogDescription>
          A managed Postgres cluster with its own dedicated connection role. Databases inside the cluster are managed from here — psql cannot add, drop, or rename them.
        </UiDialogDescription>
      </UiDialogHeader>
```

Replace with:

```vue
      <CreateDialogHeader
        :icon="Cpu"
        title="Create cluster"
        description="A managed Postgres cluster with its own dedicated connection role. Databases inside the cluster are managed from here — psql cannot add, drop, or rename them."
      />
```

### Step 5: Migrate `app/components/CreateDatabaseDialog.vue`

Find:

```vue
      <UiDialogHeader>
        <div class="mb-2 flex size-9 items-center justify-center rounded-lg bg-primary/15 text-primary">
          <Database class="size-4" />
        </div>
        <UiDialogTitle>Create database</UiDialogTitle>
        <UiDialogDescription>
          Creates a new Postgres database inside this cluster. The cluster's connection role is automatically granted access.
        </UiDialogDescription>
      </UiDialogHeader>
```

Replace with:

```vue
      <CreateDialogHeader
        :icon="Database"
        title="Create database"
        description="Creates a new Postgres database inside this cluster. The cluster's connection role is automatically granted access."
      />
```

### Step 6: Migrate `app/components/ConfirmDeleteDialog.vue`

Find:

```vue
      <UiDialogHeader>
        <div class="mb-2 flex size-9 items-center justify-center rounded-lg bg-destructive/15 text-destructive">
          <TriangleAlert class="size-4" />
        </div>
        <UiDialogTitle>{{ title }}</UiDialogTitle>
        <UiDialogDescription v-if="description">{{ description }}</UiDialogDescription>
      </UiDialogHeader>
```

Replace with:

```vue
      <CreateDialogHeader
        tone="danger"
        :icon="TriangleAlert"
        :title="title"
        :description="description"
      />
```

(Note: `ConfirmDeleteDialog` passes its own `title` and `description` props through to the header. Because the new component's `description` prop is optional, the `v-if="description"` guard is no longer needed at the call site — the component handles it internally.)

### Step 7: Migrate `app/components/MoveClusterDialog.vue`

Find:

```vue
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
```

This one has **rich content** inside `<UiDialogDescription>` — inline `<span>` elements highlighting the cluster name and source org name. Use the `#description` slot so the rich markup survives:

Replace with:

```vue
      <CreateDialogHeader :icon="FolderInput" title="Move cluster">
        <template #description>
          Move <span class="font-mono text-foreground">{{ cluster.name }}</span>
          to another project within <span class="text-foreground">{{ sourceProject.name }}</span>'s organization.
          Databases move with the cluster.
        </template>
      </CreateDialogHeader>
```

The component authored in Step 1 already supports both the `description` prop and the `#description` slot (its `v-if` guards on `description || $slots.description`), so this migration is a drop-in — no component changes needed here.

### Step 8: Render check

Run the verification helper. Then manually click each dialog in the browser (open [http://localhost:3000/orgs/arinti/projects](http://localhost:3000/orgs/arinti/projects) and use the "New project" button; [http://localhost:3000/orgs/arinti/projects/production](http://localhost:3000/orgs/arinti/projects/production) → "New cluster"; that page's cluster row menu → "Move to project…"; open a cluster → "New database"; cluster settings → "Delete cluster"; top-bar org switcher → "Create organization"). Each dialog must render its icon circle + title + description correctly.

### Step 9: Grep check

```bash
grep -rn 'mb-2 flex size-9 items-center justify-center rounded-lg' /workspace/app/components 2>/dev/null
```

Expected: the class string only appears inside `CreateDialogHeader.vue` (everywhere else was migrated).

### Step 10: Commit

```bash
git add app/components/CreateDialogHeader.vue \
        app/components/CreateOrgDialog.vue \
        app/components/CreateProjectDialog.vue \
        app/components/CreateClusterDialog.vue \
        app/components/CreateDatabaseDialog.vue \
        app/components/ConfirmDeleteDialog.vue \
        app/components/MoveClusterDialog.vue
git commit -m "$(cat <<'EOF'
Extract <CreateDialogHeader> + migrate 6 dialogs

One component owns the icon-circle + title + description block that
every create/confirm dialog on the prototype repeats. `tone="danger"`
swaps the icon circle tint for destructive variants (ConfirmDeleteDialog).
`#description` slot preserves rich content (inline `<span>` highlights)
on dialogs that need it (MoveClusterDialog). CreateOrgDialog,
CreateProjectDialog, CreateClusterDialog, CreateDatabaseDialog all
drop to a single component call at the top of their UiDialogContent.

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
EOF
)"
```

---

## Task 4: Document the three new primitives in CLAUDE.md

**Files:**
- Modify: `CLAUDE.md`

### Step 1: Add the three primitives to the reusable-primitives paragraph

Open `CLAUDE.md`. Find the paragraph that currently starts with:

```md
Reusable UI primitives (prefer these to rolling new ones): `<PageHero :segments :title :description?>` is the top-of-page hero on every page
```

…and extend it with the three new primitives. Replace the whole paragraph with:

```md
Reusable UI primitives (prefer these to rolling new ones): `<PageHero :segments :title :description?>` is the top-of-page hero on every page — `#title-aside` slot for inline content beside the h1 (CopyIdPill, status badge); default slot for everything below the title (tags, metadata row, stats strip) with siblings auto-spaced `mt-3 space-y-3`; `<SettingsCard :title :description? tone="default|danger">` is the rounded-xl bordered card used for every Settings-tab section and for Move / Danger-zone cards (tone="danger" flips border/bg/title to the destructive palette); `<ListHeader v-model :placeholder>` is the search-input + right-aligned action-button row above every list/table (projects grid, members, clusters, databases), default slot is the action button; `<CreateDialogHeader :icon :title :description? tone="default|danger">` is the icon-circle + title + description header at the top of every create/confirm dialog (tone="danger" flips the icon circle tint; `#description` slot for rich content); `<Hint label="…">` wraps shadcn Tooltip with one-line ergonomics; `<TimeAgo :iso="…">` renders relative-with-absolute-on-hover; `<CopyIdPill :value label>` is the truncated-ID "copy to clipboard" affordance used next to resource names; `<PageBreadcrumb :segments>` is the monospace uppercase trail shown above every hero title (last segment is primary, earlier segments are muted; category-label tier auto-applies to first segment of 3+); `<EmptyState :variant :icon :title :description>` is the dashed-border card used for filter-no-match (`variant="filter"`, py-12, text-only) and first-run (default, py-16, icon + title + description + CTA slot); `<SpotlightGlow>` + `v-spotlight` directive for cursor-tracking glow (clickable surfaces only); `useCopyFeedback()` for button-level copy confirmation.
```

### Step 2: Commit

```bash
git add CLAUDE.md
git commit -m "$(cat <<'EOF'
Document <SettingsCard>, <ListHeader>, <CreateDialogHeader> primitives

Adds the three newly-extracted primitives to the reusable UI list,
each with a one-line summary of props and slot shape. Order matches
usage frequency in the codebase (SettingsCard most common).

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
EOF
)"
```

---

## Final verification

After all four tasks are committed, run one more end-to-end check:

```bash
git log --oneline -5
BEFORE=$(wc -l < /tmp/nuxt-dev.log)
curl -s -o /dev/null -w "projects:  %{http_code}\n" http://localhost:3000/orgs/arinti/projects
curl -s -o /dev/null -w "project:   %{http_code}\n" http://localhost:3000/orgs/arinti/projects/production
curl -s -o /dev/null -w "cluster:   %{http_code}\n" http://localhost:3000/orgs/arinti/projects/production/clusters/primary
curl -s -o /dev/null -w "members:   %{http_code}\n" http://localhost:3000/orgs/arinti/members
curl -s -o /dev/null -w "settings:  %{http_code}\n" http://localhost:3000/orgs/arinti/settings
sleep 1
tail -n +$((BEFORE+1)) /tmp/nuxt-dev.log | grep -iE "warn|error|fail" | tail -10 || echo "clean"

echo "--- leftover hand-rolled chrome ---"
grep -rn 'rounded-xl border border-border bg-card/40 p-5' /workspace/app/pages 2>/dev/null || echo "no Settings chrome leaks"
grep -rn 'rounded-xl border border-destructive/30 bg-destructive/5 p-5' /workspace/app/pages 2>/dev/null || echo "no Danger chrome leaks"
grep -rn 'flex flex-wrap items-center gap-3' /workspace/app/pages 2>/dev/null || echo "no ListHeader chrome leaks"
grep -rn 'mb-2 flex size-9 items-center justify-center rounded-lg' /workspace/app/components 2>/dev/null | grep -v 'CreateDialogHeader.vue' || echo "no dialog-header chrome leaks"
```

Expected: 4 new commits on top of pre-plan HEAD, every route `200`, log `clean`, and all four "leftover chrome" greps report nothing unexpected (leaks only acceptable inside the primitive files themselves).
