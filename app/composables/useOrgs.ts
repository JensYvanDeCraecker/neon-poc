export type CreateOrgInput = { name: string; slug: string }

export function useOrgs() {
  const db = useMockStore()
  const { me } = useMe()

  const list = computed(() => {
    const ids = new Set(
      db.value.memberships.filter((m) => m.userId === me.value.id).map((m) => m.orgId),
    )
    return db.value.orgs
      .filter((o) => ids.has(o.id))
      .sort((a, b) => a.name.localeCompare(b.name))
  })

  const findBySlug = (slug: string) => list.value.find((o) => o.slug === slug)
  const findById = (id: string) => list.value.find((o) => o.id === id)

  const roleFor = (orgId: string): Role | null =>
    db.value.memberships.find((m) => m.userId === me.value.id && m.orgId === orgId)?.role ?? null

  const create = async (input: CreateOrgInput): Promise<Org> => {
    await fakeLatency()
    if (list.value.some((o) => o.slug === input.slug)) {
      throw new Error(`Organization slug "${input.slug}" is already taken`)
    }
    const org: Org = {
      id: mockId(),
      slug: input.slug,
      name: input.name,
      createdAt: new Date().toISOString(),
    }
    db.value.orgs.push(org)
    db.value.memberships.push({ userId: me.value.id, orgId: org.id, role: 'owner' })
    return org
  }

  const remove = async (id: string): Promise<void> => {
    await fakeLatency()
    // Refuse to delete if the org still owns resources — avoids cascade surprises.
    if (db.value.projects.some((p) => p.orgId === id)) {
      throw new Error('Organization still has projects — delete them first')
    }
    db.value.orgs = db.value.orgs.filter((o) => o.id !== id)
    db.value.memberships = db.value.memberships.filter((m) => m.orgId !== id)
  }

  return { list, findBySlug, findById, roleFor, create, remove }
}
