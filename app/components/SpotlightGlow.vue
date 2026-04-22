<script setup lang="ts">
// Overlay that renders a radial gradient anchored to the pointer position
// exposed by the `v-spotlight` directive. Fades in when the parent has the
// `group` class and is hovered. Always `pointer-events-none` so it never
// steals clicks from the card underneath.

const props = withDefaults(
  defineProps<{
    /** Color family — primary (lime) or destructive (red). */
    tone?: 'primary' | 'destructive'
    /** Radius of the spotlight in px. Larger feels like ambient light, smaller like a torch. */
    radius?: number
    /** Peak alpha of the glow at the pointer. */
    alpha?: number
  }>(),
  { tone: 'primary', radius: 480, alpha: 0.16 },
)

const color = computed(() => {
  if (props.tone === 'destructive') return `oklch(0.65 0.22 25 / ${props.alpha})`
  return `oklch(0.87 0.22 130 / ${props.alpha})`
})
</script>

<template>
  <div
    class="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
    :style="`background: radial-gradient(${radius}px circle at var(--mx, 50%) var(--my, 0%), ${color}, transparent 40%)`"
    aria-hidden="true"
  />
</template>
