# Prototype Completeness — Post-Wave-2 Gap Analysis

**Date:** 2026-04-23
**Context:** Wave 2 primitive extraction just landed (`<PageHero>`, `<SettingsCard>`, `<ListHeader>`, `<CreateDialogHeader>`). The shell is consistent. Now evaluating which of the remaining *functional* gaps are worth closing before the real-backend swap.

## Framing

The prototype is a UX-validation vehicle, not a product. Every gap is one of:
- **(a) End-to-end flow that dead-ends when a reviewer clicks through** — a user journey promise the UI breaks.
- **(b) Missing fidelity** — the mocks undersell how the real product will feel.
- **(c) Shell chrome** — nobody notices in a demo; pure icing.

Scope each gap in that order.

---

## Gap 1 — Invite flow dead-ends at a toast

**Current.** [members.vue:27-31](app/pages/orgs/%5BorgSlug%5D/members.vue#L27-L31) — "Invite member" fires `toast('Invitations are mocked')`. No invite dialog, no `create` on `useInvitations`, no acceptance path. The pending-invitations table only renders if the seed has rows (it has none).

**Impact.** Category (a). This is the single largest visible gap — clicking the primary CTA on the Members page does nothing.

**Shape.**
- `InviteMemberDialog` (email + role select). `useInvitations.create({ orgId, email, role })` pushes a token into `db.value.invitations`.
- Pending table gains a Revoke row action (reuse `ConfirmDeleteDialog`).
- Acceptance: simple path — add an "Accept as [me]" inline button that converts the invitation into a membership. Realistic path (dedicated `/invites/:token` page) requires a second-user concept the mock doesn't have; not worth it for a prototype.

**Complexity.** 1 dialog + 3 composable functions (`create`, `revoke`, `accept`) + row actions on the pending table. Half a day.

**Dependencies.** None. `useInvitations` already exists as the API seam.

---

## Gap 2 — Members table has no row actions

**Current.** [members.vue:96-104](app/pages/orgs/%5BorgSlug%5D/members.vue#L96-L104) — each row renders a `manage` text button that toasts "Actions not wired in prototype". No change-role, no remove.

**Impact.** Category (a). Members is "look but don't touch."

**Shape.**
- Replace the text button with `<UiDropdownMenu>`: "Change role…" + "Remove from org…".
- `ChangeRoleDialog` — role select. Or swap inline to a role `<select>` in-row; lighter, but diverges from the dialog pattern everywhere else.
- Remove uses existing `ConfirmDeleteDialog` (without type-to-confirm — overkill for members).
- `useMembers.updateRole(userId, role)` + `useMembers.remove(userId)`.
- **Refuse-while-last-admin guard** to mirror the org-level "refuse-while-non-empty" policy — can't demote or remove the last admin.
- Self-row action already suppressed via `v-if="m.id !== me.id"`; keep.

**Complexity.** 1 dialog, 2 composable functions, dropdown wiring. ~2 hours.

---

## Gap 3 — Provisioning is a 3.5s timer, not a state machine

**Current.** [useClusters.ts:63-71](app/composables/useClusters.ts#L63-L71) — single `setTimeout(3500)` flips `status: 'provisioning'` → `'healthy'`. The cluster Overview tab's "Recent activity" pane is hard-coded `mockEvents` (static). No intermediate phases, no real-time event flow.

**Impact.** Category (b). The highest-fidelity single change in this list. Reviewers watching the page see the status snap; a real provisioner would show volumes→instances→bootstrap→ready with streaming events.

**Shape.** A chained `setTimeout` sequence that advances a `status.phase` field and pushes events into `db.value.events[]` (new):

| Phase                     | Duration | Event lines                                                    |
|--------------------------|----------|----------------------------------------------------------------|
| `provisioning.volumes`   | 800ms    | `Creating 100 GiB data volume`                                 |
| `provisioning.instances` | 1200ms   | `Starting primary (instance 0)` → `Starting replica …`         |
| `provisioning.bootstrap` | 700ms    | `Running initdb`, `Creating role <cluster>_app`                |
| `provisioning.ready`     | 800ms    | `Health probe passed` → `status = healthy`                     |

Refactor the Overview tab's `mockEvents` computed to read from `db.value.events[]`. Events older than 24h are pruned on write.

Optional: 5% post-ready degraded flicker. Flavor only; not required.

**Complexity.** ~60 lines in `useClusters.create`, a new `events` array in `useMockStore`, a small refactor of the Overview tab's activity pane. Half a day.

**Dependencies.** None strictly, but unlocks Gap 8 for free.

**ROI.** Highest fidelity-per-line change on the list.

---

## Gap 4 — Mock store resets on every refresh

**Current.** `useState('neon-poc:mock-store', seed)` reinitializes on page refresh. Navigation *within* the app preserves state; cmd-R wipes everything (new projects, tag edits, cluster moves).

**Impact.** Category (b). Small but noticeable — a reviewer who refreshes to test a bookmark loses their demo state. Embarrassing when it happens live.

**Shape.** A `plugins/mockPersistence.client.ts` that:
- Restores `db.value` from `localStorage.getItem('neon-poc:mock-store:v1')` on client boot.
- `watch(db, ..., { deep: true })` serializes on every mutation.
- Version the key so a seed-schema change clears old state rather than crashing on mismatched shapes.
- Add a "Reset demo data" item to the user menu (replaces or joins the "Support" item — see Gap 7).

**Complexity.** ~40 lines. One edge case: plugin must be `.client.ts`-only because localStorage is browser-only, but `useState` also needs to run during SSR. Confirm SSR path doesn't crash when localStorage is absent (it shouldn't — plugin just doesn't restore).

**ROI.** Medium. Invisible until a refresh happens.

---

## Gap 5 — Cluster resize / upgrade is missing

**Current.** Cluster Settings tab's "Cluster" card description reads *"Immutable in the prototype. Resizing compute and storage is post-MVP."* All storage/instance/pg-version fields are read-only `KVRow`s.

**Impact.** Category (a) in the sense of "Settings tab is a wall" — but the copy is honest about it. Reviewers with a scaling question get a clear "later" answer.

**Shape.** Incremental, not a monolithic editor. Add one edit path at a time:
1. **Increase storage** — button in the Cluster card, slider from `current` to `current*4`. Storage can only grow.
2. **Change Postgres version** — select of *newer* versions only. v17 → v18 fine; v17 → v16 forbidden.
3. **Add instance** — +1 up to max 3.

Each flow goes through an async `useClusters.update()` with a transient `'updating'` status that reverts to `'healthy'` after 2s. Same state-machine primitive as Gap 3 if we land Gap 3 first.

**Complexity.** Per flow: 1 dialog + 1 composable method + a KVRow→button swap. Could bundle into one `EditClusterDialog` but that invites scope creep — recommend picking (1) storage only first, highest demo value.

**Dependencies.** Gap 3 is a nice-to-have (shared `status.phase` primitive), not required.

---

## Gap 6 — Database admin beyond create/delete

**Current.** `useDatabases` has `create` and `remove` only. No rename, no owner change, no per-database credential retrieval.

**Impact.** Category (c). Most demos don't drill into individual databases past "can I make one?" The create → connect → delete loop is complete as-is.

**Recommendation.** **Defer.** The one thing that might be worth adding cheaply is a row-action menu with "Copy connection string" — the DSN is already generated via [mockConnection(cluster, databaseName)](app/composables/useClusters.ts#L137) and dev-users will want it. Rename and owner-change belong to a later admin-UI phase, and *owner* semantics couple tightly to CNPG's role model, so building speculative UI here creates churn when the real backend lands.

---

## Gap 7 — User menu items are all toast-only

**Current.** [UserMenu.vue:35-51](app/components/UserMenu.vue#L35-L51) — Profile / What's new / Keyboard shortcuts / Support / Sign out all fire `toast('Not wired in the prototype')`.

**Impact.** Category (c). Shell chrome; reviewers rarely click past "oh it's a menu." Toast is honest.

**Options.**
- **a) Leave as toasts.** Status quo.
- **b) Trim.** Drop everything except Sign out. Make Sign out real (clear store, redirect to a placeholder). The current menu advertises features that don't exist; trimming is cheaper than building them.
- **c) Build real pages** — ~1 day, zero product value in a prototype.

**Recommendation.** **(b).** What's new and shortcuts can come back when they have content.

---

## Gap 8 — Notifications bell is toast-only

**Current.** [AppTopBar.vue:52-61](app/components/AppTopBar.vue#L52-L61) — Bell fires `toast('Notifications', ...)`. The red dot is static.

**Impact.** Category (c). Ambient chrome.

**Shape.** Becomes free if Gap 3 ships — turn the bell into a popover that reads the same `db.value.events[]` feed, filtered to the current org. Same source of truth as the per-cluster activity pane.

**Recommendation.** **Build only if Gap 3 ships.** A separate "fake notifications" source that duplicates Gap 3's events is not worth the complexity.

---

## Gap 9 — Branching / backups / monitoring

**Current.** No UI. Spec §9 parks these for phase 7+.

**Recommendation.** **Don't add.** A reviewer asking "where are backups?" is the *right* signal — means the tab structure is intuitive. Stub tabs that say "coming soon" create review noise. Keep the prototype honest: what's built, works; what isn't, isn't advertised.

---

## Suggested phasing

Ordered by perceived-fidelity-per-hour:

### Wave 3 — close the members dead-ends (≈1 day)
- Gap 1: Invite flow (dialog + accept + revoke)
- Gap 2: Members row actions (change role + remove, with last-admin guard)

Closes the biggest functional holes in one coherent surface.

### Wave 4 — demo fidelity (≈1 day)
- Gap 3: Provisioning state machine with event stream
- Gap 8: Notifications bell piped to the event stream *(free once Gap 3 lands)*
- Gap 4: localStorage persistence

This is the wave that makes the prototype *feel* like a product in a demo. Gap 3 is the keystone.

### Wave 5 — Settings surface completeness (≈½ day)
- Gap 5a: Increase cluster storage (one flow, demonstrates Settings is a real surface)
- Gap 7: Trim user menu (5 minutes — pure deletion)

### Parked
- Gap 6: Database admin extensions — revisit with CNPG owner semantics
- Gap 9: Branching/backups/monitoring — per spec

---

## Cross-cutting opportunity — `<FormDialog>` wrapper

Gaps 1, 2, 3 (optional), and 5 all share a pattern:

```
open dialog → fill form → await composable.mutate(...) → close → toast.success(...)
                                                              → or inline error
```

The five create-dialogs already do this by hand, and the new Wave-3 dialogs will too. When the seventh or eighth call site comes up, it's time to extract a `<FormDialog>` that owns the header (via `<CreateDialogHeader>`), the footer button row, the submit/loading/error state, and the success/error toast wiring. Wave 2 closed the *chrome* half of dialog duplication; this would close the *wiring* half.

**Not required for Wave 3.** Flagged as something to consider after Wave 3 surfaces concrete duplication to extract from.
