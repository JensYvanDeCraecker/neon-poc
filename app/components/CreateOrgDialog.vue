<script setup lang="ts">
import { Building2, Loader2 } from 'lucide-vue-next'
import { toast } from 'vue-sonner'

const open = defineModel<boolean>('open', { required: true })

const { create } = useOrgs()

const name = ref('')
const slug = ref('')
const pending = ref(false)
const error = ref<string | null>(null)
const slugManuallyEdited = ref(false)

watch(name, (v) => {
  if (!slugManuallyEdited.value) slug.value = slugify(v)
})

function onSlugInput(e: Event) {
  slugManuallyEdited.value = true
  slug.value = slugify((e.target as HTMLInputElement).value)
}

function reset() {
  name.value = ''
  slug.value = ''
  slugManuallyEdited.value = false
  error.value = null
  pending.value = false
}

async function submit() {
  error.value = null
  if (!name.value.trim() || !slug.value.trim()) {
    error.value = 'Name and slug are required'
    return
  }
  pending.value = true
  try {
    const org = await create({ name: name.value.trim(), slug: slug.value.trim() })
    toast.success('Organization created', { description: org.name })
    open.value = false
    await navigateTo(`/orgs/${org.slug}/projects`)
    reset()
  }
  catch (err: any) {
    error.value = err?.message ?? 'Something went wrong'
  }
  finally {
    pending.value = false
  }
}

watch(open, (v) => { if (!v) reset() })
</script>

<template>
  <UiDialog v-model:open="open">
    <UiDialogContent class="sm:max-w-[480px]">
      <UiDialogHeader>
        <div class="mb-2 flex size-9 items-center justify-center rounded-lg bg-primary/15 text-primary">
          <Building2 class="size-4" />
        </div>
        <UiDialogTitle>Create organization</UiDialogTitle>
        <UiDialogDescription>
          An organization is the top-level tenant boundary. Projects, clusters, and members all live inside it.
        </UiDialogDescription>
      </UiDialogHeader>

      <form class="space-y-4" @submit.prevent="submit">
        <div class="space-y-1.5">
          <UiLabel for="org-name">Name</UiLabel>
          <UiInput id="org-name" v-model="name" placeholder="Arinti" autofocus />
        </div>
        <div class="space-y-1.5">
          <UiLabel for="org-slug">URL slug</UiLabel>
          <div
            class="group flex h-9 items-stretch overflow-hidden rounded-lg border border-border bg-input/30 text-sm focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/50"
          >
            <span class="flex items-center px-3 font-mono text-xs text-muted-foreground border-r border-border">
              neon.app/orgs/
            </span>
            <input
              id="org-slug"
              :value="slug"
              @input="onSlugInput"
              placeholder="arinti"
              class="min-w-0 flex-1 bg-transparent px-3 font-mono text-sm text-foreground outline-none placeholder:text-muted-foreground/50"
            >
          </div>
          <p class="font-mono text-[0.7rem] text-muted-foreground">
            Lowercase letters, numbers, and dashes. Forty characters max.
          </p>
        </div>

        <p v-if="error" class="font-mono text-xs text-destructive">{{ error }}</p>

        <UiDialogFooter class="mt-2">
          <UiDialogClose as-child>
            <UiButton type="button" variant="ghost" :disabled="pending">Cancel</UiButton>
          </UiDialogClose>
          <UiButton type="submit" :disabled="pending || !name || !slug">
            <Loader2 v-if="pending" class="size-3.5 animate-spin" />
            {{ pending ? 'Creating…' : 'Create organization' }}
          </UiButton>
        </UiDialogFooter>
      </form>
    </UiDialogContent>
  </UiDialog>
</template>
