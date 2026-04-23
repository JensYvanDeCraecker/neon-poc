<script setup lang="ts">
import { FolderPlus, Loader2 } from 'lucide-vue-next'
import { toast } from 'vue-sonner'

const open = defineModel<boolean>('open', { required: true })

const props = defineProps<{ orgId: string; orgSlug: string }>()

const { create } = useProjects()

const name = ref('')
const slug = ref('')
const tags = ref<string[]>([])
const slugManuallyEdited = ref(false)
const pending = ref(false)
const error = ref<string | null>(null)

watch(name, (v) => { if (!slugManuallyEdited.value) slug.value = slugify(v) })

function onSlugInput(e: Event) {
  slugManuallyEdited.value = true
  slug.value = slugify((e.target as HTMLInputElement).value)
}

function reset() {
  name.value = ''
  slug.value = ''
  tags.value = []
  slugManuallyEdited.value = false
  error.value = null
  pending.value = false
}

watch(open, (v) => { if (!v) reset() })

async function submit() {
  error.value = null
  if (!name.value.trim() || !slug.value.trim()) {
    error.value = 'Name and slug are required'
    return
  }
  pending.value = true
  try {
    const project = await create({
      orgId: props.orgId,
      name: name.value.trim(),
      slug: slug.value.trim(),
      tags: tags.value,
    })
    toast.success('Project created', { description: project.name })
    open.value = false
    await navigateTo(`/orgs/${props.orgSlug}/projects/${project.slug}`)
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
          <FolderPlus class="size-4" />
        </div>
        <UiDialogTitle>Create project</UiDialogTitle>
        <UiDialogDescription>
          Projects group Postgres clusters within an organization.
        </UiDialogDescription>
      </UiDialogHeader>

      <form class="space-y-4" @submit.prevent="submit">
        <div class="space-y-1.5">
          <UiLabel for="project-name">Project name</UiLabel>
          <UiInput id="project-name" v-model="name" placeholder="Production" autofocus />
        </div>
        <div class="space-y-1.5">
          <UiLabel for="project-slug">URL slug</UiLabel>
          <div
            class="flex h-9 items-stretch overflow-hidden rounded-lg border border-border bg-input/30 text-sm focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/50"
          >
            <span class="flex items-center px-3 font-mono text-xs text-muted-foreground border-r border-border">
              /{{ props.orgSlug }}/
            </span>
            <input
              id="project-slug"
              :value="slug"
              @input="onSlugInput"
              placeholder="production"
              class="min-w-0 flex-1 bg-transparent px-3 font-mono text-sm text-foreground outline-none placeholder:text-muted-foreground/50"
            >
          </div>
        </div>

        <div class="space-y-1.5">
          <UiLabel>Tags <span class="font-mono text-[0.65rem] text-muted-foreground">optional</span></UiLabel>
          <TagInput v-model="tags" placeholder="production, team:platform, …" />
          <p class="font-mono text-[0.7rem] text-muted-foreground">
            Freeform labels for filtering and grouping later. Enter, comma, or space commits each tag.
          </p>
        </div>

        <p v-if="error" class="font-mono text-xs text-destructive">{{ error }}</p>

        <UiDialogFooter class="mt-2">
          <UiDialogClose as-child>
            <UiButton type="button" variant="ghost" :disabled="pending">Cancel</UiButton>
          </UiDialogClose>
          <UiButton type="submit" :disabled="pending || !name || !slug">
            <Loader2 v-if="pending" class="size-3.5 animate-spin" />
            {{ pending ? 'Creating…' : 'Create project' }}
          </UiButton>
        </UiDialogFooter>
      </form>
    </UiDialogContent>
  </UiDialog>
</template>
