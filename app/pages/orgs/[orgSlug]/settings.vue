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
    <PageHero
      :segments="[org.slug, 'Settings']"
      title="Settings"
      description="Organization-wide configuration. Editing is disabled in the prototype."
    />

    <section class="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-6">
      <div class="grid gap-4 lg:grid-cols-3">
        <SettingsCard title="General" class="lg:col-span-2">
          <div class="space-y-3">
            <KVRow label="Name" :value="org.name" />
            <KVRow label="Slug" :value="org.slug" mono />
            <KVRow label="Org ID" :value="org.id" mono small />
            <KVRow label="Created" :value="relativeTime(org.createdAt)" />
            <KVRow label="Projects" :value="String(projects.length)" />
          </div>
        </SettingsCard>

        <SettingsCard
          tone="danger"
          title="Danger zone"
          description="Deleting an organization with active projects is refused. Remove all projects first."
        >
          <UiButton
            variant="destructive"
            size="sm"
            @click="deleteOpen = true"
          >
            <Trash2 class="size-3.5" />
            Delete organization
          </UiButton>
        </SettingsCard>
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
