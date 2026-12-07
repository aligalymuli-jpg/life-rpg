import { onSchedule } from "firebase-functions/v2/scheduler";
import * as admin from "firebase-admin";

// Инициализируем админ-панель
admin.initializeApp();

const MOTIVATION_QUOTES = [
  "Дисциплина — это решение делать то, чего не хочется, чтобы достичь того, чего хочется! ⚔️",
  "Босс Прокрастинации восстановил силы за ночь. Пора нанести ответный удар! 🐉",
  "Маленькие шаги каждый день ведут к великим целям. Закрой хотя бы одну задачу сегодня! 🎯",
  "Твой будущий 'Я' скажет тебе спасибо за то, что ты не сдался сегодня. В бой! 🔥",
  "Помни о своей глобальной финансовой цели! Каждый выполненный шаг приближает тебя к ней! 🏦",
  "Легендами не рождаются, ими становятся через ежедневный труд. Проснись, Герой! 🧙‍♂️"
];

export const sendMorningMotivation = onSchedule({
  schedule: "0 9 * * *",
  timeZone: "Asia/Almaty", 
  memory: "256MiB"
}, async (event) => {
  const db = admin.firestore();
  
  try {
    const usersSnapshot = await db.collection("users").get();
    const tokens: string[] = []; // Указываем тип для TypeScript

    usersSnapshot.forEach((doc) => {
      const data = doc.data();
      if (data.fcmToken) {
        tokens.push(data.fcmToken);
      }
    });

    if (tokens.length === 0) {
      console.log("Нет зарегистрированных устройств для отправки пушей.");
      return;
    }

    const randomQuote = MOTIVATION_QUOTES[Math.floor(Math.random() * MOTIVATION_QUOTES.length)];

    const message = {
      notification: {
        title: "⚔️ Время качаться, Герой!",
        body: randomQuote
      },
      tokens: tokens
    };

    const response = await admin.messaging().sendEachForMulticast(message);
    console.log(`Успешно отправлено пушей: ${response.successCount}. Ошибок: ${response.failureCount}`);

  } catch (error) {
    console.error("Критическая ошибка при рассылке пушей:", error);
  }
});