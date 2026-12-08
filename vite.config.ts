/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// GitHub Pages serves the app from https://<user>.github.io/workout-tracker/
const base = '/workout-tracker/'

export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      // 'prompt': a new build waits for the user to tap Reload (src/ui/UpdatePrompt.tsx), so open
      // pages never lose their lazy-loaded chunks mid-session.
      registerType: 'prompt',
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2}'], cleanupOutdatedCaches: true },
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Iron — Workout Tracker',
        short_name: 'Iron',
        description: 'Log lifts fast, track progress, and train with friends.',
        start_url: base,
        scope: base,
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#0f0f13',
        theme_color: '#0f0f13',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
