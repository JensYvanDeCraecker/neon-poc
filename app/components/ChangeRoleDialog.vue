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
    // Force pending off in case a previous submit was cancelled mid-flight —
    // without this the Submit button would stay disabled until the stale
    // promise resolves.
    pending.value = false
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
          <UiLabel id="change-role-label">Role</UiLabel>
          <div class="grid grid-cols-2 gap-1.5" role="radiogroup" aria-labelledby="change-role-label">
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
          <UiButton type="submit" :disabled="!canSubmit">
            <Loader2 v-if="pending" class="size-3.5 animate-spin" />
            {{ pending ? 'Updating…' : 'Update role' }}
          </UiButton>
        </UiDialogFooter>
      </form>
    </UiDialogContent>
  </UiDialog>
</template>
