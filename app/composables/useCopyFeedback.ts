// Local click-feedback state for copy-to-clipboard buttons.
//
//  const { copied, flash } = useCopyFeedback()
//
// After writing to the clipboard, call `flash()`. The ref flips to `true` for
// ~1.5 s and then back to `false`. Bind `copied` to:
//   - the surrounding <Hint>'s `:open` prop so the tooltip force-opens with a
//     confirmation label, then releases back to hover behavior.
//   - the icon render (swap <Copy> for <Check>) for an at-a-glance confirm.
//
// Each call returns its own isolated state, so pages with multiple copy
// buttons (DSN + psql + cluster ID, etc.) can keep them independent.

export function useCopyFeedback(durationMs = 1500) {
  const copied = ref(false)
  let timer: ReturnType<typeof setTimeout> | undefined

  function flash() {
    copied.value = true
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => { copied.value = false }, durationMs)
  }

  onBeforeUnmount(() => {
    if (timer) clearTimeout(timer)
  })

  return { copied, flash }
}
