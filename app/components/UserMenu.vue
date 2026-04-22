<script setup lang="ts">
import { LogOut, User, Sparkles, Keyboard, LifeBuoy } from 'lucide-vue-next'
import { toast } from 'vue-sonner'

const { me, initials } = useMe()

function mockAction(label: string) {
  toast(label, { description: 'Not wired in the prototype.' })
}
</script>

<template>
  <UiDropdownMenu>
    <UiDropdownMenuTrigger as-child>
      <button
        type="button"
        class="group relative inline-flex size-8 items-center justify-center rounded-full border border-border bg-card transition-colors hover:border-primary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        :aria-label="`Signed in as ${me.displayName}`"
      >
        <span class="font-mono text-[0.7rem] font-semibold uppercase tracking-tight text-foreground">
          {{ initials }}
        </span>
        <span
          class="absolute -bottom-0.5 -right-0.5 size-2 rounded-full bg-primary ring-2 ring-background"
          aria-hidden="true"
        />
      </button>
    </UiDropdownMenuTrigger>
    <UiDropdownMenuContent align="end" class="w-[240px]">
      <div class="px-2 py-2">
        <div class="text-sm font-medium text-foreground">{{ me.displayName }}</div>
        <div class="font-mono text-xs text-muted-foreground truncate">{{ me.email }}</div>
      </div>
      <UiDropdownMenuSeparator />
      <UiDropdownMenuItem @select="mockAction('Profile')">
        <User class="size-3.5" /> Profile
      </UiDropdownMenuItem>
      <UiDropdownMenuItem @select="mockAction('What’s new')">
        <Sparkles class="size-3.5" /> What’s new
      </UiDropdownMenuItem>
      <UiDropdownMenuItem @select="mockAction('Keyboard shortcuts')">
        <Keyboard class="size-3.5" /> Keyboard shortcuts
        <UiDropdownMenuShortcut>⌘K</UiDropdownMenuShortcut>
      </UiDropdownMenuItem>
      <UiDropdownMenuItem @select="mockAction('Support')">
        <LifeBuoy class="size-3.5" /> Support
      </UiDropdownMenuItem>
      <UiDropdownMenuSeparator />
      <UiDropdownMenuItem @select="mockAction('Sign out')" class="text-destructive focus:text-destructive">
        <LogOut class="size-3.5" /> Sign out
      </UiDropdownMenuItem>
    </UiDropdownMenuContent>
  </UiDropdownMenu>
</template>
