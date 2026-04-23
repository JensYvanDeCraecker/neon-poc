<script setup lang="ts">
import { UserPlus, Mail, Copy, Check, X, MoreHorizontal, ShieldCheck, UserMinus } from 'lucide-vue-next'
import { toast } from 'vue-sonner'

const route = useRoute()
const orgSlug = computed(() => route.params.orgSlug as string)

const { findBySlug } = useOrgs()
const org = computed(() => findBySlug(orgSlug.value))

const { me } = useMe()

const { list: members, remove: removeMember } = useMembers(computed(() => org.value?.id))
const { list: invitations, accept: acceptInvitation, revoke: revokeInvitation } = useInvitations(computed(() => org.value?.id))

const memberQuery = ref('')
const filteredMembers = computed(() => {
  const q = memberQuery.value.trim().toLowerCase()
  if (!q) return members.value
  return members.value.filter((m: Member) =>
    m.displayName.toLowerCase().includes(q) ||
    m.email.toLowerCase().includes(q) ||
    m.role.toLowerCase().includes(q),
  )
})

const inviteOpen = ref(false)
function invite() {
  inviteOpen.value = true
}

// Track copy-feedback per-row so clicking "copy" on one invitation doesn't
// light up the Check icon on every row.
const recentlyCopiedToken = ref<string | null>(null)
let copyResetTimer: ReturnType<typeof setTimeout> | undefined
function copyToken(tok: string) {
  navigator.clipboard.writeText(tok).catch(() => {})
  recentlyCopiedToken.value = tok
  if (copyResetTimer) clearTimeout(copyResetTimer)
  copyResetTimer = setTimeout(() => { recentlyCopiedToken.value = null }, 1500)
}

async function acceptInvite(id: string, email: string) {
  try {
    await acceptInvitation(id)
    toast.success('Invitation accepted', { description: `${email} is now a member.` })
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
</script>

<template>
  <div v-if="org" class="relative">
    <PageHero
      :segments="[org.slug, 'Members']"
      title="Members"
      description="People who can access this organization. Roles control what each member can do."
    />

    <section class="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <div>
        <ListHeader v-model="memberQuery" placeholder="Find a member by name, email, role…">
          <UiButton @click="invite">
            <UserPlus class="size-3.5" />
            Invite member
          </UiButton>
        </ListHeader>

        <div v-if="filteredMembers.length" class="mt-4 overflow-x-auto rounded-xl border border-border bg-card/30">
          <table class="w-full min-w-[640px] text-sm">
            <thead>
              <tr class="border-b border-border text-left">
                <th class="px-4 py-2.5 font-mono text-[0.65rem] uppercase tracking-wider text-muted-foreground">Member</th>
                <th class="px-4 py-2.5 font-mono text-[0.65rem] uppercase tracking-wider text-muted-foreground">Role</th>
                <th class="px-4 py-2.5"></th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="m in filteredMembers"
                :key="m.id"
                class="border-b border-border/60 last:border-b-0 transition-colors hover:bg-card/60"
              >
                <td class="px-4 py-2.5">
                  <div class="flex items-center gap-3">
                    <span
                      class="grid size-8 place-items-center rounded-full bg-primary/15 font-mono text-xs font-semibold uppercase text-primary"
                    >
                      {{ m.displayName.split(' ').map((p: string) => p[0]).slice(0, 2).join('') }}
                    </span>
                    <div>
                      <div class="flex items-center gap-2">
                        <span class="text-sm text-foreground">{{ m.displayName }}</span>
                        <span
                          v-if="m.id === me.id"
                          class="rounded-sm border border-border bg-muted/50 px-1 font-mono text-[0.6rem] uppercase tracking-wider text-muted-foreground"
                        >
                          you
                        </span>
                      </div>
                      <p class="font-mono text-xs text-muted-foreground">{{ m.email }}</p>
                    </div>
                  </div>
                </td>
                <td class="px-4 py-2.5">
                  <span class="font-mono text-[0.7rem] uppercase tracking-wider text-muted-foreground">{{ m.role }}</span>
                </td>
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
              </tr>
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

      <div v-if="invitations.length">
        <h3 class="text-sm font-semibold text-foreground">Pending invitations</h3>
        <p class="mt-1 text-xs text-muted-foreground">
          Copy the token to share with the invitee, or Accept to simulate them joining (adds a new mock user to the Members table).
        </p>
        <div class="mt-3 overflow-x-auto rounded-xl border border-border bg-card/30">
          <table class="w-full min-w-[640px] text-sm">
            <tbody>
              <tr v-for="inv in invitations" :key="inv.token" class="border-b border-border/60 last:border-b-0">
                <td class="px-4 py-3">
                  <div class="flex items-center gap-2">
                    <span class="grid size-7 place-items-center rounded-md bg-muted text-muted-foreground">
                      <Mail class="size-3.5" />
                    </span>
                    <span class="font-mono text-sm text-foreground">{{ inv.email }}</span>
                  </div>
                </td>
                <td class="px-4 py-3">
                  <span class="font-mono text-[0.7rem] uppercase tracking-wider text-muted-foreground">{{ inv.role }}</span>
                </td>
                <td class="px-4 py-3">
                  <div class="flex flex-wrap items-center justify-end gap-2">
                    <Hint
                      :label="recentlyCopiedToken === inv.token ? 'Copied' : 'Copy invitation token'"
                      :open="recentlyCopiedToken === inv.token || undefined"
                    >
                      <button
                        class="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-2 py-1 font-mono text-[0.7rem] transition-colors hover:border-primary/50 hover:text-foreground"
                        :class="recentlyCopiedToken === inv.token ? 'text-primary' : 'text-muted-foreground'"
                        @click="copyToken(inv.token)"
                      >
                        <Check v-if="recentlyCopiedToken === inv.token" class="size-3" />
                        <Copy v-else class="size-3" />
                        {{ inv.token }}
                      </button>
                    </Hint>
                    <UiButton size="sm" variant="outline" @click="acceptInvite(inv.id, inv.email)">
                      <Check class="size-3.5" />
                      Accept
                    </UiButton>
                    <UiButton size="sm" variant="ghost" class="text-destructive hover:bg-destructive/10 hover:text-destructive" @click="revokeInvite(inv.id, inv.email)">
                      <X class="size-3.5" />
                      Revoke
                    </UiButton>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <InviteMemberDialog
      v-if="org"
      v-model:open="inviteOpen"
      :org-id="org.id"
    />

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
  </div>
</template>
