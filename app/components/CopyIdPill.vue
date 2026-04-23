<script setup lang="ts">
// Reusable ID-copy pill. Sits next to a resource name to give a glanceable
// truncated identifier and a one-click "copy full UUID" affordance.
//
// Visual: `abc12345…7890` followed by a copy/check icon, muted until hovered,
// flashes primary + <Check> icon for ~1.5 s on click. Tooltip shows the full
// value on hover and "Copied" when feedback is active.
//
// Used on the project and cluster detail heroes — the two peer detail pages
// share this exact chrome. Add more call sites as the detail-page family grows.

import { Copy, Check } from 'lucide-vue-next'
import { toast } from 'vue-sonner'

const props = defineProps<{
  /** The full identifier to copy. Always the complete value, never truncated. */
  value: string
  /** Prefix for the hover tooltip, e.g. "Copy project ID". The full value is appended. */
  label: string
}>()

const { copied, flash } = useCopyFeedback()

async function onClick() {
  try {
    await navigator.clipboard.writeText(props.value)
    flash()
  }
  catch {
    toast.error('Copy failed')
  }
}
</script>

<template>
  <Hint
    :label="copied ? 'Copied' : `${label} · ${value}`"
    :open="copied || undefined"
  >
    <button
      type="button"
      class="inline-flex items-center gap-1 rounded-md border border-transparent px-1.5 py-0.5 font-mono text-[0.7rem] transition-colors hover:border-border hover:bg-muted hover:text-foreground"
      :class="copied ? 'text-primary' : 'text-muted-foreground'"
      @click="onClick"
    >
      <span class="truncate max-w-[12rem]">{{ value.slice(0, 8) }}…{{ value.slice(-4) }}</span>
      <Check v-if="copied" class="size-3" />
      <Copy v-else class="size-3" />
    </button>
  </Hint>
</template>
