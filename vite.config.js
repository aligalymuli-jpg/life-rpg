import { defineConfig, loadEnv } from 'vite'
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

// Без .env боевая сборка получилась бы нерабочей — останавливаем её сразу.
const REQUIRED_ENV = ['VITE_FIREBASE_API_KEY', 'VITE_FIREBASE_PROJECT_ID', 'VITE_FIREBASE_APP_ID']

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd())
  const missing = REQUIRED_ENV.filter((key) => !env[key])
  if (command === 'build' && missing.length > 0) {
    throw new Error(
      `Нет настроек Firebase (${missing.join(', ')}). Скопируй .env.example в .env и заполни значения.`,
    )
  }

  return {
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
        orientation: 'portrait',
        start_url: '/',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: '/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ]
      }
    })
  ],
}
})
