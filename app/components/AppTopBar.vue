<script setup lang="ts">
import { ChevronRight, Bell, Menu } from 'lucide-vue-next'
import { toast } from 'vue-sonner'

const props = defineProps<{
  orgSlug?: string
  crumbs?: { label: string; to?: string }[]
}>()

const emit = defineEmits<{
  (e: 'request-create-org'): void
  (e: 'toggle-nav'): void
}>()
</script>

<template>
  <header
    class="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-2 border-b border-border/80 bg-background/75 px-3 sm:gap-3 sm:px-4 backdrop-blur-md"
  >
    <Hint label="Open navigation" side="bottom">
      <button
        type="button"
        class="grid size-8 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:hidden"
        aria-label="Open navigation"
        @click="emit('toggle-nav')"
      >
        <Menu class="size-4" />
      </button>
    </Hint>
    <BrandMark with-word />
    <div class="hidden h-5 w-px bg-border sm:block" />
    <OrgSwitcher :org-slug="orgSlug" @request-create="emit('request-create-org')" />
    <template v-if="props.crumbs && props.crumbs.length">
      <div
        v-for="(c, i) in props.crumbs"
        :key="i"
        class="hidden min-w-0 items-center gap-2 md:flex"
      >
        <ChevronRight class="size-3.5 text-muted-foreground/60 shrink-0" />
        <NuxtLink
          v-if="c.to"
          :to="c.to"
          class="truncate text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          {{ c.label }}
        </NuxtLink>
        <span v-else class="truncate text-sm text-foreground">{{ c.label }}</span>
      </div>
    </template>
    <div class="ml-auto flex items-center gap-1.5 sm:gap-2">
      <Hint label="Notifications" side="bottom">
        <button
          type="button"
          class="relative grid size-8 place-items-center rounded-full border border-transparent text-muted-foreground transition-colors hover:border-border hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="Notifications"
          @click="toast('Notifications', { description: 'Not wired in the prototype.' })"
        >
          <Bell class="size-4" />
          <span class="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-primary" />
        </button>
      </Hint>
      <UserMenu />
    </div>
  </header>
</template>
