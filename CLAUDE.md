# neon-poc

Neon-inspired Postgres control panel prototype. Nuxt 4 + Vue 3 + Tailwind 4 + shadcn-vue at repo root.

Design spec: [docs/superpowers/specs/2026-04-22-neon-control-panel-design.md](docs/superpowers/specs/2026-04-22-neon-control-panel-design.md) — read §5 (CloudNativePG mapping / per-cluster role) and §9 (UX) before changing product behavior.

## Product conventions

- **Scrub K8s/CNPG vocabulary from user-facing UI copy** — no "namespace", "CR", "operator", "pod", "Kubernetes", "CNPG" in labels, descriptions, tooltips, or empty states. The platform is presented as managed Postgres; deployment details are hidden by design. Source-code comments may mention K8s freely.
- **Spotlight/glow effects (`v-spotlight` + `<SpotlightGlow>`) go only on clickable surfaces** — applying them to passive cards creates false affordance.
- **Deletion policy is refuse-while-non-empty** at org / project / cluster levels.
- **Success feedback stays inline** (tooltip + icon swap via `useCopyFeedback`, or equivalent local signal). Toasts are reserved for errors and async failures — don't double-notify with both.
- **Consistency across peer surfaces is mandatory.** Before building a header / toolbar / action row that parallels an existing one (project-detail ↔ projects-list, cluster-detail ↔ project-detail, etc.), diff against the reference and match its button sizes, spacing, copy pattern, and chrome structure. Variations need a concrete reason, not gut feel.
- **Hero answers "what is this?", Settings answers "tell me more".** Identity (name, tags, resource ID) lives in the hero; lifecycle/reference metadata (created timestamp, region, immutable config) and editable settings live in the Settings tab. Computed counts that already appear elsewhere (tab badges, visible tables) don't belong in the hero either.
- **Owner role is untouchable.** `useMembers.updateRole` and `useMembers.remove` refuse the `owner` role; the Members dropdown suppresses the action trigger entirely on owner rows. Ownership transfer is a separate out-of-scope flow. Keep this guard paired — UI suppression + composable refusal — so users never see an option the backend would reject.
- **Invite "Accept" is a prototype simulation.** `useInvitations.accept` materializes a brand-new mock user from the invitation's email so the invitee visibly joins the Members table. The real backend will resolve tokens against a separately-authenticated session; new flows that depend on "invitee identity" should not rely on this shortcut.

## Architecture seam (prototype → real backend)

Mock store: `useState('neon-poc:mock-store', seed)` in [app/composables/useMockStore.ts](app/composables/useMockStore.ts). Feature composables (`useOrgs`, `useProjects`, `useClusters`, `useDatabases`, `useMe`) are the API seam — swapping in `$fetch('/api/v1/...')` replaces those files, not pages.

Reusable UI primitives (prefer these to rolling new ones): `<PageHero :segments :title :description?>` is the top-of-page hero on every page — `#title-aside` slot for inline content beside the h1 (CopyIdPill, status badge); default slot for everything below the title (tags, metadata row, stats strip) with siblings auto-spaced `mt-3 space-y-3`; `<SettingsCard :title :description? tone="default|danger">` is the rounded-xl bordered card used for every Settings-tab section and for Move / Danger-zone cards (tone="danger" flips border/bg/title to the destructive palette); `<ListHeader v-model :placeholder>` is the search-input + right-aligned action-button row above every list/table (projects grid, members, clusters, databases), default slot is the action button; `<CreateDialogHeader :icon :title :description? tone="default|danger">` is the icon-circle + title + description header at the top of every create/confirm dialog (tone="danger" flips the icon circle tint; `#description` slot for rich content); `<Hint label="…">` wraps shadcn Tooltip with one-line ergonomics; `<TimeAgo :iso="…">` renders relative-with-absolute-on-hover; `<CopyIdPill :value label>` is the truncated-ID "copy to clipboard" affordance used next to resource names; `<PageBreadcrumb :segments>` is the monospace uppercase trail shown above every hero title (last segment is primary, earlier segments are muted; category-label tier auto-applies to first segment of 3+); `<EmptyState :variant :icon :title :description>` is the dashed-border card used for filter-no-match (`variant="filter"`, py-12, text-only) and first-run (default, py-16, icon + title + description + CTA slot); `<SpotlightGlow>` + `v-spotlight` directive for cursor-tracking glow (clickable surfaces only); `useCopyFeedback()` for button-level copy confirmation.

Peer detail-page templates: [project detail](app/pages/orgs/%5BorgSlug%5D/projects/%5BprojectSlug%5D/index.vue) and [cluster detail](app/pages/orgs/%5BorgSlug%5D/projects/%5BprojectSlug%5D/clusters/%5BclusterName%5D/index.vue) share the shape — hero = breadcrumb + `name [<CopyIdPill>] [status badge?]` + tag strip; list tab (Clusters / Databases) = search input left, default-size action button right, `mt-4` rounded-xl table; Settings tab = `<KVRow>` metadata rows + `<TagInput>` editor + Move/Danger cards. Copy the shape for new detail pages.

## Stack gotchas

- shadcn-vue Sonner exports as `Toaster`, so the toaster is `<UiToaster>` (NOT `<UiSonner>`).
- New Nuxt plugins (`app/plugins/*.ts`) do NOT register via HMR — restart `npm run dev`.
- Directives used inside `<template>` must live in *universal* plugin files. `.client.ts` breaks SSR with `Cannot read properties of undefined (reading 'getSSRProps')`.
- CSS `mask-image` applies to all descendants of its element — put decorative masks on a `::before` layer with `isolation: isolate` + `z-index: -1` so content stays unmasked (pattern: `.bg-grid-fade` in [app/assets/css/tailwind.css](app/assets/css/tailwind.css)).
- Radix/reka-ui controlled props (`open`, `value`, etc.) release to their default behavior only when passed `undefined`. For *sometimes-controlled* usage (e.g. force a tooltip open briefly), bind `flag || undefined` — a literal `false` locks the component in controlled-closed mode.
- `ConfirmDeleteDialog` supports non-delete verbs via `action-verb` + `pending-label` props (both default to `Delete` / `Deleting…`). For revoke / remove / discard flows, pass the right verb rather than forking a parallel "ConfirmActionDialog" — the type-to-confirm semantics are identical, only the button copy changes.

## Design tokens

- Dark-first, single accent color: lime `oklch(0.87 0.22 130)` (CSS var `--primary`). Use sparingly.
- Fonts: Geist (body), JetBrains Mono (code / IDs / DSNs). Do NOT introduce Inter, Roboto, or Space Grotesk.
- **Icon sizes follow their container**: buttons use `<Icon class="size-3.5" />` (matches default/sm button height); inline pills (CopyIdPill, DSN "copy" links, tag remove) use `size-3`. Don't mix — a `size-3.5` icon on a pill makes it look bloated; a `size-3` icon on a button looks anemic.

## Commit

`Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>`
