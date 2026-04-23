<script setup lang="ts">
import { UserPlus, Mail, Copy, Check, Search } from 'lucide-vue-next'
import { toast } from 'vue-sonner'

const route = useRoute()
const orgSlug = computed(() => route.params.orgSlug as string)

const { findBySlug } = useOrgs()
const org = computed(() => findBySlug(orgSlug.value))

const { me } = useMe()

const { list: members } = useMembers(computed(() => org.value?.id))
const { list: invitations } = useInvitations(computed(() => org.value?.id))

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

<template>
  <div v-if="org" class="relative">
    <section class="relative border-b border-border/80 bg-grid-fade">
      <div class="mx-auto flex max-w-[1280px] flex-col gap-4 px-4 sm:px-6 lg:px-8 pb-8 pt-10">
        <div>
          <PageBreadcrumb :segments="[org.slug, 'Members']" />
          <h1 class="mt-1 text-3xl font-semibold tracking-tight text-foreground">Members</h1>
          <p class="mt-2 text-sm text-muted-foreground">
            People who can access this organization. Roles control what each member can do.
          </p>
        </div>
      </div>
    </section>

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
                      {{ m.displayName.split(' ').map((p) => p[0]).slice(0, 2).join('') }}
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
                  <button
                    v-if="m.id !== me.id"
                    class="rounded-md px-2 py-1 font-mono text-[0.7rem] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                    @click="toast('Actions not wired in prototype')"
                  >
                    manage
                  </button>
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
          Copy the invitation token and share it with the invitee to accept.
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
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>
  </div>
</template>
