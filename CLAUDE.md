# neon-poc

Neon-inspired Postgres control panel prototype. Nuxt 4 + Vue 3 + Tailwind 4 + shadcn-vue at repo root.

Design spec: [docs/superpowers/specs/2026-04-22-neon-control-panel-design.md](docs/superpowers/specs/2026-04-22-neon-control-panel-design.md) — read §5 (CloudNativePG mapping / per-cluster role) and §9 (UX) before changing product behavior.

## Product conventions

- **Scrub K8s/CNPG vocabulary from user-facing UI copy** — no "namespace", "CR", "operator", "pod", "Kubernetes", "CNPG" in labels, descriptions, tooltips, or empty states. The platform is presented as managed Postgres; deployment details are hidden by design. Source-code comments may mention K8s freely.
- **Spotlight/glow effects (`v-spotlight` + `<SpotlightGlow>`) go only on clickable surfaces** — applying them to passive cards creates false affordance.
- **Deletion policy is refuse-while-non-empty** at org / project / cluster levels.

## Architecture seam (prototype → real backend)

Mock store: `useState('neon-poc:mock-store', seed)` in [app/composables/useMockStore.ts](app/composables/useMockStore.ts). Feature composables (`useOrgs`, `useProjects`, `useClusters`, `useDatabases`, `useMe`) are the API seam — swapping in `$fetch('/api/v1/...')` replaces those files, not pages.

## Stack gotchas

- shadcn-vue Sonner exports as `Toaster`, so the toaster is `<UiToaster>` (NOT `<UiSonner>`).
- New Nuxt plugins (`app/plugins/*.ts`) do NOT register via HMR — restart `npm run dev`.
- Directives used inside `<template>` must live in *universal* plugin files. `.client.ts` breaks SSR with `Cannot read properties of undefined (reading 'getSSRProps')`.
- CSS `mask-image` applies to all descendants of its element — put decorative masks on a `::before` layer with `isolation: isolate` + `z-index: -1` so content stays unmasked (pattern: `.bg-grid-fade` in [app/assets/css/tailwind.css](app/assets/css/tailwind.css)).

## Design tokens

- Dark-first, single accent color: lime `oklch(0.87 0.22 130)` (CSS var `--primary`). Use sparingly.
- Fonts: Geist (body), JetBrains Mono (code / IDs / DSNs). Do NOT introduce Inter, Roboto, or Space Grotesk.

## Commit

`Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>`
