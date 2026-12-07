import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// В режиме эмуляторов (npm run dev:emu) запросы к Firebase идут через сам dev-сервер:
// так тестовая версия работает с одного адреса, в том числе с телефона в той же сети.
const emulatorProxy = {
  '/google.firestore.v1.Firestore': { target: 'http://127.0.0.1:8080', ws: true },
  '/identitytoolkit.googleapis.com': 'http://127.0.0.1:9099',
  '/securetoken.googleapis.com': 'http://127.0.0.1:9099',
  '/emulator': 'http://127.0.0.1:9099',
  '/v1/projects': 'http://127.0.0.1:8080',
}

export default defineConfig(({ mode }) => ({
  server: mode === 'emulator' ? { proxy: emulatorProxy } : undefined,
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
}))
