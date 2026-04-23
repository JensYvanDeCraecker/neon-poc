// Pending invitations for an organization. Reads from the mock store; when
// the real API lands this file becomes a `$fetch('/api/v1/orgs/:orgId/invitations')`
// wrapper.

export function useInvitations(
  orgIdRef?: Ref<string | undefined> | ComputedRef<string | undefined>,
) {
  const db = useMockStore()

  const list = computed<Invitation[]>(() => {
    const orgId = unref(orgIdRef)
    if (!orgId) return []
    return db.value.invitations
      .filter((i) => i.orgId === orgId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  })

  return { list }
}
