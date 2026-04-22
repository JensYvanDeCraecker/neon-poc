// Current signed-in user + their memberships. In the real API this will come
// from `/auth/me`; here it reads from the mock store.
export function useMe() {
  const db = useMockStore()
  const me = computed(() => {
    const user = db.value.users.find((u) => u.id === db.value.currentUserId)
    if (!user) throw new Error('mock store missing current user')
    return user
  })
  const myMemberships = computed(() =>
    db.value.memberships.filter((m) => m.userId === db.value.currentUserId),
  )
  const initials = computed(() => {
    const parts = me.value.displayName.split(' ').filter(Boolean)
    return (parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')
  })
  return { me, myMemberships, initials }
}
