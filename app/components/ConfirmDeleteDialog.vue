<script setup lang="ts">
import { Loader2, TriangleAlert } from 'lucide-vue-next'

const open = defineModel<boolean>('open', { required: true })

const props = defineProps<{
  title: string
  description?: string
  confirmationText: string
  onConfirm: () => Promise<void> | void
  /** What noun to show next to the type-to-confirm input. */
  resourceLabel?: string
}>()

const typed = ref('')
const pending = ref(false)
const error = ref<string | null>(null)

const canDelete = computed(() => typed.value === props.confirmationText && !pending.value)

function reset() {
  typed.value = ''
  pending.value = false
  error.value = null
}

watch(open, (v) => { if (!v) reset() })

async function confirm() {
  if (!canDelete.value) return
  pending.value = true
  error.value = null
  try {
    await props.onConfirm()
    open.value = false
    reset()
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
      <UiDialogHeader>
        <div class="mb-2 flex size-9 items-center justify-center rounded-lg bg-destructive/15 text-destructive">
          <TriangleAlert class="size-4" />
        </div>
        <UiDialogTitle>{{ title }}</UiDialogTitle>
        <UiDialogDescription v-if="description">{{ description }}</UiDialogDescription>
      </UiDialogHeader>

      <div class="space-y-3">
        <p class="text-sm text-muted-foreground">
          Type
          <span class="mx-0.5 rounded bg-muted px-1.5 py-0.5 font-mono text-[0.75rem] text-foreground">{{ confirmationText }}</span>
          to confirm.
        </p>
        <UiInput
          v-model="typed"
          :placeholder="confirmationText"
          class="font-mono"
          autocomplete="off"
          spellcheck="false"
          @keydown.enter.prevent="confirm"
        />
        <p v-if="error" class="font-mono text-xs text-destructive">{{ error }}</p>
      </div>

      <UiDialogFooter>
        <UiDialogClose as-child>
          <UiButton type="button" variant="ghost" :disabled="pending">Cancel</UiButton>
        </UiDialogClose>
        <UiButton
          type="button"
          variant="destructive"
          :disabled="!canDelete"
          @click="confirm"
        >
          <Loader2 v-if="pending" class="size-3.5 animate-spin" />
          {{ pending ? 'Deleting…' : `Delete ${resourceLabel ?? ''}`.trim() }}
        </UiButton>
      </UiDialogFooter>
    </UiDialogContent>
  </UiDialog>
</template>
