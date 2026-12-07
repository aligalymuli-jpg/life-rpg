import { initializeApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  browserPopupRedirectResolver,
} from "firebase/auth";
import { getFirestore } from "firebase/firestore";

// Строгая конфигурация с родным доменом firebaseapp.com (исключает ошибку 400 redirect_uri_mismatch)
const firebaseConfig = {
  apiKey:
    import.meta.env.VITE_FIREBASE_API_KEY ||
    "AIzaSyBsBT8SJcWgcLlxIogZknYeAPMfZzJh2pw",
  authDomain: "myherotracker-7afee.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "myherotracker-7afee",
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ||
    "myherotracker-7afee.firebasestorage.app",
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "1098851955086",
  appId:
    import.meta.env.VITE_FIREBASE_APP_ID ||
    "1:1098851955086:web:c48dd2e3acb63c13de34df",
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || "G-XHVRPS8NQ0",
};

const app = initializeApp(firebaseConfig);

// Стандартный getAuth(app) автоматически включает IndexedDB/LocalStorage И browserPopupRedirectResolver!
export const auth = getAuth(app);
export const popupResolver = browserPopupRedirectResolver;

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

export const db = getFirestore(app);
