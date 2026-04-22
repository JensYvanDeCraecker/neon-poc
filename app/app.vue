<template>
  <UiTooltipProvider :delay-duration="400" :skip-delay-duration="200">
    <div>
      <NuxtLayout>
        <NuxtPage />
      </NuxtLayout>
      <UiToaster position="top-right" />
    </div>
  </UiTooltipProvider>
</template>
