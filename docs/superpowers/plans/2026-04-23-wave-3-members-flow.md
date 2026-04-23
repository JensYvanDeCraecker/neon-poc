# Wave 3 — Members Flow Completeness Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the Members page from look-but-don't-touch into a working mutation surface: invitations actually issue, revoke, and accept (creating a new mock user + membership); row actions actually change roles and remove members, with an owner-protection guard.

**Architecture:** All mutations flow through the existing composable seam (`useInvitations`, `useMembers`) so a later real-API swap only touches those files. Two new dialog components (`<InviteMemberDialog>`, `<ChangeRoleDialog>`) follow the established dialog pattern (`CreateDialogHeader` + `defineModel` open + local `pending`/`error`/`reset`). A small extension to `<ConfirmDeleteDialog>` adds verb/pending-label props so "Remove member" doesn't read as "Delete member". The accept flow creates a new user record from the invitation email, keeping the seam honest for when the real backend ships.

**Tech Stack:** Nuxt 4, Vue 3.4+, Tailwind 4, shadcn-vue. No tests — verification is curl + dev-server log grep + human-level manual click-through of the three flows (invite → revoke, invite → accept, row menu → change role, row menu → remove).

---

## Scope check

Waves 4 (demo fidelity — provisioning state machine, bell popover, persistence) and 5 (cluster resize, user menu trim) are independent subsystems and belong to separate plans. This plan covers only the Members surface.

---

## File structure

**New:**
- `app/components/InviteMemberDialog.vue` — form dialog for creating an invitation (email + role)
- `app/components/ChangeRoleDialog.vue` — form dialog for changing a member's role

**Modified:**
- `app/composables/useInvitations.ts` — add `create`, `revoke`, `accept` + private helpers (token generator, email→displayName, avatar palette)
- `app/composables/useMembers.ts` — add `updateRole`, `remove` with owner-protection
- `app/components/ConfirmDeleteDialog.vue` — add optional `actionVerb` + `pendingLabel` props (default behavior unchanged for all existing call sites)
- `app/pages/orgs/[orgSlug]/members.vue` — wire both dialogs, pending-invitations accept/revoke row actions, members row-action dropdown, remove confirm

**Task order:**
1. Composable extensions first — both dialogs and the page refactor depend on these.
2. `<InviteMemberDialog>` + wire the "Invite member" button.
3. Accept/revoke row actions on the pending-invitations table.
4. Extend `<ConfirmDeleteDialog>`, build `<ChangeRoleDialog>`, replace the `manage` button with a real row-action dropdown.
5. Document the `ConfirmDeleteDialog` extension and the accept-flow user-creation convention in CLAUDE.md.

---

## Verification helper (use after every task)

```bash
BEFORE=$(wc -l < /tmp/nuxt-dev.log)
curl -s -o /dev/null -w "members:   %{http_code}\n" http://localhost:3000/orgs/arinti/members
curl -s -o /dev/null -w "projects:  %{http_code}\n" http://localhost:3000/orgs/arinti/projects
curl -s -o /dev/null -w "project:   %{http_code}\n" http://localhost:3000/orgs/arinti/projects/production
curl -s -o /dev/null -w "cluster:   %{http_code}\n" http://localhost:3000/orgs/arinti/projects/production/clusters/primary
curl -s -o /dev/null -w "settings:  %{http_code}\n" http://localhost:3000/orgs/arinti/settings
sleep 1
tail -n +$((BEFORE+1)) /tmp/nuxt-dev.log | grep -iE "warn|error|fail" | tail -8 || echo "clean"
```

Expected after every task: every route returns `200`, grep outputs `clean`.

For tasks that introduce new UI controls, the implementer should also manually open [http://localhost:3000/orgs/arinti/members](http://localhost:3000/orgs/arinti/members) in a browser and exercise the new flow end-to-end. Report the result in the commit's self-review.

---

## Task 1: Extend `useInvitations` and `useMembers` with mutation methods

**Files:**
- Modify: `app/composables/useInvitations.ts`
- Modify: `app/composables/useMembers.ts`

### Step 1: Rewrite `app/composables/useInvitations.ts`

Replace the entire file with:

```ts
// Pending invitations for an organization. Reads from the mock store; when
// the real API lands this file becomes a `$fetch('/api/v1/orgs/:orgId/invitations')`
// wrapper.
//
// The accept() flow is prototype-specific: it materializes a brand-new mock
// user from the invitation email (displayName derived from the email local
// part) and grants them a membership on the invited org. The real backend
// will instead resolve the token against an already-authenticated session —
// but for a click-through prototype, this is the closest honest simulation of
// "invitee shows up in the Members table".

export type CreateInvitationInput = {
  email: string
  role: Extract<Role, 'admin' | 'member'>
}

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

  const create = async (input: CreateInvitationInput): Promise<Invitation> => {
    await fakeLatency()
    const orgId = unref(orgIdRef)
    if (!orgId) throw new Error('No organization selected')

    const email = input.email.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error('Enter a valid email address')
    }
    const existingUser = db.value.users.find((u) => u.email.toLowerCase() === email)
    if (
      existingUser
      && db.value.memberships.some((m) => m.userId === existingUser.id && m.orgId === orgId)
    ) {
      throw new Error(`${email} is already a member of this organization`)
    }
    if (
      db.value.invitations.some(
        (i) => i.orgId === orgId && i.email.toLowerCase() === email,
      )
    ) {
      throw new Error(`${email} already has a pending invitation`)
    }

    const invitation: Invitation = {
      id: mockId(),
      orgId,
      email,
      role: input.role,
      token: shortToken(),
      createdAt: new Date().toISOString(),
    }
    db.value.invitations.push(invitation)
    return invitation
  }

  const revoke = async (invitationId: string): Promise<void> => {
    await fakeLatency()
    db.value.invitations = db.value.invitations.filter((i) => i.id !== invitationId)
  }

  const accept = async (invitationId: string): Promise<void> => {
    await fakeLatency()
    const inv = db.value.invitations.find((i) => i.id === invitationId)
    if (!inv) throw new Error('Invitation not found')

    let user = db.value.users.find(
      (u) => u.email.toLowerCase() === inv.email.toLowerCase(),
    )
    if (!user) {
      user = {
        id: mockId(),
        email: inv.email,
        displayName: displayNameFromEmail(inv.email),
        avatarColor: pickAvatarColor(db.value.users.length),
      }
      db.value.users.push(user)
    }

    const alreadyMember = db.value.memberships.some(
      (m) => m.userId === user!.id && m.orgId === inv.orgId,
    )
    if (!alreadyMember) {
      db.value.memberships.push({ userId: user.id, orgId: inv.orgId, role: inv.role })
    }
    db.value.invitations = db.value.invitations.filter((i) => i.id !== invitationId)
  }

  return { list, create, revoke, accept }
}

// ---- private helpers ---------------------------------------------------

// Dash-grouped 16-char hex token. Matches the seed invitation format.
function shortToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8))
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 4)}-${hex.slice(4, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}`
}

// "yann.meyer@arinti.ai" → "Yann Meyer". Falls back to the raw email if the
// local part is empty after splitting.
function displayNameFromEmail(email: string): string {
  const local = email.split('@')[0] ?? ''
  const parts = local
    .split(/[.\-_]/)
    .filter(Boolean)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
  return parts.length ? parts.join(' ') : email
}

// Cycle through a stable decorative palette so each accepted invitation gets
// a different-looking avatar.
const AVATAR_PALETTE = ['#A3E635', '#FDE68A', '#BAE6FD', '#FBCFE8', '#C4B5FD', '#FDBA74']
function pickAvatarColor(i: number): string {
  return AVATAR_PALETTE[i % AVATAR_PALETTE.length]!
}
```

### Step 2: Rewrite `app/composables/useMembers.ts`

Replace the entire file with:

```ts
// Members of an organization. Reads from the mock store; when the real API
// lands this file becomes a `$fetch('/api/v1/orgs/:orgId/members')` wrapper.
//
// Owner-protection: the 'owner' role cannot be changed or removed by member
// operations — ownership transfer is a separate, out-of-scope flow. This
// mirrors the real backend's authorization rules.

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

  const updateRole = async (
    userId: string,
    role: Extract<Role, 'admin' | 'member'>,
  ): Promise<Member> => {
    await fakeLatency()
    const orgId = unref(orgIdRef)
    if (!orgId) throw new Error('No organization selected')

    const membership = db.value.memberships.find(
      (m) => m.userId === userId && m.orgId === orgId,
    )
    if (!membership) throw new Error('Member not found')
    if (membership.role === 'owner') {
      throw new Error("The organization owner's role can't be changed")
    }

    membership.role = role
    const user = db.value.users.find((u) => u.id === userId)
    if (!user) throw new Error('User not found')
    return { id: user.id, email: user.email, displayName: user.displayName, role }
  }

  const remove = async (userId: string): Promise<void> => {
    await fakeLatency()
    const orgId = unref(orgIdRef)
    if (!orgId) throw new Error('No organization selected')

    const membership = db.value.memberships.find(
      (m) => m.userId === userId && m.orgId === orgId,
    )
    if (!membership) throw new Error('Member not found')
    if (membership.role === 'owner') {
      throw new Error("The organization owner can't be removed")
    }

    db.value.memberships = db.value.memberships.filter(
      (m) => !(m.userId === userId && m.orgId === orgId),
    )
  }

  return { list, updateRole, remove }
}
```

### Step 3: Render check

Run the verification helper. Expected: every route `200`, grep `clean`. The members page still renders the old `manage` toast button — that's correct; rewiring happens in Tasks 2-4.

### Step 4: Type check

```bash
cd /workspace && npx nuxt typecheck 2>&1 | tail -20 || true
```

Expected: no new type errors introduced by these two files. Pre-existing Volar diagnostics elsewhere in the repo are fine.

### Step 5: Commit

```bash
git add app/composables/useInvitations.ts app/composables/useMembers.ts
git commit -m "$(cat <<'EOF'
Extend useInvitations + useMembers with mutation methods

useInvitations grows create/revoke/accept. create validates email
shape, refuses duplicate pending invites, and refuses inviting an
already-joined user. accept materializes a mock user from the
invitation email so the Members table visibly grows after accept.

useMembers grows updateRole/remove with owner-protection: the
'owner' role is refused for both operations. Ownership transfer
is out of scope for Wave 3.

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
EOF
)"
```

---

## Task 2: Build `<InviteMemberDialog>` and wire the "Invite member" button

**Files:**
- Create: `app/components/InviteMemberDialog.vue`
- Modify: `app/pages/orgs/[orgSlug]/members.vue`

### Step 1: Create `app/components/InviteMemberDialog.vue`

```vue
<script setup lang="ts">
import { UserPlus, Loader2 } from 'lucide-vue-next'
import { toast } from 'vue-sonner'

const open = defineModel<boolean>('open', { required: true })
const props = defineProps<{ orgId: string }>()

const { create } = useInvitations(computed(() => props.orgId))

const email = ref('')
const role = ref<'admin' | 'member'>('member')
const pending = ref(false)
const error = ref<string | null>(null)

const ROLE_CHOICES: Array<{ value: 'admin' | 'member'; label: string; description: string }> = [
  { value: 'member', label: 'Member', description: 'Read and write access.' },
  { value: 'admin', label: 'Admin', description: 'Manage members and settings.' },
]

function reset() {
  email.value = ''
  role.value = 'member'
  error.value = null
  pending.value = false
}

watch(open, (v) => { if (!v) reset() })

async function submit() {
  error.value = null
  if (!email.value.trim()) { error.value = 'Email is required'; return }
  pending.value = true
  try {
    const inv = await create({ email: email.value, role: role.value })
    toast.success('Invitation created', {
      description: `Share token ${inv.token} with ${inv.email}`,
    })
    open.value = false
  }
  catch (err: any) {
    error.value = err?.message ?? 'Something went wrong'
  }
  finally {
    pending.value = false
  }
}
</script>

<template>
  <UiDialog v-model:open="open">
    <UiDialogContent class="sm:max-w-[480px]">
      <CreateDialogHeader
        :icon="UserPlus"
        title="Invite member"
        description="Issues a token the invitee can redeem to join this organization."
      />

      <form class="space-y-4" @submit.prevent="submit">
        <div class="space-y-1.5">
          <UiLabel for="invite-email">Email</UiLabel>
          <UiInput
            id="invite-email"
            v-model="email"
            type="email"
            placeholder="teammate@company.com"
            autocomplete="off"
            autofocus
          />
        </div>

        <div class="space-y-1.5">
          <UiLabel>Role</UiLabel>
          <div class="grid grid-cols-2 gap-1.5">
            <button
              v-for="r in ROLE_CHOICES"
              :key="r.value"
              type="button"
              :class="[
                'flex flex-col items-start rounded-md border px-3 py-2 text-left text-xs transition-colors',
                role === r.value
                  ? 'border-primary/50 bg-primary/10 text-primary'
                  : 'border-border bg-card/40 text-muted-foreground hover:bg-card',
              ]"
              @click="role = r.value"
            >
              <span class="font-mono text-sm font-semibold">{{ r.label }}</span>
              <span class="mt-0.5 font-mono text-[0.65rem] leading-tight">{{ r.description }}</span>
            </button>
          </div>
        </div>

        <p v-if="error" class="font-mono text-xs text-destructive">{{ error }}</p>

        <UiDialogFooter class="mt-2">
          <UiDialogClose as-child>
            <UiButton type="button" variant="ghost" :disabled="pending">Cancel</UiButton>
          </UiDialogClose>
          <UiButton type="submit" :disabled="pending || !email">
            <Loader2 v-if="pending" class="size-3.5 animate-spin" />
            {{ pending ? 'Inviting…' : 'Send invitation' }}
          </UiButton>
        </UiDialogFooter>
      </form>
    </UiDialogContent>
  </UiDialog>
</template>
```

Notes:
- Follows the exact layout of `CreateOrgDialog.vue` (imports, `defineModel`, local refs, `reset()`, `watch(open)`, `submit()` try/catch). Segmented-button role picker matches the idiom from `CreateClusterDialog.vue`'s PG-version / instances pickers.
- `useInvitations(computed(() => props.orgId))` gives the composable the current orgId so `create()` can close over it.
- Toast shows the token inline because the prototype has no email delivery. The user can then manually paste the token into the pending-invitations row and revoke/accept.

### Step 2: Modify `app/pages/orgs/[orgSlug]/members.vue` — open dialog instead of toast

Find the top of `<script setup>`:

```vue
<script setup lang="ts">
import { UserPlus, Mail, Copy, Check } from 'lucide-vue-next'
import { toast } from 'vue-sonner'
```

Remove the `toast` import — after this task the page no longer calls `toast()` directly for the invite flow (the dialog emits its own success toast). Keep it for now because the `manage` stub button still uses it; it will be removed entirely in Task 4.

Find the `invite` function:

```ts
function invite() {
  toast('Invitations are mocked', {
    description: 'In the real app this would issue a token and email it to the invitee.',
  })
}
```

Replace with:

```ts
const inviteOpen = ref(false)
function invite() {
  inviteOpen.value = true
}
```

At the bottom of the `<template>` (just before `</div>` that closes the page's outer `<div v-if="org" class="relative">`), add:

```vue
    <InviteMemberDialog
      v-if="org"
      v-model:open="inviteOpen"
      :org-id="org.id"
    />
```

(Note: the existing page already guards its entire template with `v-if="org"` at the top, so `org` is non-null inside that block. The extra `v-if="org"` on the dialog is belt-and-suspenders — `org.id` would otherwise throw if Vue tried to render the dialog before the guard resolved.)

### Step 3: Render check + manual flow

1. Run the verification helper. Expected: all routes `200`, log `clean`.
2. Open [http://localhost:3000/orgs/arinti/members](http://localhost:3000/orgs/arinti/members) in a browser.
3. Click "Invite member". Dialog opens.
4. Leave email empty, click Send — see "Email is required" error.
5. Type `not-an-email`, click Send — see "Enter a valid email address".
6. Type `sofie.klok@arinti.ai` (already a member), click Send — see "is already a member of this organization".
7. Type `yann.meyer@arinti.ai` (already has a pending invite per the seed), click Send — see "already has a pending invitation".
8. Type `new.person@arinti.ai`, pick `admin`, click Send — toast shows a token, dialog closes, new row appears in the pending-invitations table.

Report the manual-flow results in the commit's self-review.

### Step 4: Commit

```bash
git add app/components/InviteMemberDialog.vue \
        app/pages/orgs/\[orgSlug\]/members.vue
git commit -m "$(cat <<'EOF'
Wire "Invite member" button to a real invitation dialog

Previously the button toasted "Invitations are mocked". Now it opens
an InviteMemberDialog that validates email shape, refuses duplicates
and already-joined members, and pushes a new row into the pending-
invitations table on success. The issued token is surfaced in the
success toast so a demo user can revoke or accept it from the table.

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
EOF
)"
```

---

## Task 3: Accept + revoke row actions on the pending-invitations table

**Files:**
- Modify: `app/pages/orgs/[orgSlug]/members.vue`

### Step 1: Add accept/revoke wiring to the page script

In `<script setup>`, after the existing `const { list: invitations } = useInvitations(...)` line, destructure the new methods from the same hook call:

Find:

```ts
const { list: invitations } = useInvitations(computed(() => org.value?.id))
```

Replace with:

```ts
const { list: invitations, accept: acceptInvitation, revoke: revokeInvitation } = useInvitations(computed(() => org.value?.id))
```

Then, after the existing `copyToken` function, add:

```ts
async function acceptInvite(id: string) {
  try {
    await acceptInvitation(id)
    toast.success('Invitation accepted')
  }
  catch (err: any) {
    toast.error('Could not accept invitation', { description: err?.message })
  }
}

async function revokeInvite(id: string, email: string) {
  try {
    await revokeInvitation(id)
    toast.success('Invitation revoked', { description: `${email} can no longer join with that token` })
  }
  catch (err: any) {
    toast.error('Could not revoke invitation', { description: err?.message })
  }
}
```

### Step 2: Add accept/revoke buttons to the pending-invitations table

Find the pending-invitations row (last `<td>` in the `<tr v-for="inv in invitations">`):

```vue
                <td class="px-4 py-3">
                  <Hint
                    :label="copiedToken.copied.value ? 'Copied' : 'Copy invitation token'"
                    :open="copiedToken.copied.value || undefined"
                  >
                    <button
                      class="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-2 py-1 font-mono text-[0.7rem] transition-colors hover:border-primary/50 hover:text-foreground"
                      :class="copiedToken.copied.value ? 'text-primary' : 'text-muted-foreground'"
                      @click="copyToken(inv.token)"
                    >
                      <Check v-if="copiedToken.copied.value" class="size-3" />
                      <Copy v-else class="size-3" />
                      {{ inv.token }}
                    </button>
                  </Hint>
                </td>
```

Replace with a wider cell that holds the token copy button plus two new action buttons (Accept, Revoke):

```vue
                <td class="px-4 py-3">
                  <div class="flex flex-wrap items-center justify-end gap-2">
                    <Hint
                      :label="copiedToken.copied.value ? 'Copied' : 'Copy invitation token'"
                      :open="copiedToken.copied.value || undefined"
                    >
                      <button
                        class="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-2 py-1 font-mono text-[0.7rem] transition-colors hover:border-primary/50 hover:text-foreground"
                        :class="copiedToken.copied.value ? 'text-primary' : 'text-muted-foreground'"
                        @click="copyToken(inv.token)"
                      >
                        <Check v-if="copiedToken.copied.value" class="size-3" />
                        <Copy v-else class="size-3" />
                        {{ inv.token }}
                      </button>
                    </Hint>
                    <UiButton size="sm" variant="outline" @click="acceptInvite(inv.id)">
                      <Check class="size-3" />
                      Accept
                    </UiButton>
                    <UiButton size="sm" variant="ghost" class="text-destructive hover:bg-destructive/10 hover:text-destructive" @click="revokeInvite(inv.id, inv.email)">
                      <X class="size-3" />
                      Revoke
                    </UiButton>
                  </div>
                </td>
```

### Step 3: Import the `X` icon

In `<script setup>` at the top, find:

```ts
import { UserPlus, Mail, Copy, Check } from 'lucide-vue-next'
```

Replace with:

```ts
import { UserPlus, Mail, Copy, Check, X } from 'lucide-vue-next'
```

### Step 4: Prototype honesty note — the Accept button

The "Accept" button short-circuits the real invitation flow (no separate invitee session, no token-paste page) because the prototype has no authentication concept. Accepting materializes a brand-new mock user keyed on the invitation's email, adds their membership, and removes the invitation. The user appears in the members table immediately. Surface this in a `<p>` below the pending-invitations header so demo viewers aren't confused.

Find the pending-invitations header:

```vue
      <div v-if="invitations.length">
        <h3 class="text-sm font-semibold text-foreground">Pending invitations</h3>
        <p class="mt-1 text-xs text-muted-foreground">
          Copy the invitation token and share it with the invitee to accept.
        </p>
```

Replace with:

```vue
      <div v-if="invitations.length">
        <h3 class="text-sm font-semibold text-foreground">Pending invitations</h3>
        <p class="mt-1 text-xs text-muted-foreground">
          Copy the token to share with the invitee, or Accept to simulate them joining (adds a new mock user to the Members table).
        </p>
```

### Step 5: Render check + manual flow

1. Run the verification helper. All `200`, log `clean`.
2. Open [members page](http://localhost:3000/orgs/arinti/members).
3. The seed ships with one pending invitation for `yann.meyer@arinti.ai`.
4. Click **Accept** on that row. Toast: "Invitation accepted". Row disappears from pending. A new row for "Yann Meyer" with role `member` appears in the main Members table.
5. Click **Invite member**, create a new invitation for `temp@test.dev` with role `member`. Toast surfaces the token. Row appears in pending.
6. Click **Revoke** on that new row. Toast: "Invitation revoked". Row disappears.

Report the end-to-end result in the commit's self-review.

### Step 6: Commit

```bash
git add app/pages/orgs/\[orgSlug\]/members.vue
git commit -m "$(cat <<'EOF'
Wire accept + revoke on the pending-invitations table

Accept materializes a new mock user from the invitation email and
grants them membership — the invitee immediately shows up in the
Members table, so the invite→accept flow has a visible payoff in
the prototype. Revoke removes the invitation row. Help text
acknowledges Accept is a simulation shortcut.

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
EOF
)"
```

---

## Task 4: Members row-action dropdown — change role + remove

**Files:**
- Modify: `app/components/ConfirmDeleteDialog.vue` — add optional `actionVerb` and `pendingLabel` props (defaults preserve every existing call site verbatim)
- Create: `app/components/ChangeRoleDialog.vue`
- Modify: `app/pages/orgs/[orgSlug]/members.vue`

### Step 1: Extend `ConfirmDeleteDialog.vue` with verb/pending props

Find the props block:

```ts
const props = defineProps<{
  title: string
  description?: string
  confirmationText: string
  onConfirm: () => Promise<void> | void
  /** What noun to show next to the type-to-confirm input. */
  resourceLabel?: string
}>()
```

Replace with:

```ts
const props = withDefaults(defineProps<{
  title: string
  description?: string
  confirmationText: string
  onConfirm: () => Promise<void> | void
  /** What noun to show next to the verb on the confirm button. */
  resourceLabel?: string
  /** Verb for the confirm button. Defaults to 'Delete' for resource deletions. */
  actionVerb?: string
  /** Gerund shown while the action is pending. Defaults to 'Deleting…'. */
  pendingLabel?: string
}>(), {
  actionVerb: 'Delete',
  pendingLabel: 'Deleting…',
})
```

Find the confirm button at the bottom of the template:

```vue
        <UiButton
          type="button"
          variant="destructive"
          :disabled="!canDelete"
          @click="confirm"
        >
          <Loader2 v-if="pending" class="size-3.5 animate-spin" />
          {{ pending ? 'Deleting…' : `Delete ${resourceLabel ?? ''}`.trim() }}
        </UiButton>
```

Replace with:

```vue
        <UiButton
          type="button"
          variant="destructive"
          :disabled="!canDelete"
          @click="confirm"
        >
          <Loader2 v-if="pending" class="size-3.5 animate-spin" />
          {{ pending ? pendingLabel : `${actionVerb} ${resourceLabel ?? ''}`.trim() }}
        </UiButton>
```

All existing call sites (`SettingsCard` danger zones → delete-org / delete-project / delete-cluster) omit the new props, so they keep their current "Delete X" / "Deleting…" behavior unchanged.

### Step 2: Create `app/components/ChangeRoleDialog.vue`

```vue
<script setup lang="ts">
import { ShieldCheck, Loader2 } from 'lucide-vue-next'
import { toast } from 'vue-sonner'

const open = defineModel<boolean>('open', { required: true })
const props = defineProps<{
  orgId: string
  member: Member
}>()

const { updateRole } = useMembers(computed(() => props.orgId))

const role = ref<'admin' | 'member'>('member')
const pending = ref(false)
const error = ref<string | null>(null)

const ROLE_CHOICES: Array<{ value: 'admin' | 'member'; label: string; description: string }> = [
  { value: 'member', label: 'Member', description: 'Read and write access.' },
  { value: 'admin', label: 'Admin', description: 'Manage members and settings.' },
]

// Re-seed the role picker from the member's current role every time the dialog
// opens, so reopening on a different row doesn't show the previous row's state.
watch(open, (v) => {
  if (v) {
    role.value = props.member.role === 'admin' ? 'admin' : 'member'
    error.value = null
  }
})

const canSubmit = computed(() => role.value !== props.member.role && !pending.value)

async function submit() {
  if (!canSubmit.value) return
  error.value = null
  pending.value = true
  try {
    await updateRole(props.member.id, role.value)
    toast.success('Role updated', {
      description: `${props.member.displayName} is now ${role.value}`,
    })
    open.value = false
  }
  catch (err: any) {
    error.value = err?.message ?? 'Something went wrong'
  }
  finally {
    pending.value = false
  }
}
</script>

<template>
  <UiDialog v-model:open="open">
    <UiDialogContent class="sm:max-w-[480px]">
      <CreateDialogHeader :icon="ShieldCheck" title="Change role">
        <template #description>
          Change the role for <span class="font-mono text-foreground">{{ member.displayName }}</span>.
        </template>
      </CreateDialogHeader>

      <form class="space-y-4" @submit.prevent="submit">
        <div class="space-y-1.5">
          <UiLabel>Role</UiLabel>
          <div class="grid grid-cols-2 gap-1.5">
            <button
              v-for="r in ROLE_CHOICES"
              :key="r.value"
              type="button"
              :class="[
                'flex flex-col items-start rounded-md border px-3 py-2 text-left text-xs transition-colors',
                role === r.value
                  ? 'border-primary/50 bg-primary/10 text-primary'
                  : 'border-border bg-card/40 text-muted-foreground hover:bg-card',
              ]"
              @click="role = r.value"
            >
              <span class="font-mono text-sm font-semibold">{{ r.label }}</span>
              <span class="mt-0.5 font-mono text-[0.65rem] leading-tight">{{ r.description }}</span>
            </button>
          </div>
        </div>

        <p v-if="error" class="font-mono text-xs text-destructive">{{ error }}</p>

        <UiDialogFooter class="mt-2">
          <UiDialogClose as-child>
            <UiButton type="button" variant="ghost" :disabled="pending">Cancel</UiButton>
          </UiDialogClose>
          <UiButton type="submit" :disabled="!canSubmit">
            <Loader2 v-if="pending" class="size-3.5 animate-spin" />
            {{ pending ? 'Updating…' : 'Update role' }}
          </UiButton>
        </UiDialogFooter>
      </form>
    </UiDialogContent>
  </UiDialog>
</template>
```

### Step 3: Rewire the Members table row actions in `members.vue`

Update `<script setup>` imports — add the dropdown icons and destructure the new member methods:

Find:

```ts
import { UserPlus, Mail, Copy, Check, X } from 'lucide-vue-next'
```

Replace with:

```ts
import { UserPlus, Mail, Copy, Check, X, MoreHorizontal, ShieldCheck, UserMinus } from 'lucide-vue-next'
```

Below the existing composable destructuring, find:

```ts
const { list: members } = useMembers(computed(() => org.value?.id))
```

Replace with:

```ts
const { list: members, remove: removeMember } = useMembers(computed(() => org.value?.id))
```

Add row-action state after the other refs:

```ts
const changeRoleOpen = ref(false)
const changeRoleTarget = ref<Member | null>(null)

function openChangeRole(member: Member) {
  changeRoleTarget.value = member
  changeRoleOpen.value = true
}

const removeMemberOpen = ref(false)
const removeMemberTarget = ref<Member | null>(null)

function openRemove(member: Member) {
  removeMemberTarget.value = member
  removeMemberOpen.value = true
}

async function confirmRemove() {
  const member = removeMemberTarget.value
  if (!member) throw new Error('No member selected')
  await removeMember(member.id)
  toast.success('Member removed', { description: `${member.displayName} no longer has access.` })
}
// If removeMember rejects (e.g. owner guard), the exception propagates up to
// ConfirmDeleteDialog, which surfaces it inline and keeps the dialog open. No
// parallel toast — CLAUDE.md forbids double-notifying on errors.
```

Find the `manage` row-action button:

```vue
                <td class="px-4 py-2.5 text-right">
                  <button
                    v-if="m.id !== me.id"
                    class="rounded-md px-2 py-1 font-mono text-[0.7rem] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                    @click="toast('Actions not wired in prototype')"
                  >
                    manage
                  </button>
                </td>
```

Replace with a dropdown menu (owner rows still suppress the menu):

```vue
                <td class="px-4 py-2.5 text-right">
                  <UiDropdownMenu v-if="m.id !== me.id && m.role !== 'owner'">
                    <UiDropdownMenuTrigger as-child>
                      <button
                        type="button"
                        class="inline-grid size-7 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        :aria-label="`Actions for ${m.displayName}`"
                      >
                        <MoreHorizontal class="size-3.5" />
                      </button>
                    </UiDropdownMenuTrigger>
                    <UiDropdownMenuContent align="end" class="w-[200px]">
                      <UiDropdownMenuItem @select="openChangeRole(m)">
                        <ShieldCheck class="size-3.5" /> Change role…
                      </UiDropdownMenuItem>
                      <UiDropdownMenuSeparator />
                      <UiDropdownMenuItem
                        class="text-destructive focus:text-destructive"
                        @select="openRemove(m)"
                      >
                        <UserMinus class="size-3.5" /> Remove from org…
                      </UiDropdownMenuItem>
                    </UiDropdownMenuContent>
                  </UiDropdownMenu>
                </td>
```

Rationale for `m.role !== 'owner'`: the owner-protection guard in `useMembers` refuses role changes and removes for owners. Suppressing the dropdown entirely on owner rows means the UI and the composable agree — the action isn't offered in the first place, rather than offered and then rejected by toast.

### Step 4: Mount the two new dialogs at the bottom of `<template>`

Find the existing `InviteMemberDialog` mount at the bottom:

```vue
    <InviteMemberDialog
      v-if="org"
      v-model:open="inviteOpen"
      :org-id="org.id"
    />
```

Immediately after it, add:

```vue
    <ChangeRoleDialog
      v-if="org && changeRoleTarget"
      v-model:open="changeRoleOpen"
      :org-id="org.id"
      :member="changeRoleTarget"
    />

    <ConfirmDeleteDialog
      v-if="org && removeMemberTarget"
      v-model:open="removeMemberOpen"
      :title="`Remove ${removeMemberTarget.displayName}?`"
      :description="`They'll lose access to ${org.name} immediately. Their databases and clusters stay untouched.`"
      :confirmation-text="removeMemberTarget.displayName"
      resource-label="member"
      action-verb="Remove"
      pending-label="Removing…"
      :on-confirm="confirmRemove"
    />
```

### Step 5: Render check + manual flow

1. Verification helper → all `200`, log `clean`.
2. Open [members page](http://localhost:3000/orgs/arinti/members).
3. The signed-in user (Jens, owner) should NOT see a row-action trigger on their own row. Confirm.
4. The other owner? There is none — only the signed-in user is owner. Sofie (admin), Pieter (member), Amelia (member) should each show a `⋯` trigger.
5. Click `⋯` on Sofie's row → dropdown opens with "Change role…" + "Remove from org…".
6. Click "Change role…" → dialog shows Sofie's current role (admin) selected. Pick "Member", click Update. Toast. Dialog closes. Sofie's role cell shows `member`.
7. Click `⋯` on Sofie's row again → "Change role…" → dialog shows member selected now (reseeded correctly from the new current role). Pick Admin, update.
8. Click `⋯` → "Remove from org…" → ConfirmDeleteDialog opens. Button reads "Remove member". Type "Sofie Klok" → button enables. Click → toast "Member removed". Sofie's row disappears.
9. (Owner guard check) Temporarily inspect `useMembers.remove` by attempting programmatically — skip if awkward. The page-level UI already hides the trigger on owner rows, and the composable throws on owner targeting. Good enough.

Report all observations in the commit's self-review.

### Step 6: Commit

```bash
git add app/components/ConfirmDeleteDialog.vue \
        app/components/ChangeRoleDialog.vue \
        app/pages/orgs/\[orgSlug\]/members.vue
git commit -m "$(cat <<'EOF'
Members row actions: change role + remove

The manage stub button becomes a real dropdown with "Change role…"
(ChangeRoleDialog, segmented admin/member picker) and "Remove from
org…" (reuses ConfirmDeleteDialog with new actionVerb/pendingLabel
props so the button reads "Remove member" instead of "Delete member").
Owner rows suppress the dropdown entirely, matching the owner-
protection guard in useMembers.

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
EOF
)"
```

---

## Task 5: Document the new primitives and invite-flow convention in CLAUDE.md

**Files:**
- Modify: `CLAUDE.md`

### Step 1: Extend the primitives paragraph

The file currently documents `<SettingsCard>`, `<ListHeader>`, `<CreateDialogHeader>`, etc. `ConfirmDeleteDialog` isn't in the primitives list (it's a composition, not a primitive) — no edit there.

Instead, extend the **Product conventions** section with one line about invitations, and extend the **Stack gotchas** section with one line about the `ConfirmDeleteDialog` verb props (so future contributors don't try to build a parallel "ConfirmRemoveDialog").

Find in `CLAUDE.md` under the Product conventions list:

```md
- **Hero answers "what is this?", Settings answers "tell me more".** Identity (name, tags, resource ID) lives in the hero; lifecycle/reference metadata (created timestamp, region, immutable config) and editable settings live in the Settings tab. Computed counts that already appear elsewhere (tab badges, visible tables) don't belong in the hero either.
```

Add after it:

```md
- **Owner role is untouchable.** `useMembers.updateRole` and `useMembers.remove` refuse the `owner` role; the Members dropdown suppresses the action trigger entirely on owner rows. Ownership transfer is a separate out-of-scope flow. Keep this guard paired — UI suppression + composable refusal — so users never see an option the backend would reject.
- **Invite "Accept" is a prototype simulation.** `useInvitations.accept` materializes a brand-new mock user from the invitation's email so the invitee visibly joins the Members table. The real backend will resolve tokens against a separately-authenticated session; new flows that depend on "invitee identity" should not rely on this shortcut.
```

Find under the Stack gotchas list:

```md
- Radix/reka-ui controlled props (`open`, `value`, etc.) release to their default behavior only when passed `undefined`. For *sometimes-controlled* usage (e.g. force a tooltip open briefly), bind `flag || undefined` — a literal `false` locks the component in controlled-closed mode.
```

Add after it:

```md
- `ConfirmDeleteDialog` supports non-delete verbs via `action-verb` + `pending-label` props (both default to `Delete` / `Deleting…`). For revoke / remove / discard flows, pass the right verb rather than forking a parallel "ConfirmActionDialog" — the type-to-confirm semantics are identical, only the button copy changes.
```

### Step 2: Commit

```bash
git add CLAUDE.md
git commit -m "$(cat <<'EOF'
Document Wave 3 conventions: owner-protection, invite simulation, verb props

Owner-protection is enforced both by useMembers and by the Members
dropdown suppressing the trigger on owner rows — CLAUDE.md records
the paired pattern so future row actions don't drift. The invite-
accept shortcut is flagged as a prototype-only simulation so later
code doesn't assume real invitee sessions. ConfirmDeleteDialog's
verb props are noted so the next remove/revoke flow reuses them
rather than forking a parallel component.

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
EOF
)"
```

---

## Final verification

After all five tasks commit cleanly:

```bash
git log --oneline -6
BEFORE=$(wc -l < /tmp/nuxt-dev.log)
curl -s -o /dev/null -w "members:   %{http_code}\n" http://localhost:3000/orgs/arinti/members
curl -s -o /dev/null -w "projects:  %{http_code}\n" http://localhost:3000/orgs/arinti/projects
curl -s -o /dev/null -w "project:   %{http_code}\n" http://localhost:3000/orgs/arinti/projects/production
curl -s -o /dev/null -w "cluster:   %{http_code}\n" http://localhost:3000/orgs/arinti/projects/production/clusters/primary
curl -s -o /dev/null -w "settings:  %{http_code}\n" http://localhost:3000/orgs/arinti/settings
sleep 1
tail -n +$((BEFORE+1)) /tmp/nuxt-dev.log | grep -iE "warn|error|fail" | tail -10 || echo "clean"
```

Expected: 5 new commits above the Wave 2 plan commit, every route `200`, log `clean`.

Final manual smoke test on `http://localhost:3000/orgs/arinti/members`:
1. **Invite → revoke:** new invitation for `someone@test.dev` (member) → appears pending → Revoke → gone.
2. **Invite → accept:** new invitation for `accept.me@test.dev` (admin) → Accept → disappears from pending, "Accept Me" admin row appears in main members table.
3. **Change role:** `⋯` on Pieter (member) → Change role → Admin → role cell flips.
4. **Remove:** `⋯` on Amelia → Remove from org → type "Amelia Rossi" → Remove member → row disappears.
5. **Owner lock:** Jens's own row and any other `owner`-role row show no `⋯` trigger.

If every smoke-test step passes, Wave 3 is done and the Members page has closed both analysis gaps.
