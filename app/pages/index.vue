<script setup lang="ts">
definePageMeta({ layout: false })

const { list } = useOrgs()
const first = list.value[0]
if (first) {
  await navigateTo(`/orgs/${first.slug}/projects`, { redirectCode: 302 })
}
</script>

<template>
  <div class="grid min-h-screen place-items-center bg-background text-foreground">
    <div class="space-y-2 text-center">
      <BrandMark with-word class="inline-flex" />
      <p class="font-mono text-xs text-muted-foreground">no organizations — welcome screen TBD</p>
    </div>
  </div>
</template>
