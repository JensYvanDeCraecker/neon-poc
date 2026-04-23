// Members of an organization. Reads from the mock store; when the real API
// lands this file becomes a `$fetch('/api/v1/orgs/:orgId/members')` wrapper.

export type Member = {
  id: string            // user id
  email: string
  displayName: string
  role: Role
}

export function useMembers(
  orgIdRef?: Ref<string | undefined> | ComputedRef<string | undefined>,
) {
  const db = useMockStore()

  const list = computed<Member[]>(() => {
    const orgId = unref(orgIdRef)
    if (!orgId) return []
    return db.value.memberships
      .filter((m) => m.orgId === orgId)
      .map((m) => {
        const user = db.value.users.find((u) => u.id === m.userId)
        return user
          ? { id: user.id, email: user.email, displayName: user.displayName, role: m.role }
          : null
      })
      .filter((m): m is Member => m !== null)
      .sort((a, b) => a.displayName.localeCompare(b.displayName))
  })

  return { list }
}
