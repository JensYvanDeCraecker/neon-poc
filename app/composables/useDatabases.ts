export type CreateDatabaseInput = {
  clusterId: string
  name: string
  /** Internal — defaults to a managed owner role users can't log in as. */
  ownerRole?: string
}

export function useDatabases(
  clusterIdRef?: Ref<string | undefined> | ComputedRef<string | undefined>,
) {
  const db = useMockStore()

  const list = computed(() => {
    const clusterId = unref(clusterIdRef)
    const rows = clusterId
      ? db.value.databases.filter((d) => d.clusterId === clusterId)
      : [...db.value.databases]
    return rows.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    )
  })

  const create = async (input: CreateDatabaseInput): Promise<Database> => {
    await fakeLatency()
    if (
      db.value.databases.some(
        (d) => d.clusterId === input.clusterId && d.name === input.name,
      )
    ) {
      throw new Error(`A database named "${input.name}" already exists in this cluster`)
    }
    if (!/^[a-z_][a-z0-9_]*$/.test(input.name)) {
      throw new Error('Database name must match /^[a-z_][a-z0-9_]*$/')
    }
    const dbRow: Database = {
      id: mockId(),
      clusterId: input.clusterId,
      name: input.name,
      ownerRole: input.ownerRole ?? 'managed',
      sizeMiB: 8,
      createdAt: new Date().toISOString(),
    }
    db.value.databases.push(dbRow)
    return dbRow
  }

  const remove = async (id: string): Promise<void> => {
    await fakeLatency()
    db.value.databases = db.value.databases.filter((d) => d.id !== id)
  }

  return { list, create, remove }
}
