# Neon-inspired Postgres Control Panel — Design

**Date:** 2026-04-22
**Codename:** `neon-poc`
**Status:** Draft — pending user review

## 1. Scope & Goals

Build a web-based control panel for provisioning and managing Postgres clusters on a single shared Kubernetes cluster via CloudNativePG (CNPG). The UX borrows from Neon: a multi-tenant information architecture of **Organizations → Projects → Clusters → Databases**, polished shadcn-vue UI, copy-paste connection strings, self-service creation flows.

### In-scope (MVP)

- OIDC sign-in via Authentik (no local passwords)
- Create / list / view / delete organizations
- Invite and manage members within an organization (roles: `owner`, `admin`, `member`)
- Create / list / view / delete projects inside an organization
- Create / list / view / delete Postgres clusters inside a project (CNPG `Cluster` CR)
- Create / list / view / delete databases inside a cluster (CNPG `Database` CR)
- Display connection strings (DSN, `psql` command) from CNPG-generated secrets
- Cluster status surface (healthy / degraded / provisioning, instance count)

## 2. Non-Goals (MVP)

Explicit so nobody expects them:

- Branching / copy-on-write (CNPG does not support it)
- Autoscaling / serverless compute
- Multi-region / multiple data planes
- Billing, quotas, usage metering
- Backups / restore UI (CRDs exist, no UI yet)
- Read replicas as first-class UX (CNPG handles replicas implicitly via `instances`)
- Role / user management inside Postgres databases
- API tokens, webhooks, audit-log UI
- Local-password authentication or alternate IdPs (Authentik only)
- Pooling (PgBouncer `Pooler` CRD) UI

## 3. Domain Model

```
User ──── Membership ──── Org
                            │
                            └── Project
                                  │
                                  └── Cluster ──(maps 1:1)──► CNPG Cluster CR
                                        │
                                        └── Database ──(maps 1:1)──► CNPG Database CR
```

### App-database tables (Drizzle + Postgres)

- `users` — `id`, `email`, `oidc_sub`, `oidc_issuer`, `display_name`, `created_at`; unique `(oidc_issuer, oidc_sub)`
- `orgs` — `id`, `slug`, `name`, `created_at`
- `memberships` — `user_id`, `org_id`, `role` (`owner` / `admin` / `member`); unique `(user_id, org_id)`
- `projects` — `id`, `org_id`, `slug`, `name`, `created_at`
- `clusters` — `id`, `project_id`, `name`, `cnpg_cr_name`, `desired_instances`, `pg_version`, `storage_size`, `created_at`
- `databases` — `id`, `cluster_id`, `name`, `cnpg_db_cr_name`, `owner_role`, `created_at`
- `invitations` — `id`, `org_id`, `email`, `role`, `token`, `expires_at`

All CNPG resources live in a single control-plane-owned namespace (see §5); `projects` therefore holds no K8s-layout column.

### Invariants

- `(org_id, project.slug)` unique
- `(project_id, cluster.name)` unique
- `(cluster_id, database.name)` unique

## 4. High-Level Architecture

```
┌─────────────────────────────────────────┐
│  Browser (Vue 3 + Nuxt pages + shadcn)  │
└──────────────┬──────────────────────────┘
               │  HTTPS  (session cookie)
┌──────────────▼──────────────────────────┐
│  Nitro server (Nuxt built-in)           │
│  ├── /api/v1/...        REST handlers   │
│  ├── Drizzle ORM        (app data)      │
│  ├── K8s client         (CNPG CRs)      │
│  └── OIDC (nuxt-auth-utils)             │
└──────┬───────────────┬──────────────────┘
       │ tcp           │ https            │ https + SA token
┌──────▼───────┐  ┌────▼─────────┐  ┌─────▼──────────────────┐
│ App Postgres │  │ Authentik    │  │ Kubernetes API         │
│ (Drizzle)    │  │ (OIDC IdP)   │  │   └── CNPG operator    │
└──────────────┘  └──────────────┘  │         ├── Cluster CR │
                                    │         ├── Database CR│
                                    │         └── Secrets    │
                                    └────────────────────────┘
```

Nuxt's built-in Nitro server hosts both the UI (SSR) and the REST API — no separate backend service for MVP.

## 5. CloudNativePG Mapping

All CNPG resources live in **one shared namespace** (the control-plane data namespace, e.g. `neon-poc-data`, configurable via env). Tenant scoping is done entirely through **labels**, not namespaces. This is explicitly a POC choice: it keeps the K8s footprint small and RBAC simple at the cost of weaker K8s-native isolation. See §12 for the migration path if we later outgrow this layout.

| Control-panel concept | K8s resource                                                          | Where                         |
| --------------------- | --------------------------------------------------------------------- | ----------------------------- |
| Organization          | (app DB only, no K8s object)                                          | —                             |
| Project               | (app DB only, no K8s object)                                          | —                             |
| Cluster               | `cnpg.io/v1.Cluster`                                                  | shared namespace              |
| Cluster credentials   | `Secret` (`<cluster-cr>-app`, `<cluster-cr>-superuser`) by CNPG       | shared namespace              |
| Database              | `cnpg.io/v1.Database`                                                 | shared namespace              |
| Cluster services      | `Service` (`<cluster-cr>-rw`, `<cluster-cr>-ro`) by CNPG              | shared namespace              |

### Naming

Since tenants share a namespace, CR names must not collide across tenants. The control panel therefore names CRs from its own UUIDs rather than from user-chosen names:

- Shared namespace: configured via env (e.g., `K8S_DATA_NAMESPACE=neon-poc-data`) — created out-of-band before the control panel runs
- Cluster CR name: `pg-<clusterId>` where `clusterId` is the UUID from the app DB — 39 chars, DNS-1123-safe
- Database CR name: `db-<databaseId>` — same pattern
- User-chosen names (`clusters.name`, `databases.name`) are display-only and uniqueness is enforced in the app DB, not in K8s

### Labels (applied to every managed CR and used for list queries)

- `neon-poc.io/managed=true` — every CR the control panel creates carries this
- `neon-poc.io/org=<orgId>` — tenant isolation boundary for list/delete operations
- `neon-poc.io/project=<projectId>`
- `neon-poc.io/cluster=<clusterId>` — set on the Cluster CR itself and on its Database CRs
- All list queries MUST include a `labelSelector` — never a bare `list` call — and it is the responsibility of a single helper in the K8s client layer to enforce this

### Control-plane K8s permissions

One service account, bound via a namespace-scoped `Role` (NOT a `ClusterRole`) inside the shared namespace, with:

- `get/list/watch/create/update/patch/delete` on `cnpg.io/clusters`, `cnpg.io/databases`
- `get/list/watch` on `secrets`, `pods`, `services`, `events`

Because the binding is a `RoleBinding` inside one namespace, the control plane has **no ability to touch anything elsewhere in the K8s cluster** — a meaningful blast-radius reduction over a `ClusterRole`-based design.

## 6. Multi-Tenancy Model

Authorization lives in the control plane, not in K8s:

- Every API request resolves `current_user` → set of `(org_id, role)` memberships
- Resources in the URL path (`/orgs/:orgId/projects/:projectId/...`) are checked against the membership table in a single middleware
- Role semantics:
  - `owner` — everything including delete org / manage other owners
  - `admin` — everything except delete org / manage owners
  - `member` — read-only for MVP (upgradeable later to "create resources")

Under the shared-namespace layout (§5) K8s provides **no tenant isolation at all** — the control plane is the sole authorization boundary. Every list query to the K8s API MUST include the tenant's `neon-poc.io/org=<orgId>` label selector; every single-resource read/write MUST verify the returned object carries the expected `neon-poc.io/org` label before acting on it. These two invariants are the whole multi-tenancy story for the data plane and must be covered by automated tests.

## 7. Auth Approach

- Provider: **Authentik via OIDC** (authorization code flow + PKCE)
- Library: `nuxt-auth-utils` OIDC helper; session cookie after callback
- Endpoints wired into Nitro:
  - `GET /auth/login`    → redirect to Authentik
  - `GET /auth/callback` → exchange code, upsert user, create session
  - `POST /auth/logout`  → clear session, redirect to Authentik end-session endpoint
  - `GET /auth/me`       → current user + memberships
- JIT provisioning: on first callback, upsert `users` keyed by `(oidc_issuer, oidc_sub)`; populate `email` and `display_name` from the ID token
- New users land on "Create your first org OR accept a pending invitation"
- Invitations: token-based; they attach an existing (or first-time-via-OIDC) user to an org — no password field anywhere
- Required env: `OIDC_ISSUER`, `OIDC_CLIENT_ID`, `OIDC_CLIENT_SECRET`, `OIDC_REDIRECT_URI`, `SESSION_SECRET`
- Trust boundary: the control panel trusts Authentik's `email_verified` claim

## 8. API Surface (REST, under `/api/v1`)

```
GET    /auth/login
GET    /auth/callback
POST   /auth/logout
GET    /auth/me

GET    /orgs
POST   /orgs
GET    /orgs/:orgId
PATCH  /orgs/:orgId
DELETE /orgs/:orgId

GET    /orgs/:orgId/members
POST   /orgs/:orgId/invitations
POST   /invitations/:token/accept
DELETE /orgs/:orgId/members/:userId
PATCH  /orgs/:orgId/members/:userId          # change role

GET    /orgs/:orgId/projects
POST   /orgs/:orgId/projects
GET    /projects/:projectId
DELETE /projects/:projectId

GET    /projects/:projectId/clusters
POST   /projects/:projectId/clusters
GET    /clusters/:clusterId                  # includes live K8s status
DELETE /clusters/:clusterId

GET    /clusters/:clusterId/databases
POST   /clusters/:clusterId/databases
GET    /databases/:databaseId
DELETE /databases/:databaseId

GET    /clusters/:clusterId/connection       # DSN + psql cmd, pulled from K8s Secret
```

Resource IDs in the app DB are UUIDs; CR names are derived from them. Cluster GET returns both our own metadata and live K8s status (phase, ready replicas, recent events).

## 9. UX Blueprint (Neon-inspired)

### Global chrome

- Top-left: org switcher (combobox listing all orgs the user belongs to, plus "Create organization")
- Top-right: user menu (profile, sign out)
- Left sidebar (per org): `Projects`, `Members`, `Settings`

### Project list page

Grid of project cards — name, slug, `N clusters`, last activity, "New Project" button top-right.

### Project detail page

- Breadcrumb: `Org / Project`
- Tabs: `Clusters`, `Settings`
- Clusters tab: table with `Name`, `PG version`, `Instances`, `Status badge`, `Created`, `Actions`

### Cluster detail page

- Breadcrumb: `Org / Project / Cluster`
- Hero: cluster name, status badge, instances, PG version, storage
- Tabs: `Overview`, `Databases`, `Connection`, `Settings`
- `Connection` tab: copyable DSN for the `app` Postgres user (read from the CNPG-generated `<cluster>-app` Secret), copyable `psql` one-liner, "reveal password" button; explicit note that credentials render live from K8s and are not stored by the control panel. The `superuser` DSN is intentionally not surfaced in the UI for MVP.
- `Databases` tab: table + "New database" dialog

### Create flows (shadcn-vue `Dialog`)

- Create Org: name, slug (auto-generated from name, editable)
- Create Project: name, slug
- Create Cluster: name, PG version (15 / 16 / 17), instances (1 / 2 / 3), storage size (10 / 20 / 50 / 100 GiB)
- Create Database: name, owner role (default `app`)

### Delete flows

Confirmation dialog requiring the user to type the resource name. Hard delete (no soft-delete in MVP).

## 10. Tech Stack Decisions

| Concern            | Choice                                       | Why                                          |
| ------------------ | -------------------------------------------- | -------------------------------------------- |
| UI framework       | Nuxt 4 + Vue 3 (already installed)           | Already scaffolded                           |
| Component library  | shadcn-vue (already installed)               | Already scaffolded; MCP configured           |
| Styling            | Tailwind 4 (already installed)               | Already scaffolded                           |
| Server runtime     | Nitro (Nuxt built-in)                        | No separate backend for MVP                  |
| Auth               | `nuxt-auth-utils` OIDC helper                | Nitro-native sessions; generic OIDC          |
| IdP                | Authentik                                    | User-provided; standard OIDC                 |
| App DB             | Postgres (separately provisioned)            | Rich types; avoids bootstrap loop            |
| ORM                | Drizzle                                      | TypeScript-first; SQL-close                  |
| Migrations         | Drizzle Kit                                  | Same ecosystem                               |
| K8s client         | `@kubernetes/client-node`                    | Official                                     |
| Validation         | Zod                                          | Shared between client and Nitro handlers     |
| OIDC client        | `openid-client` (via `nuxt-auth-utils`)      | Certified OIDC library                       |
| Testing            | Vitest + Playwright                          | Nuxt-native                                  |

### Repository layout

The Nuxt app lives at the repo root — there is no `neon-frontend/` subpackage or npm workspace wrapper. Conventional Nuxt roots:

- `app/` — Vue 3 pages, layouts, app-level config (Nuxt auto-discovers `app/pages/`, `app/layouts/`, etc.)
- `components/` — shared Vue components (shadcn-vue-generated via the MCP server and custom)
- `server/` — Nitro server code
  - `server/api/v1/…` — REST handlers listed in §8
  - `server/utils/…` — K8s client wrapper (label-scoping helper from §5), OIDC helper, Drizzle DB handle, auth/membership middleware
- `server/db/` (or `drizzle/`) — Drizzle schema and migrations
- `docs/superpowers/specs/` — design specs (this file)
- `nuxt.config.ts`, `package.json`, `tsconfig.json`, `components.json` — root-level Nuxt / shadcn-vue config

Env vars consumed at runtime:

- `OIDC_ISSUER`, `OIDC_CLIENT_ID`, `OIDC_CLIENT_SECRET`, `OIDC_REDIRECT_URI`, `SESSION_SECRET` (see §7)
- `K8S_DATA_NAMESPACE` — the single shared namespace CNPG resources live in (see §5)
- `DATABASE_URL` — connection string for the separately-provisioned app Postgres (see §12 app-DB bootstrap)
- `KUBECONFIG` or in-cluster service-account token — resolved automatically by `@kubernetes/client-node`

## 11. MVP Delivery Slice (phased)

Each phase is independently demoable.

1. **Foundation** — Drizzle schema + migrations, OIDC login/callback/logout, `/auth/me`, minimal dashboard shell
2. **Orgs & memberships** — create org, list orgs, switch org, invite via token
3. **Projects** — create, list, delete (app DB only; no K8s writes yet)
4. **Clusters** — create, list, detail, delete; CNPG `Cluster` CR lifecycle in the shared namespace with tenant labels; status polling
5. **Databases** — create, list, delete; CNPG `Database` CR lifecycle; label-scoped queries
6. **Connection details** — read the CNPG-generated `<cluster-cr>-app` Secret, render DSN and psql command

Stretch (post-MVP, natural next): monitoring embeds, pooler toggle, backup schedules, Authentik group → membership sync.

## 12. Risks & Open Questions

- **Expectation mismatch with Neon.** Users who know Neon will look for branching. Docs must make clear that this is "Neon-inspired UX on top of CloudNativePG" — no branching, no copy-on-write, no serverless.
- **Shared-namespace isolation is app-enforced.** All tenants' CNPG CRs and secrets live side by side in one namespace. A missing `labelSelector` on a list call, or a missing label-check on a single-resource fetch, would leak tenants. Mitigations: a single K8s client wrapper that refuses unlabelled queries, plus integration tests that assert cross-tenant isolation.
- **Migration path to per-namespace layout.** If the POC graduates we expect to move to namespace-per-org (Option C) or namespace-per-project (Option A). Keeping the K8s layout behind a single `ResourceLayout` abstraction inside the server code (even as a concrete Option-B implementation for now) makes that migration a focused refactor rather than a rewrite.
- **Status freshness.** Polling the K8s API on every `GET /clusters/:id` works but is costly. Acceptable for MVP; a watch-cache is a post-MVP optimization.
- **Secret handling.** CNPG secrets are read on demand and never persisted. The `/connection` endpoint requires the requester to be a member of the org. Audit logging of secret reads is post-MVP.
- **K8s API downtime.** If the K8s API is unavailable, resource creation endpoints must fail with a 503, not a 500.
- **Deletion ordering.** Deleting a project requires deleting all clusters (and therefore databases) first. MVP policy: **refuse-while-non-empty** (simpler, safer than cascade).
- **App-DB bootstrap.** If the control panel's own DB were CNPG-managed in the same cluster, a chicken-and-egg problem emerges. MVP assumption: the app DB is a separately provisioned Postgres (managed service or a CNPG cluster created once by hand, out-of-band).
- **IdP coupling.** Login depends on Authentik availability with no local fallback. Acceptable for an internal tool.
- **Email-claim trust.** We trust Authentik's `email_verified` claim. Documented, not validated further.

## 13. Assumptions You Might Want to Change

1. Auth = OIDC via Authentik; Authentik groups are **not** mapped to memberships in MVP
2. ORM = Drizzle (could be Prisma or Kysely)
3. Deletion policy = refuse-while-non-empty (could be cascade-with-confirmation)
4. Member role = read-only (could be "create resources")
5. Invitation delivery = stubbed (invitation UI surfaces a token the inviter copies; no email sent)
6. App DB = separately provisioned Postgres (not self-hosted by this control panel)
7. K8s resource layout = **single shared namespace + labels** (Option B); per-org or per-project namespaces are a planned later option (Option C / A)
