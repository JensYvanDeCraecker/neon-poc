export type CreateProjectInput = { orgId: string; name: string; slug: string; tags?: string[] }
export type UpdateProjectInput = { name?: string; tags?: string[] }

export function useProjects(orgIdRef?: Ref<string | undefined> | ComputedRef<string | undefined>) {
  const db = useMockStore()

  const list = computed(() => {
    const orgId = unref(orgIdRef)
    const rows = orgId
      ? db.value.projects.filter((p) => p.orgId === orgId)
      : [...db.value.projects]
    return rows.sort((a, b) => a.name.localeCompare(b.name))
  })

  const findBySlug = (orgId: string, slug: string) =>
    db.value.projects.find((p) => p.orgId === orgId && p.slug === slug)
  const findById = (id: string) => db.value.projects.find((p) => p.id === id)

  const clusterCount = (projectId: string) =>
    db.value.clusters.filter((c) => c.projectId === projectId).length

  const create = async (input: CreateProjectInput): Promise<Project> => {
    await fakeLatency()
    if (
      db.value.projects.some((p) => p.orgId === input.orgId && p.slug === input.slug)
    ) {
      throw new Error(`Project slug "${input.slug}" already exists in this organization`)
    }
    const project: Project = {
      id: mockId(),
      orgId: input.orgId,
      name: input.name,
      slug: input.slug,
      tags: input.tags ?? [],
      createdAt: new Date().toISOString(),
    }
    db.value.projects.push(project)
    return project
  }

  const update = async (id: string, patch: UpdateProjectInput): Promise<Project> => {
    await fakeLatency()
    const idx = db.value.projects.findIndex((p) => p.id === id)
    if (idx < 0) throw new Error('Project not found')
    const project = db.value.projects[idx]!
    if (patch.name !== undefined) project.name = patch.name
    if (patch.tags !== undefined) project.tags = [...patch.tags]
    return project
  }

  const remove = async (id: string): Promise<void> => {
    await fakeLatency()
    if (db.value.clusters.some((c) => c.projectId === id)) {
      throw new Error('Project still has clusters — delete them first')
    }
    db.value.projects = db.value.projects.filter((p) => p.id !== id)
  }

  return { list, findBySlug, findById, clusterCount, create, update, remove }
}
