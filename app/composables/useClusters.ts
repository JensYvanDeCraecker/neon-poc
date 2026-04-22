export type CreateClusterInput = {
  projectId: string
  name: string
  pgVersion: PgVersion
  instances: 1 | 2 | 3
  storageGib: number
  /** Optional separate WAL volume size in GiB. Undefined means WAL lives on the data volume. */
  walStorageGib?: number
  tags?: string[]
}
export type UpdateClusterInput = { tags?: string[] }

const PROVISIONING_MS = 3500

export function useClusters(
  projectIdRef?: Ref<string | undefined> | ComputedRef<string | undefined>,
) {
  const db = useMockStore()

  const list = computed(() => {
    const projectId = unref(projectIdRef)
    const rows = projectId
      ? db.value.clusters.filter((c) => c.projectId === projectId)
      : [...db.value.clusters]
    return rows.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    )
  })

  const findById = (id: string) => db.value.clusters.find((c) => c.id === id)

  const databaseCount = (clusterId: string) =>
    db.value.databases.filter((d) => d.clusterId === clusterId).length

  const create = async (input: CreateClusterInput): Promise<Cluster> => {
    await fakeLatency(450)
    if (
      db.value.clusters.some(
        (c) => c.projectId === input.projectId && c.name === input.name,
      )
    ) {
      throw new Error(`A cluster named "${input.name}" already exists in this project`)
    }
    const cluster: Cluster = {
      id: mockId(),
      projectId: input.projectId,
      name: input.name,
      pgVersion: input.pgVersion,
      instances: input.instances,
      storageGib: input.storageGib,
      walStorageGib: input.walStorageGib,
      tags: input.tags ?? [],
      status: 'provisioning',
      readyReplicas: 0,
      region: 'eu-west-1',
      createdAt: new Date().toISOString(),
      cpuPercent: 6,
      memPercent: 12,
      storagePercent: 1,
      connections: 0,
    }
    db.value.clusters.push(cluster)
    // Simulate provisioning → healthy after a pause.
    setTimeout(() => {
      const idx = db.value.clusters.findIndex((c) => c.id === cluster.id)
      if (idx === -1) return
      const current = db.value.clusters[idx]
      if (!current || current.status !== 'provisioning') return
      current.status = 'healthy'
      current.readyReplicas = current.instances
    }, PROVISIONING_MS)
    return cluster
  }

  const update = async (id: string, patch: UpdateClusterInput): Promise<Cluster> => {
    await fakeLatency()
    const idx = db.value.clusters.findIndex((c) => c.id === id)
    if (idx < 0) throw new Error('Cluster not found')
    const cluster = db.value.clusters[idx]!
    if (patch.tags !== undefined) cluster.tags = [...patch.tags]
    return cluster
  }

  const move = async (clusterId: string, targetProjectId: string): Promise<Cluster> => {
    await fakeLatency(350)
    const cluster = db.value.clusters.find((c) => c.id === clusterId)
    if (!cluster) throw new Error('Cluster not found')
    if (cluster.projectId === targetProjectId) {
      throw new Error('Cluster is already in this project')
    }
    const source = db.value.projects.find((p) => p.id === cluster.projectId)
    const target = db.value.projects.find((p) => p.id === targetProjectId)
    if (!target) throw new Error('Target project not found')
    if (source?.orgId !== target.orgId) {
      throw new Error('Clusters can only be moved within the same organization')
    }
    const collision = db.value.clusters.some(
      (c) => c.id !== clusterId && c.projectId === targetProjectId && c.name === cluster.name,
    )
    if (collision) {
      throw new Error(`A cluster named "${cluster.name}" already exists in that project`)
    }
    cluster.projectId = targetProjectId
    return cluster
  }

  const remove = async (id: string): Promise<void> => {
    await fakeLatency()
    if (db.value.databases.some((d) => d.clusterId === id)) {
      throw new Error('Cluster still has databases — delete them first')
    }
    // Show "deleting" briefly for realism.
    const idx = db.value.clusters.findIndex((c) => c.id === id)
    if (idx >= 0) db.value.clusters[idx]!.status = 'deleting'
    await fakeLatency(450)
    db.value.clusters = db.value.clusters.filter((c) => c.id !== id)
  }

  return { list, findById, databaseCount, create, update, move, remove }
}

// Derive the per-cluster connection role from the cluster name.
// Cluster names are DNS-1123 (lowercase, digits, dashes); Postgres role names
// conventionally use underscores.
export function clusterAppRole(cluster: Cluster): string {
  return cluster.name.replace(/-/g, '_') + '_app'
}

// Mock connection-string generation — derived deterministically from the cluster ID
// so it doesn't flicker across renders. The real implementation pulls live credentials
// from the managed Postgres backend.
//
// Every cluster has one dedicated connection role (see spec §5 "Per-cluster role").
// The role has LOGIN + access to any database created through the control panel, but
// NO CREATEDB / DROPDB / ALTER DATABASE privileges — so `psql` can't manipulate the
// set of databases directly.
export function mockConnection(cluster: Cluster, databaseName?: string) {
  const pw = cluster.id.replace(/-/g, '').slice(0, 24)
  const endpoint = `ep-${cluster.id.slice(0, 8)}`
  const host = `${endpoint}.${cluster.region}.db.neon-poc.app`
  const role = clusterAppRole(cluster)
  const db = databaseName ?? 'app'
  return {
    host,
    endpoint,
    port: 5432,
    user: role,
    role,
    password: pw,
    database: db,
    dsn: `postgres://${role}:${pw}@${host}:5432/${db}?sslmode=require`,
    psql: `psql "postgres://${role}:${pw}@${host}:5432/${db}?sslmode=require"`,
  }
}
