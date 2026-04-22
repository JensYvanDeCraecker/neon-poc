<script setup lang="ts">
const route = useRoute()

const orgSlug = computed(() => (route.params.orgSlug as string | undefined) ?? undefined)

const crumbs = computed(() => {
  const { findBySlug: findOrg } = useOrgs()
  const { findBySlug: findProject } = useProjects()
  const result: { label: string; to?: string }[] = []
  const org = orgSlug.value ? findOrg(orgSlug.value) : undefined
  if (!org) return result

  const projectSlug = route.params.projectSlug as string | undefined
  if (!projectSlug) return result
  const project = findProject(org.id, projectSlug)
  if (!project) return result
  result.push({
    label: project.name,
    to: `/orgs/${org.slug}/projects/${project.slug}`,
  })

  const clusterName = route.params.clusterName as string | undefined
  if (!clusterName) {
    // Make the last breadcrumb non-clickable when we're actually on the project page.
    const last = result[result.length - 1]
    if (last) last.to = undefined
    return result
  }
  result.push({ label: clusterName })
  return result
})

const createOrgDialogOpen = ref(false)
</script>

<template>
  <div class="min-h-screen flex flex-col bg-background text-foreground">
    <AppTopBar
      :org-slug="orgSlug"
      :crumbs="crumbs"
      @request-create-org="createOrgDialogOpen = true"
    />
    <div class="flex flex-1 min-h-0">
      <AppSidebar :org-slug="orgSlug" />
      <main class="flex-1 min-w-0">
        <slot />
      </main>
    </div>
    <CreateOrgDialog v-model:open="createOrgDialogOpen" />
  </div>
</template>
