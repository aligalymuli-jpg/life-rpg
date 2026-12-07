import { initializeApp } from "firebase/app";
import {
  getAuth,
  connectAuthEmulator,
  GoogleAuthProvider,
  browserPopupRedirectResolver,
} from "firebase/auth";
import {
  getFirestore,
  connectFirestoreEmulator,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from "firebase/firestore";

// Настройки проекта берутся только из .env (шаблон — .env.example).
// authDomain — родной домен firebaseapp.com (исключает ошибку 400 redirect_uri_mismatch).
const env = import.meta.env;
const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || "myherotracker-7afee.firebaseapp.com",
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
  measurementId: env.VITE_FIREBASE_MEASUREMENT_ID,
};

if (!firebaseConfig.apiKey || !firebaseConfig.projectId) {
  console.error(
    "LifeRPG: нет настроек Firebase. Скопируй .env.example в .env и заполни значения.",
  );
}

const app = initializeApp(firebaseConfig);

// Стандартный getAuth(app) автоматически включает IndexedDB/LocalStorage И browserPopupRedirectResolver!
export const auth = getAuth(app);
export const popupResolver = browserPopupRedirectResolver;

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

// Офлайн-кэш в IndexedDB: приложение открывается без сети, а изменения
// уходят на сервер, когда связь вернётся. Общий кэш для нескольких вкладок.
// Если браузер не даёт IndexedDB (приватный режим), работаем без кэша.
function createDb() {
  try {
    return initializeFirestore(app, {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
    });
  } catch (error) {
    console.warn("Офлайн-кэш Firestore недоступен:", error);
    return getFirestore(app);
  }
}

export const db = createDb();

// Локальные эмуляторы (npm run dev:emu): реальные данные игроков не затрагиваются.
if (import.meta.env.VITE_USE_EMULATORS === "true") {
  // Запросы идут на dev-сервер, а он проксирует их в эмуляторы (см. vite.config.js).
  const { hostname, port, protocol } = window.location;
  connectAuthEmulator(auth, `${protocol}//${hostname}:${port}`, {
    disableWarnings: true,
  });
  connectFirestoreEmulator(db, hostname, Number(port));
  console.info("LifeRPG: работаем на локальных эмуляторах Firebase");
}
