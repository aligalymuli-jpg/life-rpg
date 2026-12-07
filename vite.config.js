import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'LifeRPG - Твоя жизнь',
        short_name: 'LifeRPG',
        description: 'Геймификация жизни, марафоны и трекер привычек',
        theme_color: '#080a0f',
        background_color: '#080a0f',
        display: 'standalone', // Именно эта команда убирает строку браузера!
        icons: [
          {
            src: '/icon.png', // Та самая иконка из папки public
            sizes: '192x192',
            type: 'image/png'
          },
          {
            src: '/icon.png',
            sizes: '512x512',
            type: 'image/png'
          }
        ]
      }
    })
  ],
})