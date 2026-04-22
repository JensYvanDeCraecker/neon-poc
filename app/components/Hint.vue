<script setup lang="ts">
// Ergonomic wrapper around shadcn-vue's Tooltip primitives. Lets a call site
// describe the trigger in its default slot and pass the tooltip label as a
// prop — three-line tooltips become one-line wrappers.
//
// Usage:
//   <Hint label="Copy DSN">
//     <button><Copy /></button>
//   </Hint>
//
// `asChild` is on by default so the trigger adopts the child element instead
// of wrapping it in an extra <button>. Pass `:as-child="false"` if the child
// isn't a focusable element (e.g., a <span>).

withDefaults(defineProps<{
  label: string
  side?: 'top' | 'right' | 'bottom' | 'left'
  sideOffset?: number
  asChild?: boolean
  /**
   * Force the tooltip open regardless of hover state. Pass `undefined` (the
   * default) to use hover-based behavior. Useful for click-feedback patterns:
   * set to `true` briefly after an action, then back to `undefined`.
   */
  open?: boolean
}>(), {
  side: 'top',
  sideOffset: 6,
  asChild: true,
})
</script>

<template>
  <UiTooltip :open="open">
    <UiTooltipTrigger :as-child="asChild">
      <slot />
    </UiTooltipTrigger>
    <UiTooltipContent :side="side" :side-offset="sideOffset">
      {{ label }}
    </UiTooltipContent>
  </UiTooltip>
</template>
