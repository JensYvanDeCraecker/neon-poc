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
    // Success toast carries the generated token — the prototype has no email
    // delivery, so this toast is the only place the inviter sees the token
    // before the dialog closes. Keep it even if sibling dialogs grow an
    // inline-success pattern later.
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
          <UiLabel id="invite-role-label">Role</UiLabel>
          <div class="grid grid-cols-2 gap-1.5" role="radiogroup" aria-labelledby="invite-role-label">
            <button
              v-for="r in ROLE_CHOICES"
              :key="r.value"
              type="button"
              role="radio"
              :aria-checked="role === r.value"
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
