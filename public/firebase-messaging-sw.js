// Импортируем скрипты Firebase для фона
importScripts('https://www.gstatic.com/firebasejs/10.8.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.8.0/firebase-messaging-compat.js');

// СЮДА ВСТАВЬ СВОИ ДАННЫЕ ИЗ firebase.js!
firebase.initializeApp({
  apiKey: "AIzaSyBsBT8SJcWgcLlxIogZknYeAPMfZzJh2pw",
  authDomain: "myherotracker-7afee.firebaseapp.com",
  projectId: "myherotracker-7afee",
  storageBucket: "myherotracker-7afee.firebasestorage.app",
  messagingSenderId: "1098851955086",
  appId: "1:1098851955086:web:c48dd2e3acb63c13de34df",
  measurementId: "G-XHVRPS8NQ0"
});

const messaging = firebase.messaging();

// Ловим пуши, когда приложение в фоне
messaging.onBackgroundMessage((payload) => {
  console.log('Получено фоновое уведомление:', payload);
  
  const notificationTitle = payload.notification.title;
  const notificationOptions = {
    body: payload.notification.body,
    icon: '/logo512.png' // Твоя иконка игры
  };

  self.registration.showNotification(notificationTitle, notificationOptions);
});