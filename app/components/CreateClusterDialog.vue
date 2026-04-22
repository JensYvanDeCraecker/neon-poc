<script setup lang="ts">
import { Cpu, Loader2 } from 'lucide-vue-next'
import { toast } from 'vue-sonner'

const open = defineModel<boolean>('open', { required: true })

const props = defineProps<{ projectId: string; orgSlug: string; projectSlug: string }>()

const { create } = useClusters()

const name = ref('')
const pgVersion = ref<PgVersion>(17)
const instances = ref<1 | 2 | 3>(1)
const storageGib = ref<number>(20)
// undefined = WAL shared with data volume (no separate volume provisioned)
const walStorageGib = ref<number | undefined>(undefined)
const tags = ref<string[]>([])

const STORAGE_CHOICES = [10, 20, 50, 100]
const WAL_CHOICES: (number | undefined)[] = [undefined, 5, 10, 20, 50]
const INSTANCE_CHOICES: (1 | 2 | 3)[] = [1, 2, 3]
const VERSION_CHOICES: PgVersion[] = [17, 16, 15]

const nameValid = computed(() => /^[a-z0-9]([-a-z0-9]*[a-z0-9])?$/.test(name.value) || name.value.length === 0)

const pending = ref(false)
const error = ref<string | null>(null)

function reset() {
  name.value = ''
  pgVersion.value = 17
  instances.value = 1
  storageGib.value = 20
  walStorageGib.value = undefined
  tags.value = []
  error.value = null
  pending.value = false
}

watch(open, (v) => { if (!v) reset() })

async function submit() {
  error.value = null
  if (!name.value) { error.value = 'Name is required'; return }
  if (!nameValid.value) { error.value = 'Use lowercase letters, numbers, and dashes. Must start and end with alphanumeric.'; return }
  pending.value = true
  try {
    const cluster = await create({
      projectId: props.projectId,
      name: name.value,
      pgVersion: pgVersion.value,
      instances: instances.value,
      storageGib: storageGib.value,
      walStorageGib: walStorageGib.value,
      tags: tags.value,
    })
    toast.success('Cluster is provisioning', { description: `Estimated ready in a few seconds` })
    open.value = false
    await navigateTo(
      `/orgs/${props.orgSlug}/projects/${props.projectSlug}/clusters/${cluster.name}`,
    )
    reset()
  }
  catch (err: any) {
    error.value = err?.message ?? 'Something went wrong'
  }
  finally {
    pending.value = false
  }
}
</script>

<template>
  <UiDialog v-model:open="open">
    <UiDialogContent class="sm:max-w-[560px]">
      <UiDialogHeader>
        <div class="mb-2 flex size-9 items-center justify-center rounded-lg bg-primary/15 text-primary">
          <Cpu class="size-4" />
        </div>
        <UiDialogTitle>Create cluster</UiDialogTitle>
        <UiDialogDescription>
          A managed Postgres cluster with its own dedicated connection role. Databases inside the cluster are managed from here — psql cannot add, drop, or rename them.
        </UiDialogDescription>
      </UiDialogHeader>

      <form class="space-y-4" @submit.prevent="submit">
        <div class="space-y-1.5">
          <UiLabel for="cluster-name">Cluster name</UiLabel>
          <UiInput
            id="cluster-name"
            v-model="name"
            placeholder="primary"
            class="font-mono"
            autofocus
          />
          <p class="font-mono text-[0.7rem] text-muted-foreground">
            Lowercase letters, numbers, and dashes. Must start and end with a letter or digit.
          </p>
        </div>

        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div class="space-y-1.5">
            <UiLabel>Postgres version</UiLabel>
            <div class="grid grid-cols-3 gap-1.5">
              <button
                v-for="v in VERSION_CHOICES"
                :key="v"
                type="button"
                :class="[
                  'flex flex-col items-center rounded-md border px-2 py-2 text-xs transition-colors',
                  pgVersion === v
                    ? 'border-primary/50 bg-primary/10 text-primary'
                    : 'border-border bg-card/40 text-muted-foreground hover:bg-card',
                ]"
                @click="pgVersion = v"
              >
                <span class="font-mono text-sm font-semibold">{{ v }}</span>
                <span class="font-mono text-[0.6rem] uppercase tracking-wider">Postgres</span>
              </button>
            </div>
          </div>

          <div class="space-y-1.5">
            <UiLabel>Instances</UiLabel>
            <div class="grid grid-cols-3 gap-1.5">
              <button
                v-for="n in INSTANCE_CHOICES"
                :key="n"
                type="button"
                :class="[
                  'flex flex-col items-center rounded-md border px-2 py-2 text-xs transition-colors',
                  instances === n
                    ? 'border-primary/50 bg-primary/10 text-primary'
                    : 'border-border bg-card/40 text-muted-foreground hover:bg-card',
                ]"
                @click="instances = n"
              >
                <span class="font-mono text-sm font-semibold">{{ n }}</span>
                <span class="font-mono text-[0.6rem] uppercase tracking-wider">
                  {{ n === 1 ? 'single' : n === 2 ? '1 replica' : '2 replicas' }}
                </span>
              </button>
            </div>
          </div>
        </div>

        <div class="space-y-1.5">
          <UiLabel>Data storage</UiLabel>
          <div class="grid grid-cols-4 gap-1.5">
            <button
              v-for="g in STORAGE_CHOICES"
              :key="g"
              type="button"
              :class="[
                'flex flex-col items-center rounded-md border px-2 py-2 text-xs transition-colors',
                storageGib === g
                  ? 'border-primary/50 bg-primary/10 text-primary'
                  : 'border-border bg-card/40 text-muted-foreground hover:bg-card',
              ]"
              @click="storageGib = g"
            >
              <span class="font-mono text-sm font-semibold">{{ g }}</span>
              <span class="font-mono text-[0.6rem] uppercase tracking-wider">GiB</span>
            </button>
          </div>
        </div>

        <div class="space-y-1.5">
          <UiLabel>WAL storage</UiLabel>
          <div class="grid grid-cols-5 gap-1.5">
            <button
              v-for="w in WAL_CHOICES"
              :key="w ?? 'shared'"
              type="button"
              :class="[
                'flex flex-col items-center rounded-md border px-2 py-2 text-xs transition-colors',
                walStorageGib === w
                  ? 'border-primary/50 bg-primary/10 text-primary'
                  : 'border-border bg-card/40 text-muted-foreground hover:bg-card',
              ]"
              @click="walStorageGib = w"
            >
              <span v-if="w === undefined" class="font-mono text-sm font-semibold">—</span>
              <span v-else class="font-mono text-sm font-semibold">{{ w }}</span>
              <span class="font-mono text-[0.6rem] uppercase tracking-wider">
                {{ w === undefined ? 'shared' : 'GiB' }}
              </span>
            </button>
          </div>
          <p class="font-mono text-[0.7rem] text-muted-foreground">
            Write-Ahead Log. A dedicated volume isolates commit latency from data-file IO on write-heavy workloads. Leave shared for most cases.
          </p>
        </div>

        <div class="space-y-1.5">
          <UiLabel>Tags <span class="font-mono text-[0.65rem] text-muted-foreground">optional</span></UiLabel>
          <TagInput v-model="tags" placeholder="production, hot, tier:gold, …" />
        </div>

        <p v-if="error" class="font-mono text-xs text-destructive">{{ error }}</p>

        <UiDialogFooter class="mt-2">
          <UiDialogClose as-child>
            <UiButton type="button" variant="ghost" :disabled="pending">Cancel</UiButton>
          </UiDialogClose>
          <UiButton type="submit" :disabled="pending || !name">
            <Loader2 v-if="pending" class="size-3.5 animate-spin" />
            {{ pending ? 'Submitting…' : 'Provision cluster' }}
          </UiButton>
        </UiDialogFooter>
      </form>
    </UiDialogContent>
  </UiDialog>
</template>
