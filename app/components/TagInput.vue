<script setup lang="ts">
// Chip-style editor for free-form string tags.
//
// Typing + Enter / , / Space commits the current input as a chip.
// Backspace on an empty input pops the last chip.
// Click the × on any chip to remove it.
//
// Tags are normalized (trimmed, lowercased) and deduplicated; empty strings
// are skipped silently. Duplicates trigger a soft no-op rather than an error
// — the UX goal is "can't create bad data" not "teach the user".

import { X } from 'lucide-vue-next'

const modelValue = defineModel<string[]>({ required: true })

const props = withDefaults(defineProps<{
  placeholder?: string
  maxLength?: number
  maxTags?: number
}>(), {
  placeholder: 'Type and press Enter…',
  maxLength: 32,
  maxTags: 12,
})

const pending = ref('')

function normalize(raw: string): string {
  return raw.trim().toLowerCase().slice(0, props.maxLength)
}

function commit() {
  const tag = normalize(pending.value)
  pending.value = ''
  if (!tag) return
  if (modelValue.value.includes(tag)) return
  if (modelValue.value.length >= props.maxTags) return
  modelValue.value = [...modelValue.value, tag]
}

function remove(tag: string) {
  modelValue.value = modelValue.value.filter((t) => t !== tag)
}

function onBackspace(e: KeyboardEvent) {
  if (pending.value === '' && modelValue.value.length) {
    e.preventDefault()
    modelValue.value = modelValue.value.slice(0, -1)
  }
}
</script>

<template>
  <div
    class="flex min-h-9 flex-wrap items-center gap-1.5 rounded-lg border border-border bg-input/30 px-2 py-1.5 text-sm focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/50"
  >
    <span
      v-for="tag in modelValue"
      :key="tag"
      class="inline-flex items-center gap-1 rounded-md bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground"
    >
      {{ tag }}
      <button
        type="button"
        class="grid size-4 place-items-center rounded-sm text-muted-foreground transition-colors hover:bg-background hover:text-foreground"
        :aria-label="`Remove tag ${tag}`"
        @click="remove(tag)"
      >
        <X class="size-3" />
      </button>
    </span>
    <input
      v-model="pending"
      type="text"
      :placeholder="modelValue.length ? '' : placeholder"
      class="min-w-[120px] flex-1 bg-transparent outline-none placeholder:text-muted-foreground/60"
      @keydown.enter.prevent="commit"
      @keydown.,.prevent="commit"
      @keydown.space.prevent="commit"
      @keydown.backspace="onBackspace"
      @blur="commit"
    >
  </div>
</template>
