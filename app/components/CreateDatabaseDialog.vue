<script setup lang="ts">
import { Database, Loader2 } from 'lucide-vue-next'
import { toast } from 'vue-sonner'

const open = defineModel<boolean>('open', { required: true })

const props = defineProps<{ clusterId: string }>()

const { create } = useDatabases()

const name = ref('')
const pending = ref(false)
const error = ref<string | null>(null)

function reset() {
  name.value = ''
  pending.value = false
  error.value = null
}

watch(open, (v) => { if (!v) reset() })

async function submit() {
  error.value = null
  if (!name.value.trim()) { error.value = 'Database name is required'; return }
  pending.value = true
  try {
    const db = await create({
      clusterId: props.clusterId,
      name: name.value.trim(),
    })
    toast.success('Database created', { description: db.name })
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
        <div class="mb-2 flex size-9 items-center justify-center rounded-lg bg-primary/15 text-primary">
          <Database class="size-4" />
        </div>
        <UiDialogTitle>Create database</UiDialogTitle>
        <UiDialogDescription>
          Creates a new Postgres database inside this cluster. The cluster's connection role is automatically granted access.
        </UiDialogDescription>
      </UiDialogHeader>

      <form class="space-y-4" @submit.prevent="submit">
        <div class="space-y-1.5">
          <UiLabel for="db-name">Database name</UiLabel>
          <UiInput
            id="db-name"
            v-model="name"
            placeholder="billing"
            class="font-mono"
            autofocus
          />
          <p class="font-mono text-[0.7rem] text-muted-foreground">
            Lowercase letters, digits, and underscores. Starts with a letter or underscore.
          </p>
        </div>

        <p v-if="error" class="font-mono text-xs text-destructive">{{ error }}</p>

        <UiDialogFooter class="mt-2">
          <UiDialogClose as-child>
            <UiButton type="button" variant="ghost" :disabled="pending">Cancel</UiButton>
          </UiDialogClose>
          <UiButton type="submit" :disabled="pending || !name">
            <Loader2 v-if="pending" class="size-3.5 animate-spin" />
            {{ pending ? 'Creating…' : 'Create database' }}
          </UiButton>
        </UiDialogFooter>
      </form>
    </UiDialogContent>
  </UiDialog>
</template>
