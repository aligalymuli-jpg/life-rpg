# LifeRPG

Геймификация жизни: задачи, дневник («Летопись»), финансы («Казна»), долгие цели и рейтинг друзей («Таверна»). PWA на React + Vite, данные в Firebase.

Боевой сайт: https://myherotracker-7afee.web.app (проект Firebase `myherotracker-7afee`, тариф Spark).

## Стек

- React 19, Vite 8, `vite-plugin-pwa` (установка на телефон, офлайн)
- Firebase Authentication (Google и email/пароль)
- Cloud Firestore с офлайн-кэшем (IndexedDB)
- framer-motion, recharts, react-calendar
- vitest (тесты), oxlint (линтер)

## Где что лежит

| Путь | Что там |
| --- | --- |
| `src/context/GameContext.jsx` | Вся игровая логика и синхронизация с Firestore |
| `src/pages/` | Экраны: Сегодня, Летопись, Казна, Цели, Профиль (+ Магазин, Таверна, Арена) |
| `src/utils/sync.js` | Сохранение по полям: устройства не затирают друг другу данные |
| `src/utils/entries.js` | Дневник и транзакции по месяцам |
| `src/utils/progression.js` | Опыт, уровни, серия дней, награды и честный Undo |
| `src/utils/finance.js` | Балансы счетов, копилки, итоги периода (в тиынах, без ошибок округления) |
| `src/utils/validation.js` | Лимиты длины текста и сумм |
| `src/utils/dates.js` | Ключ дня ДД.ММ.ГГГГ по местному времени |
| `tests/rules/` | Тесты правил Firestore (на эмуляторе) |
| `src/data/constants.js` | Столпы, сложности задач, достижения, магазин |
| `firestore.rules` | Правила доступа к базе |
| `scripts/make_icon.py` | Генератор пиксельной иконки: `python scripts/make_icon.py public` |
| `scripts/make_hero.py` | Пиксельный герой в профиле: `python scripts/make_hero.py src/assets/hero.png` |
| `functions/` | Утренние push-уведомления (нужен тариф Blaze, сейчас не задеплоено) |

## Данные в Firestore

```
users/{uid}                          профиль, задачи, цели, магазин, история, босс
users/{uid}/journal/{YYYY-MM}        { entries: { [id]: запись дневника } }
users/{uid}/transactions/{YYYY-MM}   { entries: { [id]: транзакция } }
leaderboard/{uid}                    имя, уровень, XP, золото — видно всем вошедшим
```

Личные данные читает и меняет только владелец. В рейтинг можно писать только в свою карточку.

## Первый запуск на новом компьютере

```bash
npm install
cp .env.example .env    # и заполнить значения из Firebase Console → Project settings
npm run dev
```

Без `.env` сборка остановится с понятной ошибкой: так нерабочая версия не уедет на сайт.

## Локальная проверка без реальных данных

Эмуляторы Firebase поднимают на компьютере свою пустую базу и вход. Нужна Java 21+.

```bash
npm run emulators    # в одном терминале
npm run dev:emu      # в другом; открыть http://localhost:5173
```

Аккаунты и данные эмулятора живут только до его остановки.

## Тесты и проверка

```bash
npm test             # модульные тесты (vitest): прогресс, финансы, валидация, синхронизация
npm run test:rules   # правила Firestore на эмуляторе (нужна Java 21+)
npm run lint         # oxlint
npm run build        # боевая сборка в dist/
```

## Деплой

Приложение в бете у друзей, так что сначала проверка на эмуляторах, потом деплой:

```bash
firebase login                                   # один раз на компьютере
npm run build
firebase deploy --only hosting,firestore:rules
```

Cloud Functions не деплоить: на тарифе Spark они не работают.

## Безопасность

- Секретов в коде нет: настройки Firebase лежат в `.env`, а он не попадает в git.
- Веб-ключ Firebase по своей природе публичный: его видно в браузере. Защищают его правила Firestore и ограничение по доменам (HTTP referrers) в Google Cloud Console. Разрешены должны быть только `myherotracker-7afee.web.app`, `myherotracker-7afee.firebaseapp.com` и `localhost`.
- Токены GitHub и пароли не хранить в репозитории.
