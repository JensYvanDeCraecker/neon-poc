// Pending invitations for an organization. Reads from the mock store; when
// the real API lands this file becomes a `$fetch('/api/v1/orgs/:orgId/invitations')`
// wrapper.
//
// The accept() flow is prototype-specific: it materializes a brand-new mock
// user from the invitation email (displayName derived from the email local
// part) and grants them a membership on the invited org. The real backend
// will instead resolve the token against an already-authenticated session —
// but for a click-through prototype, this is the closest honest simulation of
// "invitee shows up in the Members table".

export type CreateInvitationInput = {
  email: string
  role: Extract<Role, 'admin' | 'member'>
}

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

  const create = async (input: CreateInvitationInput): Promise<Invitation> => {
    await fakeLatency()
    const orgId = unref(orgIdRef)
    if (!orgId) throw new Error('No organization selected')

    const email = input.email.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error('Enter a valid email address')
    }
    const existingUser = db.value.users.find((u) => u.email.toLowerCase() === email)
    if (
      existingUser
      && db.value.memberships.some((m) => m.userId === existingUser.id && m.orgId === orgId)
    ) {
      throw new Error(`${email} is already a member of this organization`)
    }
    if (
      db.value.invitations.some(
        (i) => i.orgId === orgId && i.email.toLowerCase() === email,
      )
    ) {
      throw new Error(`${email} already has a pending invitation`)
    }

    const invitation: Invitation = {
      id: mockId(),
      orgId,
      email,
      role: input.role,
      token: shortToken(),
      createdAt: new Date().toISOString(),
    }
    db.value.invitations.push(invitation)
    return invitation
  }

  const revoke = async (invitationId: string): Promise<void> => {
    await fakeLatency()
    if (!db.value.invitations.some((i) => i.id === invitationId)) {
      throw new Error('Invitation not found')
    }
    db.value.invitations = db.value.invitations.filter((i) => i.id !== invitationId)
  }

  const accept = async (invitationId: string): Promise<void> => {
    await fakeLatency()
    const inv = db.value.invitations.find((i) => i.id === invitationId)
    if (!inv) throw new Error('Invitation not found')

    let user = db.value.users.find(
      (u) => u.email.toLowerCase() === inv.email.toLowerCase(),
    )
    if (!user) {
      user = {
        id: mockId(),
        email: inv.email,
        displayName: displayNameFromEmail(inv.email),
        avatarColor: pickAvatarColor(db.value.users.length),
      }
      db.value.users.push(user)
    }

    const alreadyMember = db.value.memberships.some(
      (m) => m.userId === user!.id && m.orgId === inv.orgId,
    )
    if (!alreadyMember) {
      db.value.memberships.push({ userId: user.id, orgId: inv.orgId, role: inv.role })
    }
    db.value.invitations = db.value.invitations.filter((i) => i.id !== invitationId)
  }

  return { list, create, revoke, accept }
}

// ---- private helpers ---------------------------------------------------

// Dash-grouped 16-char hex token. Matches the seed invitation format.
function shortToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8))
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 4)}-${hex.slice(4, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}`
}

// "yann.meyer@arinti.ai" → "Yann Meyer". Falls back to the raw email if the
// local part is empty after splitting.
function displayNameFromEmail(email: string): string {
  const local = email.split('@')[0] ?? ''
  const parts = local
    .split(/[.\-_]/)
    .filter(Boolean)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
  return parts.length ? parts.join(' ') : email
}

// Cycle through a stable decorative palette so each accepted invitation gets
// a different-looking avatar.
const AVATAR_PALETTE = ['#A3E635', '#FDE68A', '#BAE6FD', '#FBCFE8', '#C4B5FD', '#FDBA74']
function pickAvatarColor(i: number): string {
  return AVATAR_PALETTE[i % AVATAR_PALETTE.length]!
}
