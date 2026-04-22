<script setup lang="ts">
import { Trash2 } from 'lucide-vue-next'
import { toast } from 'vue-sonner'

const route = useRoute()
const orgSlug = computed(() => route.params.orgSlug as string)

const { findBySlug, remove } = useOrgs()
const org = computed(() => findBySlug(orgSlug.value))

const { list: projects } = useProjects(computed(() => org.value?.id))

const deleteOpen = ref(false)

async function doDelete() {
  if (!org.value) return
  const name = org.value.name
  await remove(org.value.id)
  toast.success('Organization deleted', { description: name })
  await navigateTo('/')
}
</script>

<template>
  <div v-if="org" class="relative">
    <section class="relative border-b border-border/80 bg-grid-fade">
      <div class="mx-auto flex max-w-[1280px] flex-col gap-2 px-4 sm:px-6 lg:px-8 pb-8 pt-10">
        <span class="font-mono text-[0.7rem] uppercase tracking-[0.2em] text-primary">{{ org.name }} · Settings</span>
        <h1 class="text-3xl font-semibold tracking-tight text-foreground">Settings</h1>
        <p class="text-sm text-muted-foreground">
          Organization-wide configuration. Editing is disabled in the prototype.
        </p>
      </div>
    </section>

    <section class="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-6">
      <div class="grid gap-4 lg:grid-cols-3">
        <div class="rounded-xl border border-border bg-card/40 p-5 lg:col-span-2">
          <h3 class="text-sm font-semibold text-foreground">General</h3>
          <div class="mt-4 space-y-3">
            <KVRow label="Name" :value="org.name" />
            <KVRow label="Slug" :value="org.slug" mono />
            <KVRow label="Org ID" :value="org.id" mono small />
            <KVRow label="Created" :value="relativeTime(org.createdAt)" />
            <KVRow label="Projects" :value="String(projects.length)" />
          </div>
        </div>

        <div class="rounded-xl border border-destructive/30 bg-destructive/5 p-5">
          <h3 class="text-sm font-semibold text-destructive">Danger zone</h3>
          <p class="mt-1 text-xs text-muted-foreground">
            Deleting an organization with active projects is refused. Remove all projects first.
          </p>
          <UiButton
            variant="destructive"
            class="mt-4"
            size="sm"
            @click="deleteOpen = true"
          >
            <Trash2 class="size-3.5" />
            Delete organization
          </UiButton>
        </div>
      </div>
    </section>

    <ConfirmDeleteDialog
      v-model:open="deleteOpen"
      :title="`Delete organization ${org.name}`"
      description="This is irreversible. Your memberships and all organization metadata will be removed."
      :confirmation-text="org.slug"
      resource-label="organization"
      :on-confirm="doDelete"
    />
  </div>
</template>
