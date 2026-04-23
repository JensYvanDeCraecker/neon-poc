# Consistency Cleanup Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Close the 12 consistency gaps identified in the session audit — extract the reusable `<EmptyState>` primitive, align Project Settings with the `<KVRow>` pattern, unify create-dialog wording, route members data through a composable, add member search, normalize hero spacing, and document the remaining micro-conventions in CLAUDE.md.

**Architecture:** Prototype UI refactor only — no product-behavior changes. All edits touch `app/components/`, `app/composables/`, and `app/pages/`. A new `EmptyState` component becomes the shared empty-container primitive; a new `useMembers` / `useInvitations` composable pair is the last API seam fix. No tests exist in this codebase today, so verification per task is curl-based SSR rendering + grepping `/tmp/nuxt-dev.log` for warnings since the task started (same loop we've been using manually throughout this prototype).

**Tech Stack:** Nuxt 4, Vue 3, Tailwind 4, shadcn-vue, TypeScript. No test framework.

**Out of scope:** `<SectionHeader>` extraction (L11) — defer until a third callsite appears. Broader type-safety cleanup of pre-existing implicit-any callbacks — tracked separately.

**Dev server assumption:** the existing background dev server is running on `http://localhost:3000/` with logs tailing to `/tmp/nuxt-dev.log`. All `curl` verification commands target that.

---

## File Structure

**New files:**
- `app/components/EmptyState.vue` — icon + title + description + CTA-slot card with `initial`/`filter` variants
- `app/composables/useMembers.ts` — list members of an org, derive roles from memberships
- `app/composables/useInvitations.ts` — list pending invitations, create/accept/revoke

**Modified files (for reference; exact ranges inside each task):**
- `app/components/CreateProjectDialog.vue` — dialog title copy
- `app/components/CreateClusterDialog.vue` — submit button copy + pending label
- `app/components/CreateDatabaseDialog.vue` — dialog title copy
- `app/composables/useMockStore.ts` — expand seed with teammates + pending invitation + type for invitations
- `app/pages/orgs/[orgSlug]/projects/index.vue` — use `<EmptyState>`, `py-6`
- `app/pages/orgs/[orgSlug]/projects/[projectSlug]/index.vue` — use `<EmptyState>`, `<KVRow>` in Settings
- `app/pages/orgs/[orgSlug]/projects/[projectSlug]/clusters/[clusterName]/index.vue` — use `<EmptyState>` (3 call sites)
- `app/pages/orgs/[orgSlug]/members.vue` — use composables + add search
- `CLAUDE.md` — document empty-state variants and pill-vs-button icon-size conventions

**Task ordering rationale:**
1. Primitive first (`EmptyState`) so the page migrations have somewhere to go
2. `<KVRow>` Project Settings migration (no primitive extraction needed)
3. Dialog wording (self-contained; no ripple)
4. Members composable (adds data; independent of other pages)
5. Members search (uses the composable from Task 4)
6. Hero spacing normalization (purely visual)
7. CLAUDE.md conventions (documentation only)

---

## Verification helper

Each task ends with a standard "render check" step. Paste this snippet literally:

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

Expected: every route returns `200` and the grep outputs `clean`. Any non-200 or any Vue warning/error means the task is not complete — fix before committing.

---

## Task 1: Extract `<EmptyState>` component and migrate existing empty states

**Files:**
- Create: `app/components/EmptyState.vue`
- Modify: `app/pages/orgs/[orgSlug]/projects/index.vue` (lines ≈95–127)
- Modify: `app/pages/orgs/[orgSlug]/projects/[projectSlug]/index.vue` (lines ≈253–276 in Clusters tab + the "Project not found" fallback near line 356)
- Modify: `app/pages/orgs/[orgSlug]/projects/[projectSlug]/clusters/[clusterName]/index.vue` (Databases filter + initial empty state ≈399–430; Connection tab ≈438–456; "Cluster not found" fallback ≈581)

- [ ] **Step 1: Create `app/components/EmptyState.vue`**

```vue
<script setup lang="ts">
// Shared empty-container card used across list tabs and fallback panels.
//
// Two variants:
//   - `initial` (default): tall (py-16), renders an icon circle, title,
//     description, and an optional CTA in the default slot.
//   - `filter`: shorter (py-12), intended for "no results for this query"
//     states. Render the message via the default slot or the `description`
//     prop.
//
// Usage:
//   <EmptyState :icon="Cpu" title="No clusters yet"
//               description="Provision your first Postgres cluster…">
//     <UiButton @click="createOpen = true">
//       <Plus class="size-3.5" /> New cluster
//     </UiButton>
//   </EmptyState>
//
//   <EmptyState variant="filter">
//     No clusters match <span class="font-mono text-foreground">"{{ q }}"</span>.
//   </EmptyState>

import type { Component } from 'vue'

withDefaults(defineProps<{
  variant?: 'initial' | 'filter'
  icon?: Component
  title?: string
  description?: string
}>(), {
  variant: 'initial',
})
</script>

<template>
  <div
    :class="[
      'rounded-xl border border-dashed border-border bg-card/30 px-6 sm:px-8 text-center',
      variant === 'filter' ? 'py-12' : 'py-16',
    ]"
  >
    <template v-if="variant === 'initial'">
      <div
        v-if="icon"
        class="mx-auto flex size-12 items-center justify-center rounded-xl bg-primary/10 text-primary"
      >
        <component :is="icon" class="size-5" />
      </div>
      <h3 v-if="title" class="mt-3 text-base font-semibold text-foreground">{{ title }}</h3>
      <p v-if="description" class="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
        {{ description }}
      </p>
      <div v-if="$slots.default" class="mt-5">
        <slot />
      </div>
    </template>
    <template v-else>
      <p class="text-sm text-muted-foreground">
        <slot>{{ description }}</slot>
      </p>
    </template>
  </div>
</template>
```

- [ ] **Step 2: Migrate `projects/index.vue` empty states to `<EmptyState>`**

Find in [projects/index.vue](app/pages/orgs/%5BorgSlug%5D/projects/index.vue) (around lines 95–127) the two empty-state blocks inside `<section class="mx-auto ...">`. Replace the whole pair:

```vue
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
```

…with:

```vue
      <!-- Empty state: there ARE projects, just none match the query -->
      <EmptyState
        v-else-if="projects.length"
        variant="filter"
        class="mt-6"
      >
        No projects match <span class="font-mono text-foreground">"{{ query }}"</span>.
      </EmptyState>

      <!-- Empty state: no projects at all -->
      <EmptyState
        v-else
        :icon="FolderGit2"
        title="No projects yet"
        description="Create your first project to start provisioning Postgres clusters."
        class="mt-6"
      >
        <UiButton @click="createOpen = true">
          <Plus class="size-3.5" />
          New project
        </UiButton>
      </EmptyState>
```

- [ ] **Step 3: Migrate `projects/[projectSlug]/index.vue` empty states**

There are three empty states in this file.

**3a — Clusters tab filter-no-match** (around line 254):

```vue
          <!-- Has clusters, but none match the current query -->
          <div
            v-else-if="clusters.length"
            class="mt-4 rounded-xl border border-dashed border-border bg-card/30 px-6 sm:px-8 py-12 text-center"
          >
            <p class="text-sm text-muted-foreground">
              No clusters match <span class="font-mono text-foreground">"{{ clusterQuery }}"</span>.
            </p>
          </div>
```

→

```vue
          <!-- Has clusters, but none match the current query -->
          <EmptyState
            v-else-if="clusters.length"
            variant="filter"
            class="mt-4"
          >
            No clusters match <span class="font-mono text-foreground">"{{ clusterQuery }}"</span>.
          </EmptyState>
```

**3b — Clusters tab initial empty** (immediately after 3a):

```vue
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
```

→

```vue
          <!-- No clusters at all -->
          <EmptyState
            v-else
            :icon="Cpu"
            title="No clusters yet"
            description="Provision your first Postgres cluster to start storing data in this project."
            class="mt-4"
          >
            <UiButton @click="createOpen = true">
              <Plus class="size-3.5" />
              New cluster
            </UiButton>
          </EmptyState>
```

**3c — "Project not found" fallback** (bottom of file, around line 355):

```vue
  <div v-else class="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-16">
    <div class="rounded-xl border border-dashed border-border bg-card/30 px-6 sm:px-8 py-16 text-center">
      <p class="text-sm text-muted-foreground">Project not found.</p>
    </div>
  </div>
```

→

```vue
  <div v-else class="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-16">
    <EmptyState variant="filter">Project not found.</EmptyState>
  </div>
```

- [ ] **Step 4: Migrate `clusters/[clusterName]/index.vue` empty states**

Three call sites.

**4a — Databases tab filter-no-match** (around line 402):

```vue
          <!-- Has databases, but none match the current query -->
          <div
            v-else-if="databases.length"
            class="mt-4 rounded-xl border border-dashed border-border bg-card/30 px-6 sm:px-8 py-12 text-center"
          >
            <p class="text-sm text-muted-foreground">
              No databases match <span class="font-mono text-foreground">"{{ databaseQuery }}"</span>.
            </p>
          </div>
```

→

```vue
          <!-- Has databases, but none match the current query -->
          <EmptyState
            v-else-if="databases.length"
            variant="filter"
            class="mt-4"
          >
            No databases match <span class="font-mono text-foreground">"{{ databaseQuery }}"</span>.
          </EmptyState>
```

**4b — Databases tab initial empty** (around line 412):

```vue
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
```

→

```vue
          <!-- No databases at all -->
          <EmptyState
            v-else
            :icon="Database"
            title="No databases yet"
            description="Create the first database to start using this cluster."
            class="mt-4"
          >
            <UiButton @click="createDbOpen = true">
              <Plus class="size-3.5" />
              New database
            </UiButton>
          </EmptyState>
```

**4c — Connection tab empty state** (around line 438; this one uses `py-12` in the old code — switch to `initial` variant for consistency since it has the full icon+title+desc+CTA structure):

```vue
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
```

→

```vue
            <!-- Empty state when there are no databases to connect to -->
            <EmptyState
              v-if="!databases.length"
              :icon="Database"
              title="No databases to connect to yet"
              description="Create your first database in this cluster to see a connection string."
            >
              <UiButton @click="createDbOpen = true">
                <Plus class="size-3.5" />
                New database
              </UiButton>
            </EmptyState>
```

Note: button lost `size="sm"` — this follows the rule "default button size for primary actions" (fixes the lingering size mismatch here too).

**4d — "Cluster not found" fallback** (around line 581):

```vue
  <div v-else class="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-16">
    <div class="rounded-xl border border-dashed border-border bg-card/30 px-6 sm:px-8 py-16 text-center">
      <p class="text-sm text-muted-foreground">Cluster not found.</p>
    </div>
  </div>
```

→

```vue
  <div v-else class="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-16">
    <EmptyState variant="filter">Cluster not found.</EmptyState>
  </div>
```

- [ ] **Step 5: Render check**

Run the verification helper from the top of this plan. Every route should return `200` and the log scan should output `clean`.

- [ ] **Step 6: Commit**

```bash
git add app/components/EmptyState.vue \
        app/pages/orgs/\[orgSlug\]/projects/index.vue \
        app/pages/orgs/\[orgSlug\]/projects/\[projectSlug\]/index.vue \
        app/pages/orgs/\[orgSlug\]/projects/\[projectSlug\]/clusters/\[clusterName\]/index.vue
git commit -m "$(cat <<'EOF'
Extract <EmptyState> component and migrate 7 call sites

One primitive replaces the duplicated "rounded-xl border-dashed"
cards: `initial` variant (py-16, icon + title + description + CTA)
and `filter` variant (py-12, text-only message). Covers the seven
previous copies across projects list, project detail, and cluster
detail pages.

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
EOF
)"
```

---

## Task 2: Migrate Project Settings metadata rows to `<KVRow>`

**Files:**
- Modify: `app/pages/orgs/[orgSlug]/projects/[projectSlug]/index.vue` (Settings tab, around lines 282–309)

- [ ] **Step 1: Replace raw-div metadata block with `<KVRow>` calls**

Find in the Settings tab General card the block:

```vue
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
```

Replace with:

```vue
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
```

(The Tags row stays a raw `<div>` because `<TagInput>` needs a stacked label + control layout rather than KVRow's side-by-side flex. Matches how the Cluster Settings Tags row is structured. The `bg-background/50` → `bg-background/40` aligns to the KVRow default.)

- [ ] **Step 2: Render check**

Run the verification helper. `200`s + `clean`.

- [ ] **Step 3: Commit**

```bash
git add app/pages/orgs/\[orgSlug\]/projects/\[projectSlug\]/index.vue
git commit -m "$(cat <<'EOF'
Migrate Project Settings metadata to <KVRow>

Replaces the hand-inlined flex divs in Project Settings with the
<KVRow> primitive already used on the Cluster Settings and Org
Settings tabs. Also aligns the background tint from bg-background/50
to bg-background/40 to match KVRow's default. Tags row stays as a
stacked raw div since <TagInput> needs vertical label+control layout.

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
EOF
)"
```

---

## Task 3: Unify create-dialog wording

**Files:**
- Modify: `app/components/CreateProjectDialog.vue` — title "New project" → "Create project"
- Modify: `app/components/CreateDatabaseDialog.vue` — title "New database" → "Create database"
- Modify: `app/components/CreateClusterDialog.vue` — submit button "Provision cluster" → "Create cluster", pending "Submitting…" → "Creating…"

- [ ] **Step 1: Fix `CreateProjectDialog.vue` title**

Find:

```vue
        <UiDialogTitle>New project</UiDialogTitle>
```

Replace with:

```vue
        <UiDialogTitle>Create project</UiDialogTitle>
```

- [ ] **Step 2: Fix `CreateDatabaseDialog.vue` title**

Find:

```vue
        <UiDialogTitle>New database</UiDialogTitle>
```

Replace with:

```vue
        <UiDialogTitle>Create database</UiDialogTitle>
```

- [ ] **Step 3: Fix `CreateClusterDialog.vue` submit button**

Find:

```vue
          <UiButton type="submit" :disabled="pending || !name">
            <Loader2 v-if="pending" class="size-3.5 animate-spin" />
            {{ pending ? 'Submitting…' : 'Provision cluster' }}
          </UiButton>
```

Replace with:

```vue
          <UiButton type="submit" :disabled="pending || !name">
            <Loader2 v-if="pending" class="size-3.5 animate-spin" />
            {{ pending ? 'Creating…' : 'Create cluster' }}
          </UiButton>
```

- [ ] **Step 4: Render check**

Run the verification helper. (These are static-text changes, no runtime impact expected; a 200 + clean-log confirms nothing broke the SFC parse.)

- [ ] **Step 5: Commit**

```bash
git add app/components/CreateProjectDialog.vue \
        app/components/CreateDatabaseDialog.vue \
        app/components/CreateClusterDialog.vue
git commit -m "$(cat <<'EOF'
Unify create-dialog wording to "Create X" / "Creating…"

Project and Database dialogs were titled "New X" while Cluster and
Org said "Create X". Cluster's submit button also said "Provision
cluster" / "Submitting…" for no real reason. All four dialogs now
use "Create X" for the title and button, and "Creating…" for the
pending state.

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
EOF
)"
```

---

## Task 4: Extend mock store with teammates and invitations, add `useMembers` / `useInvitations` composables, migrate `members.vue`

**Files:**
- Create: `app/composables/useMembers.ts`
- Create: `app/composables/useInvitations.ts`
- Modify: `app/composables/useMockStore.ts` — add `Invitation` type + seed teammates + seed an invitation
- Modify: `app/pages/orgs/[orgSlug]/members.vue` — drop inline mock data, read from composables

- [ ] **Step 1: Add `Invitation` type and extend `MockDB` in `useMockStore.ts`**

Find the block of exported types (around line 30) and add:

```ts
export type Invitation = {
  id: string
  orgId: string
  email: string
  role: Role
  token: string
  createdAt: string
}
```

Then find the `MockDB` type and add the `invitations` field:

```ts
export type MockDB = {
  currentUserId: string
  users: User[]
  orgs: Org[]
  memberships: Membership[]
  projects: Project[]
  clusters: Cluster[]
  databases: Database[]
  invitations: Invitation[]
}
```

- [ ] **Step 2: Seed teammates + one invitation in `useMockStore.ts`**

Find the `seed()` function's `users` array (around line 95) and expand it:

```ts
  const meId = uuid()
  const sofieId = uuid()
  const pieterId = uuid()
  const ameliaId = uuid()
  const users: User[] = [
    { id: meId, email: 'jens.decraecker@arinti.ai', displayName: 'Jens De Craecker', avatarColor: '#A3E635' },
    { id: sofieId, email: 'sofie.klok@arinti.ai', displayName: 'Sofie Klok', avatarColor: '#FDE68A' },
    { id: pieterId, email: 'pieter.vandamme@arinti.ai', displayName: 'Pieter Vandamme', avatarColor: '#BAE6FD' },
    { id: ameliaId, email: 'amelia.rossi@arinti.ai', displayName: 'Amelia Rossi', avatarColor: '#FBCFE8' },
  ]
```

Then expand the `memberships` array to attach the three new users to `arintiId`:

```ts
  const memberships: Membership[] = [
    { userId: meId, orgId: arintiId, role: 'owner' },
    { userId: meId, orgId: personalId, role: 'owner' },
    { userId: sofieId, orgId: arintiId, role: 'admin' },
    { userId: pieterId, orgId: arintiId, role: 'member' },
    { userId: ameliaId, orgId: arintiId, role: 'member' },
  ]
```

And add an `invitations` array (just before the `return` at the bottom of `seed()`):

```ts
  const invitations: Invitation[] = [
    {
      id: uuid(),
      orgId: arintiId,
      email: 'yann.meyer@arinti.ai',
      role: 'member',
      token: '9f2a-c4b1-77e8-0a31',
      createdAt: nowMinus(2),
    },
  ]
```

Update the `return`:

```ts
  return { currentUserId: meId, users, orgs, memberships, projects, clusters, databases, invitations }
```

- [ ] **Step 3: Create `app/composables/useMembers.ts`**

```ts
// Members of an organization. Reads from the mock store; when the real API
// lands this file becomes a `$fetch('/api/v1/orgs/:orgId/members')` wrapper.

export type Member = {
  id: string            // user id
  email: string
  displayName: string
  role: Role
}

export function useMembers(
  orgIdRef?: Ref<string | undefined> | ComputedRef<string | undefined>,
) {
  const db = useMockStore()

  const list = computed<Member[]>(() => {
    const orgId = unref(orgIdRef)
    if (!orgId) return []
    return db.value.memberships
      .filter((m) => m.orgId === orgId)
      .map((m) => {
        const user = db.value.users.find((u) => u.id === m.userId)
        return user
          ? { id: user.id, email: user.email, displayName: user.displayName, role: m.role }
          : null
      })
      .filter((m): m is Member => m !== null)
      .sort((a, b) => a.displayName.localeCompare(b.displayName))
  })

  return { list }
}
```

- [ ] **Step 4: Create `app/composables/useInvitations.ts`**

```ts
// Pending invitations for an organization. Reads from the mock store.

export function useInvitations(
  orgIdRef?: Ref<string | undefined> | ComputedRef<string | undefined>,
) {
  const db = useMockStore()

  const list = computed<Invitation[]>(() => {
    const orgId = unref(orgIdRef)
    if (!orgId) return []
    return db.value.invitations
      .filter((i) => i.orgId === orgId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  })

  return { list }
}
```

- [ ] **Step 5: Migrate `members.vue` to the composables**

Replace the existing script block (above `</script>`) with:

```ts
<script setup lang="ts">
import { UserPlus, Mail, Copy, Check } from 'lucide-vue-next'
import { toast } from 'vue-sonner'

const route = useRoute()
const orgSlug = computed(() => route.params.orgSlug as string)

const { findBySlug, roleFor } = useOrgs()
const org = computed(() => findBySlug(orgSlug.value))

const { me } = useMe()

const { list: members } = useMembers(computed(() => org.value?.id))
const { list: invitations } = useInvitations(computed(() => org.value?.id))

const meRole = computed(() => (org.value ? roleFor(org.value.id) : null))

function invite() {
  toast('Invitations are mocked', {
    description: 'In the real app this would issue a token and email it to the invitee.',
  })
}

const copiedToken = useCopyFeedback()
function copyToken(tok: string) {
  navigator.clipboard.writeText(tok).catch(() => {})
  copiedToken.flash()
}
</script>
```

Then in the template, replace `mockMembers` references with `members` and `mockInvitations` with `invitations`. Also replace the `self:` boolean check with `m.id === me.id`. Concretely, find the members `<tbody>`:

```vue
          <tbody>
            <tr
              v-for="m in mockMembers"
              :key="m.id"
```

…with…

```vue
          <tbody>
            <tr
              v-for="m in members"
              :key="m.id"
```

And update every `m.self` usage (there are two in the template — the `v-if` on the "you" badge and the `v-if` on the "manage" button) to `m.id === me.id`.

Find the invitations section:

```vue
      <div v-if="mockInvitations.length">
```

→

```vue
      <div v-if="invitations.length">
```

And inside:

```vue
              <tr v-for="inv in mockInvitations" :key="inv.token" ...>
```

→

```vue
              <tr v-for="inv in invitations" :key="inv.token" ...>
```

- [ ] **Step 6: Render check**

Run the verification helper. Pay special attention to the `members:` line (must be `200`) and the log (no warnings from the composable changes).

- [ ] **Step 7: Commit**

```bash
git add app/composables/useMockStore.ts \
        app/composables/useMembers.ts \
        app/composables/useInvitations.ts \
        app/pages/orgs/\[orgSlug\]/members.vue
git commit -m "$(cat <<'EOF'
Route Members page through composables instead of inline mock data

Adds useMembers() and useInvitations() composables that read from
the shared mock store. Expands the seed with three teammates (Sofie,
Pieter, Amelia) as arinti members and one pending invitation so
the members page keeps its current visual variety. The API seam is
now consistent across every page — swapping for a real backend is
an edit to the composables, not to the page template.

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
EOF
)"
```

---

## Task 5: Add search bar to members table

**Files:**
- Modify: `app/pages/orgs/[orgSlug]/members.vue`

Follows the exact pattern used on project-detail Clusters tab and cluster-detail Databases tab: `flex flex-wrap items-center gap-3` row, search input on the left (`max-w-sm flex-1`), action button pushed right with `ml-auto`.

- [ ] **Step 1: Add search state to `<script setup>`**

Add after the existing `useInvitations` line:

```ts
const memberQuery = ref('')
const filteredMembers = computed(() => {
  const q = memberQuery.value.trim().toLowerCase()
  if (!q) return members.value
  return members.value.filter((m) =>
    m.displayName.toLowerCase().includes(q) ||
    m.email.toLowerCase().includes(q) ||
    m.role.includes(q),
  )
})
```

Also import `Search`:

```ts
import { UserPlus, Mail, Copy, Check, Search } from 'lucide-vue-next'
```

- [ ] **Step 2: Replace the page-content section wrapper to house the search header**

The existing members content starts with:

```vue
    <section class="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <div class="overflow-x-auto rounded-xl border border-border bg-card/30">
        <table class="w-full min-w-[640px] text-sm">
          <thead>
            <tr class="border-b border-border text-left">
              <th class="px-4 py-2.5 font-mono text-[0.65rem] uppercase tracking-wider text-muted-foreground">Member</th>
              <th class="px-4 py-2.5 font-mono text-[0.65rem] uppercase tracking-wider text-muted-foreground">Role</th>
              <th class="px-4 py-2.5"></th>
            </tr>
          </thead>
```

Prepend a search header row and wrap the table in a filter check. The full replacement from `<section` through the members table's closing `</div>` becomes:

```vue
    <section class="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <div>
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

        <div v-if="filteredMembers.length" class="mt-4 overflow-x-auto rounded-xl border border-border bg-card/30">
          <table class="w-full min-w-[640px] text-sm">
            <thead>
              <tr class="border-b border-border text-left">
                <th class="px-4 py-2.5 font-mono text-[0.65rem] uppercase tracking-wider text-muted-foreground">Member</th>
                <th class="px-4 py-2.5 font-mono text-[0.65rem] uppercase tracking-wider text-muted-foreground">Role</th>
                <th class="px-4 py-2.5"></th>
              </tr>
            </thead>
```

Then the existing `<tbody>` stays, but its `v-for` must now iterate `filteredMembers` not `members`:

```vue
            <tbody>
              <tr
                v-for="m in filteredMembers"
                :key="m.id"
```

After the closing `</table>` and `</div>` (of the `overflow-x-auto` wrapper), add the two empty states using the new `<EmptyState>` primitive from Task 1:

```vue
          </tbody>
        </table>
      </div>
      <!-- Has members, but none match the current query -->
      <EmptyState
        v-else-if="members.length"
        variant="filter"
        class="mt-4"
      >
        No members match <span class="font-mono text-foreground">"{{ memberQuery }}"</span>.
      </EmptyState>
      <!-- Shouldn't happen in practice (the signed-in user is always a member), but guard anyway -->
      <EmptyState
        v-else
        :icon="UserPlus"
        title="No members yet"
        description="Invite a teammate to this organization."
        class="mt-4"
      >
        <UiButton @click="invite">
          <UserPlus class="size-3.5" />
          Invite member
        </UiButton>
      </EmptyState>
    </div>
```

Also **remove** the now-duplicate Invite button that used to sit in the hero's right side. Find in the hero:

```vue
          <UiButton @click="invite">
            <UserPlus class="size-3.5" />
            Invite member
          </UiButton>
```

…and delete it along with its containing `<div class="flex flex-wrap items-end justify-between gap-4">` flex alignment. The hero now matches project detail / cluster detail / settings (no right-side button).

- [ ] **Step 3: Render check**

Run the verification helper. Manually eyeball http://localhost:3000/orgs/arinti/members — typing `sofie` should filter to one row, clearing the search should show all four members.

- [ ] **Step 4: Commit**

```bash
git add app/pages/orgs/\[orgSlug\]/members.vue
git commit -m "$(cat <<'EOF'
Add search bar to the members table

Mirrors the project-detail Clusters and cluster-detail Databases
header pattern: search input left, "Invite member" default-size
button right-aligned. Filters by name, email, or role substring.
Two empty states (filter-no-match vs no-members) via <EmptyState>.
Also removes the redundant Invite button from the hero so the
members hero is identity-only like its peers.

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
EOF
)"
```

---

## Task 6: Normalize hero padding, gap, and description margins

**Files:**
- Modify: `app/pages/orgs/[orgSlug]/projects/index.vue` — content section `py-8` → `py-6`
- Modify: `app/pages/orgs/[orgSlug]/members.vue` — hero inner `gap-4` → `gap-6`, description `mt-2` → no margin

- [ ] **Step 1: Align projects-list content-section padding**

Find:

```vue
    <section class="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-8">
```

Replace with:

```vue
    <section class="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-6">
```

- [ ] **Step 2: Restructure members hero to match the settings hero pattern**

The members hero currently has an inner non-flex `<div>` wrapper around breadcrumb/h1/p with ad-hoc `mt-1`/`mt-2` margins, and the outer flex is `gap-4`. Settings — the closest peer (simple breadcrumb + title + description, no side actions) — uses a **direct-children** layout with `gap-2` and no internal margins.

After Task 5's Invite-button removal, the hero looks like:

```vue
      <div class="mx-auto flex max-w-[1280px] flex-col gap-4 px-4 sm:px-6 lg:px-8 pb-8 pt-10">
        <div>
          <PageBreadcrumb :segments="[org.slug, 'Members']" />
          <h1 class="mt-1 text-3xl font-semibold tracking-tight text-foreground">Members</h1>
          <p class="mt-2 text-sm text-muted-foreground">
            People who can access this organization. Roles control what each member can do.
          </p>
        </div>
      </div>
```

Replace the entire hero inner (the `<div class="mx-auto flex max-w-[1280px] ...">` block) with:

```vue
      <div class="mx-auto flex max-w-[1280px] flex-col gap-2 px-4 sm:px-6 lg:px-8 pb-8 pt-10">
        <PageBreadcrumb :segments="[org.slug, 'Members']" />
        <h1 class="text-3xl font-semibold tracking-tight text-foreground">Members</h1>
        <p class="text-sm text-muted-foreground">
          People who can access this organization. Roles control what each member can do.
        </p>
      </div>
```

Changes: outer `gap-4` → `gap-2`, the inner `<div>` wrapper is dropped (breadcrumb/h1/p become direct children of the flex-col), and the ad-hoc `mt-1` / `mt-2` are removed — parent `gap-2` now provides the rhythm. This makes members and settings heroes structurally identical.

- [ ] **Step 3: Render check**

Run the verification helper.

- [ ] **Step 4: Commit**

```bash
git add app/pages/orgs/\[orgSlug\]/projects/index.vue \
        app/pages/orgs/\[orgSlug\]/members.vue
git commit -m "$(cat <<'EOF'
Normalize hero structure and page padding across org-level pages

Projects list content section was py-8 vs. py-6 everywhere else —
aligned to py-6. Members hero is restructured to match the settings
hero: direct children of a gap-2 flex-col, no intermediate wrapper
div, no ad-hoc mt-1/mt-2 on title/description. The two simple heroes
(members, settings) are now structurally identical; project/cluster
detail heroes keep their gap-6 + inner wrapper pattern because they
hold richer content (name+pill+badge row, metadata row, tags).

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
EOF
)"
```

---

## Task 7: Document remaining conventions in CLAUDE.md

**Files:**
- Modify: `CLAUDE.md`

- [ ] **Step 1: Add `<EmptyState>` to the reusable-primitives line**

Find the primitives paragraph (under "Architecture seam") and update to mention `<EmptyState>`:

```md
Reusable UI primitives (prefer these to rolling new ones): `<Hint label="…">` wraps shadcn Tooltip with one-line ergonomics; `<TimeAgo :iso="…">` renders relative-with-absolute-on-hover; `<CopyIdPill :value label>` is the truncated-ID "copy to clipboard" affordance used next to resource names; `<PageBreadcrumb :segments>` is the monospace uppercase trail shown above every hero title (last segment is primary, earlier segments are muted; category-label tier auto-applies to first segment of 3+); `<EmptyState :variant :icon :title :description>` is the dashed-border card used for filter-no-match (`variant="filter"`, py-12, text-only) and first-run (default, py-16, icon + title + description + CTA slot); `<SpotlightGlow>` + `v-spotlight` directive for cursor-tracking glow (clickable surfaces only); `useCopyFeedback()` for button-level copy confirmation.
```

- [ ] **Step 2: Add a micro-convention note at the end of Design tokens**

Find the "Design tokens" section and append a bullet:

```md
- **Icon sizes follow their container**: buttons use `<Icon class="size-3.5" />` (matches default/sm button height); inline pills (CopyIdPill, DSN "copy" links, tag remove) use `size-3`. Don't mix — a `size-3.5` icon on a pill makes it look bloated; a `size-3` icon on a button looks anemic.
```

- [ ] **Step 3: Commit**

```bash
git add CLAUDE.md
git commit -m "$(cat <<'EOF'
Document EmptyState primitive and icon-size convention

Adds <EmptyState> to the reusable-primitives list alongside Hint /
TimeAgo / CopyIdPill / PageBreadcrumb / SpotlightGlow / useCopyFeedback,
and captures the button-vs-pill icon-size rule (size-3.5 in buttons,
size-3 in pills) so future edits don't homogenize the two.

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
EOF
)"
```

---

## Final verification

After the last commit, run one more full render check to make sure everything is still good:

```bash
git log --oneline -7
BEFORE=$(wc -l < /tmp/nuxt-dev.log)
curl -s -o /dev/null -w "projects:  %{http_code}\n" http://localhost:3000/orgs/arinti/projects
curl -s -o /dev/null -w "project:   %{http_code}\n" http://localhost:3000/orgs/arinti/projects/production
curl -s -o /dev/null -w "cluster:   %{http_code}\n" http://localhost:3000/orgs/arinti/projects/production/clusters/primary
curl -s -o /dev/null -w "empty-clu: %{http_code}\n" http://localhost:3000/orgs/personal/projects/playground/clusters/sandbox
curl -s -o /dev/null -w "members:   %{http_code}\n" http://localhost:3000/orgs/arinti/members
curl -s -o /dev/null -w "settings:  %{http_code}\n" http://localhost:3000/orgs/arinti/settings
sleep 1
tail -n +$((BEFORE+1)) /tmp/nuxt-dev.log | grep -iE "warn|error|fail" | tail -10 || echo "clean"
```

Expected: 7 new commits on top of the pre-plan HEAD, every route `200`, log `clean`.
