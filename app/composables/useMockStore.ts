// Central in-memory mock store. A single `useState()`-backed reactive object
// holds every table in the prototype. Feature composables (useOrgs, etc.) read
// and mutate this object.
//
// When the real backend arrives, replace this file (and the sibling composables)
// with `$fetch('/api/v1/...')` calls — the page components will not change.

export type Role = 'owner' | 'admin' | 'member'

export type User = {
  id: string
  email: string
  displayName: string
  avatarColor: string // decorative
}

export type Org = {
  id: string
  slug: string
  name: string
  createdAt: string
}

export type Membership = {
  userId: string
  orgId: string
  role: Role
}

export type Invitation = {
  id: string
  orgId: string
  email: string
  role: Role
  token: string
  createdAt: string
}

export type Project = {
  id: string
  orgId: string
  slug: string
  name: string
  tags: string[]
  createdAt: string
}

export type ClusterStatus = 'provisioning' | 'healthy' | 'degraded' | 'deleting'
export type PgVersion = 15 | 16 | 17

export type Cluster = {
  id: string
  projectId: string
  name: string
  pgVersion: PgVersion
  instances: 1 | 2 | 3
  storageGib: number
  /** Separate WAL volume size in GiB. Undefined means WAL lives on the data volume. */
  walStorageGib?: number
  tags: string[]
  status: ClusterStatus
  createdAt: string
  region: string
  readyReplicas: number
  // Decorative live metrics — not from the spec, used to populate the cluster
  // detail hero so the prototype looks like a real control panel.
  cpuPercent: number
  memPercent: number
  storagePercent: number
  connections: number
}

export type Database = {
  id: string
  clusterId: string
  name: string
  ownerRole: string
  sizeMiB: number
  createdAt: string
}

export type MockDB = {
  currentUserId: string
  users: User[]
  orgs: Org[]
  memberships: Membership[]
  projects: Project[]
  clusters: Cluster[]
  databases: Database[]
  invitations: Invitation[]
}

const nowMinus = (days: number, hours = 0) =>
  new Date(Date.now() - days * 86_400_000 - hours * 3_600_000).toISOString()

const uuid = () => crypto.randomUUID()

function seed(): MockDB {
  const meId = uuid()
  const sofieId = uuid()
  const pieterId = uuid()
  const ameliaId = uuid()
  const users: User[] = [
    { id: meId, email: 'jens.decraecker@arinti.ai', displayName: 'Jens De Craecker', avatarColor: '#A3E635' },
    { id: sofieId, email: 'sofie.klok@arinti.ai', displayName: 'Sofie Klok', avatarColor: '#FDE68A' },
    { id: pieterId, email: 'pieter.vandamme@arinti.ai', displayName: 'Pieter Vandamme', avatarColor: '#BAE6FD' },
    { id: ameliaId, email: 'amelia.rossi@arinti.ai', displayName: 'Amelia Rossi', avatarColor: '#FBCFE8' },
  ]

  const arintiId = uuid()
  const personalId = uuid()
  const orgs: Org[] = [
    { id: arintiId, slug: 'arinti', name: 'Arinti', createdAt: nowMinus(182) },
    { id: personalId, slug: 'personal', name: 'Personal', createdAt: nowMinus(48) },
  ]

  const memberships: Membership[] = [
    { userId: meId, orgId: arintiId, role: 'owner' },
    { userId: meId, orgId: personalId, role: 'owner' },
    { userId: sofieId, orgId: arintiId, role: 'admin' },
    { userId: pieterId, orgId: arintiId, role: 'member' },
    { userId: ameliaId, orgId: arintiId, role: 'member' },
  ]

  const prodId = uuid()
  const stagingId = uuid()
  const analyticsId = uuid()
  const playgroundId = uuid()
  const projects: Project[] = [
    { id: prodId, orgId: arintiId, slug: 'production', name: 'Production', tags: ['production', 'critical', 'pii'], createdAt: nowMinus(180) },
    { id: stagingId, orgId: arintiId, slug: 'staging', name: 'Staging', tags: ['staging'], createdAt: nowMinus(179) },
    { id: analyticsId, orgId: arintiId, slug: 'analytics', name: 'Analytics', tags: ['team:data', 'warehouse'], createdAt: nowMinus(92) },
    { id: playgroundId, orgId: personalId, slug: 'playground', name: 'Playground', tags: [], createdAt: nowMinus(48) },
  ]

  const cPrimary = uuid()
  const cReplica = uuid()
  const cStaging = uuid()
  const cWarehouse = uuid()
  const cSandbox = uuid()
  const clusters: Cluster[] = [
    {
      id: cPrimary, projectId: prodId, name: 'primary',
      pgVersion: 17, instances: 3, storageGib: 100, walStorageGib: 20, status: 'healthy',
      tags: ['production', 'hot'], readyReplicas: 3, region: 'eu-west-1', createdAt: nowMinus(172),
      cpuPercent: 38, memPercent: 54, storagePercent: 22, connections: 48,
    },
    {
      id: cReplica, projectId: prodId, name: 'analytics-replica',
      pgVersion: 17, instances: 2, storageGib: 100, status: 'provisioning',
      tags: ['replica'], readyReplicas: 1, region: 'eu-west-1', createdAt: nowMinus(0, 2),
      cpuPercent: 12, memPercent: 18, storagePercent: 4, connections: 2,
    },
    {
      id: cStaging, projectId: stagingId, name: 'staging-main',
      pgVersion: 17, instances: 2, storageGib: 50, status: 'healthy',
      tags: [], readyReplicas: 2, region: 'eu-west-1', createdAt: nowMinus(170),
      cpuPercent: 14, memPercent: 27, storagePercent: 11, connections: 9,
    },
    {
      id: cWarehouse, projectId: analyticsId, name: 'warehouse',
      pgVersion: 16, instances: 1, storageGib: 100, walStorageGib: 50, status: 'degraded',
      tags: ['warehouse', 'heavy-io'], readyReplicas: 1, region: 'eu-west-1', createdAt: nowMinus(89),
      cpuPercent: 72, memPercent: 84, storagePercent: 63, connections: 21,
    },
    {
      id: cSandbox, projectId: playgroundId, name: 'sandbox',
      pgVersion: 17, instances: 1, storageGib: 10, status: 'healthy',
      tags: ['experimental'], readyReplicas: 1, region: 'eu-west-1', createdAt: nowMinus(45),
      cpuPercent: 4, memPercent: 11, storagePercent: 3, connections: 1,
    },
  ]

  const databases: Database[] = [
    { id: uuid(), clusterId: cPrimary, name: 'app', ownerRole: 'app', sizeMiB: 4820, createdAt: nowMinus(172) },
    { id: uuid(), clusterId: cPrimary, name: 'billing', ownerRole: 'billing', sizeMiB: 1240, createdAt: nowMinus(150) },
    { id: uuid(), clusterId: cPrimary, name: 'analytics_ro', ownerRole: 'app', sizeMiB: 2140, createdAt: nowMinus(92) },
    { id: uuid(), clusterId: cStaging, name: 'app', ownerRole: 'app', sizeMiB: 810, createdAt: nowMinus(170) },
    { id: uuid(), clusterId: cWarehouse, name: 'warehouse', ownerRole: 'warehouse', sizeMiB: 62400, createdAt: nowMinus(89) },
    { id: uuid(), clusterId: cWarehouse, name: 'staging_mirror', ownerRole: 'warehouse', sizeMiB: 3100, createdAt: nowMinus(30) },
    { id: uuid(), clusterId: cSandbox, name: 'scratch', ownerRole: 'app', sizeMiB: 24, createdAt: nowMinus(40) },
  ]

  const invitations: Invitation[] = [
    {
      id: uuid(),
      orgId: arintiId,
      email: 'yann.meyer@arinti.ai',
      role: 'member',
      token: '9f2a-c4b1-77e8-0a31',
      createdAt: nowMinus(2),
    },
  ]

  return { currentUserId: meId, users, orgs, memberships, projects, clusters, databases, invitations }
}

// Simulates a bit of network latency so loading states actually get rendered.
export const fakeLatency = (ms = 220) => new Promise<void>((r) => setTimeout(r, ms))

// Shared singleton reactive state. Keyed so SSR hydrates the same object.
export const useMockStore = () => useState<MockDB>('neon-poc:mock-store', seed)

// Stable helper for the rest of the composables.
export const mockId = uuid
