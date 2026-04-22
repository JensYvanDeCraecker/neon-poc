// v-spotlight: tracks the pointer relative to the element and writes its
// position to `--mx` / `--my` CSS custom properties. Pair with a
// <SpotlightGlow /> child (or any background using `at var(--mx) var(--my)`)
// to get a spotlight that follows the cursor.
//
// Registered universally so SSR's directive resolver finds it; the `mounted`
// and `unmounted` hooks only run client-side in practice.

type SpotlightEl = HTMLElement & { __spotlight?: (e: PointerEvent) => void }

export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.vueApp.directive('spotlight', {
    mounted(el: SpotlightEl) {
      const onMove = (e: PointerEvent) => {
        const rect = el.getBoundingClientRect()
        el.style.setProperty('--mx', `${e.clientX - rect.left}px`)
        el.style.setProperty('--my', `${e.clientY - rect.top}px`)
      }
      el.addEventListener('pointermove', onMove, { passive: true })
      el.__spotlight = onMove
    },
    unmounted(el: SpotlightEl) {
      if (el.__spotlight) {
        el.removeEventListener('pointermove', el.__spotlight)
        delete el.__spotlight
      }
    },
  })
})
