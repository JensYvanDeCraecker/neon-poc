// Members of an organization. Reads from the mock store; when the real API
// lands this file becomes a `$fetch('/api/v1/orgs/:orgId/members')` wrapper.
//
// Owner-protection: the 'owner' role cannot be changed or removed by member
// operations — ownership transfer is a separate, out-of-scope flow. This
// mirrors the real backend's authorization rules.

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

  const updateRole = async (
    userId: string,
    role: Extract<Role, 'admin' | 'member'>,
  ): Promise<Member> => {
    await fakeLatency()
    const orgId = unref(orgIdRef)
    if (!orgId) throw new Error('No organization selected')

    const membership = db.value.memberships.find(
      (m) => m.userId === userId && m.orgId === orgId,
    )
    if (!membership) throw new Error('Member not found')
    if (membership.role === 'owner') {
      throw new Error("The organization owner's role can't be changed")
    }

    const user = db.value.users.find((u) => u.id === userId)
    if (!user) throw new Error('User not found')

    membership.role = role
    return { id: user.id, email: user.email, displayName: user.displayName, role }
  }

  const remove = async (userId: string): Promise<void> => {
    await fakeLatency()
    const orgId = unref(orgIdRef)
    if (!orgId) throw new Error('No organization selected')

    const membership = db.value.memberships.find(
      (m) => m.userId === userId && m.orgId === orgId,
    )
    if (!membership) throw new Error('Member not found')
    if (membership.role === 'owner') {
      throw new Error("The organization owner can't be removed")
    }

    db.value.memberships = db.value.memberships.filter(
      (m) => !(m.userId === userId && m.orgId === orgId),
    )
  }

  return { list, updateRole, remove }
}
