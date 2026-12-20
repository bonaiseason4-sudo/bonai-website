import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [react(), VitePWA({
    // Let a new version wait until all tabs close; never interrupt a child's form.
    registerType: 'prompt',
    includeAssets: ['favicon.png', 'icons/*.png'],
    manifest: {
      id: '/',
      name: 'بنيّ | نتعلّم ديننا بمحبة',
      short_name: 'بنيّ',
      description: 'دروس ورحلات تعليمية مبسطة، قريبة منك في كل يوم.',
      lang: 'ar',
      dir: 'rtl',
      start_url: '/',
      scope: '/',
      display: 'standalone',
      background_color: '#fbf8ef',
      theme_color: '#f7f0df',
      icons: [
        { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
        { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    },
    workbox: {
      globPatterns: ['assets/**/*.{js,css,png,jpg,svg,woff2}', 'index.html', 'registerSW.js'],
      navigateFallback: '/index.html',
      navigateFallbackDenylist: [/^\/api(?:\/|$)/],
      cleanupOutdatedCaches: true,
      // Only the app shell is precached. No API data, videos or offline writes.
      runtimeCaching: [],
    },
  })],
})
