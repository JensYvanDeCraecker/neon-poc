<script setup lang="ts">
import { Check, ChevronsUpDown, Plus } from 'lucide-vue-next'

const props = defineProps<{ orgSlug?: string }>()
const emit = defineEmits<{ (e: 'request-create'): void }>()

const { list, roleFor } = useOrgs()
const open = ref(false)

const activeOrg = computed(() => list.value.find((o) => o.slug === props.orgSlug) ?? list.value[0])

function pick(slug: string) {
  open.value = false
  const current = useRoute()
  // Preserve the area (projects/members/settings) when switching orgs if possible.
  const area = (current.path.split('/')[3] as string | undefined) ?? 'projects'
  navigateTo(`/orgs/${slug}/${area === 'members' || area === 'settings' ? area : 'projects'}`)
}

function roleBadge(orgId: string): string {
  return roleFor(orgId) ?? 'member'
}
</script>

<template>
  <UiPopover v-model:open="open">
    <UiPopoverTrigger as-child>
      <button
        type="button"
        class="group/org inline-flex h-9 min-w-0 max-w-[200px] sm:max-w-none sm:min-w-[200px] items-center justify-between gap-2 rounded-lg border border-border bg-card/60 px-2.5 text-sm transition-colors hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-expanded:bg-card"
        :aria-expanded="open"
      >
        <div class="flex items-center gap-2 min-w-0">
          <span
            class="grid size-5 shrink-0 place-items-center rounded-md bg-primary/15 font-mono text-[0.65rem] font-semibold uppercase text-primary"
          >
            {{ activeOrg?.name.slice(0, 2) }}
          </span>
          <span class="truncate font-medium text-foreground">{{ activeOrg?.name ?? 'No organization' }}</span>
          <span
            v-if="activeOrg"
            class="hidden shrink-0 rounded-sm border border-border/80 bg-muted/40 px-1 font-mono text-[0.6rem] uppercase tracking-wider text-muted-foreground sm:inline"
          >
            {{ roleBadge(activeOrg.id) }}
          </span>
        </div>
        <ChevronsUpDown class="size-3.5 shrink-0 text-muted-foreground transition-transform group-aria-expanded/org:text-foreground" />
      </button>
    </UiPopoverTrigger>
    <UiPopoverContent align="start" class="p-0 w-[280px]">
      <UiCommand>
        <UiCommandInput placeholder="Switch organization…" />
        <UiCommandList>
          <UiCommandEmpty>No organizations found.</UiCommandEmpty>
          <UiCommandGroup heading="Your organizations">
            <UiCommandItem
              v-for="org in list"
              :key="org.id"
              :value="org.name"
              @select="pick(org.slug)"
            >
              <span
                class="grid size-5 shrink-0 place-items-center rounded-md bg-primary/15 font-mono text-[0.65rem] font-semibold uppercase text-primary"
              >
                {{ org.name.slice(0, 2) }}
              </span>
              <span class="flex-1 truncate">{{ org.name }}</span>
              <span class="font-mono text-[0.65rem] uppercase tracking-wider text-muted-foreground">
                {{ roleBadge(org.id) }}
              </span>
              <Check
                :class="[
                  'size-3.5 shrink-0 text-primary',
                  activeOrg?.id === org.id ? 'visible' : 'invisible',
                ]"
              />
            </UiCommandItem>
          </UiCommandGroup>
          <UiCommandSeparator />
          <UiCommandGroup>
            <UiCommandItem value="create-organization" @select="() => { open = false; emit('request-create') }">
              <Plus class="size-3.5" />
              Create organization
            </UiCommandItem>
          </UiCommandGroup>
        </UiCommandList>
      </UiCommand>
    </UiPopoverContent>
  </UiPopover>
</template>
