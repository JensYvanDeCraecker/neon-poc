import tailwindcss from '@tailwindcss/vite'

export default defineNuxtConfig({
  css: ['~/assets/css/tailwind.css'],
  compatibilityDate: '2025-01-01',
  vite: {
    plugins: [tailwindcss()],
  },
  modules: ['shadcn-nuxt'],
  app: {
    head: {
      htmlAttrs: { class: 'dark' },
      title: 'neon-poc · control panel',
      meta: [
        { name: 'description', content: 'Neon-inspired Postgres control panel prototype' },
      ],
    },
  },
  shadcn: {
    prefix: 'Ui',
    componentDir: '@/components/ui',
  },
})