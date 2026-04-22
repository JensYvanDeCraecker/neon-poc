<script setup lang="ts">
import { UserPlus, Mail, Copy, Check } from 'lucide-vue-next'
import { toast } from 'vue-sonner'

const route = useRoute()
const orgSlug = computed(() => route.params.orgSlug as string)

const { findBySlug, roleFor } = useOrgs()
const org = computed(() => findBySlug(orgSlug.value))

const { me } = useMe()

// Static mock members for visual variety.
const mockMembers = computed(() =>
  org.value
    ? [
        {
          id: me.value.id,
          email: me.value.email,
          displayName: me.value.displayName,
          role: roleFor(org.value.id) ?? 'member',
          self: true,
        },
        { id: 'm2', email: 'sofie.klok@arinti.ai', displayName: 'Sofie Klok', role: 'admin', self: false },
        { id: 'm3', email: 'pieter.vandamme@arinti.ai', displayName: 'Pieter Vandamme', role: 'member', self: false },
        { id: 'm4', email: 'amelia.rossi@arinti.ai', displayName: 'Amelia Rossi', role: 'member', self: false },
      ]
    : [],
)

const mockInvitations = computed(() => org.value
  ? [
      { email: 'yann.meyer@arinti.ai', role: 'member', token: '9f2a-c4b1-77e8-0a31' },
    ]
  : [])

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
        <div class="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span class="font-mono text-[0.7rem] uppercase tracking-[0.2em] text-primary">{{ org.name }} · Members</span>
            <h1 class="mt-1 text-3xl font-semibold tracking-tight text-foreground">Members</h1>
            <p class="mt-2 text-sm text-muted-foreground">
              People who can access this organization. Roles control what each member can do.
            </p>
          </div>
          <UiButton @click="invite">
            <UserPlus class="size-3.5" />
            Invite member
          </UiButton>
        </div>
      </div>
    </section>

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
          <tbody>
            <tr
              v-for="m in mockMembers"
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
                        v-if="m.self"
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
                  v-if="!m.self"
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

      <div v-if="mockInvitations.length">
        <h3 class="text-sm font-semibold text-foreground">Pending invitations</h3>
        <p class="mt-1 text-xs text-muted-foreground">
          Copy the invitation token and share it with the invitee to accept.
        </p>
        <div class="mt-3 overflow-x-auto rounded-xl border border-border bg-card/30">
          <table class="w-full min-w-[640px] text-sm">
            <tbody>
              <tr v-for="inv in mockInvitations" :key="inv.token" class="border-b border-border/60 last:border-b-0">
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
