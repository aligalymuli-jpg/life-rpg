import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  FieldPath,
  getDocs,
  onSnapshot,
  runTransaction,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { db, auth } from "../firebase";
import { deleteUser, signOut } from "firebase/auth";
import { isFriendCode, MAX_FRIENDS, normalizePrefs } from "../utils/prefs";
import { playSound } from "../utils/sounds";
import { TASK_DIFFICULTIES } from "../data/constants";
import { useLocalStorage } from "../hooks/useLocalStorage";
import {
  applyReward,
  previewXp,
  rateDay,
  revertReward,
} from "../utils/progression";
import { dayKey, dayKeyOfIso } from "../utils/dates";
import {
  cleanDays,
  isScheduledOn,
  parseDayKey,
  REPEAT_MODES,
  resetForNewDay,
} from "../utils/schedule";
import {
  LIMITS,
  cleanIcon,
  cleanInt,
  cleanMoney,
  cleanText,
} from "../utils/validation";
import {
  CURRENCIES,
  FALLBACK_ACCOUNT,
  MAX_ACCOUNTS,
  cleanAccounts,
  cleanBudgets,
  computeBalances,
  normalizeFinanceSettings,
} from "../utils/finance";
import {
  SYNC_FIELDS,
  stableStringify,
  diffForSave,
  diffIncoming,
} from "../utils/sync";
import {
  ENTRY_COLLECTIONS,
  flattenMonthDocs,
  groupByMonth,
  mergeEntries,
  monthKey,
  sanitizeEntry,
} from "../utils/entries";

export const GameContext = createContext();

export const DAILY_REWARD_CAP = 6;
export const toMoney = (val) => Math.round((Number(val) || 0) * 100) / 100;
// Уникальный числовой id: метка времени в микросекундах + случайный хвост.
// Date.now() сам по себе совпадал при двойном тапе, и запись затирала соседнюю.
let lastIdBase = 0;
const makeId = () => {
  const base = Date.now() * 1000 + Math.floor(Math.random() * 1000);
  lastIdBase = Math.max(base, lastIdBase + 1);
  return lastIdBase;
};
const clamp = (val, min = 0, max = 100) =>
  Math.min(max, Math.max(min, Math.round(Number(val) || 0)));

const DEFAULT_BOSS = {
  name: "Индекс сопротивления",
  level: 1,
  hp: 100,
  maxHp: 100,
};

const DEFAULT_TUTORIALS = {
  dashboard: true,
  tasks: true,
  journal: true,
  finance: true,
  skills: true,
  shop: true,
};

// Приводит профиль героя к актуальному формату (мягкая миграция старых аккаунтов).
const normalizeUser = (rawUser) => {
  const todayStr = dayKey();
  if (!rawUser) {
    return {
      level: 1,
      hp: 85,
      maxHp: 100,
      xp: 0,
      maxXp: 100,
      gold: 0,
      totalTasks: 0,
      streak: 0,
      graceUsedDate: null,
      lastActiveDate: null,
      lastResetDate: todayStr,
      dailyRewardedCount: 0,
      lastRecoveryDate: null,
      stats: { str: 1, int: 1, end: 1, cha: 1 },
      pillars: { physical: 60, mental: 60, energy: 85 },
    };
  }

  const legacyStats = rawUser.stats || { str: 1, int: 1, end: 1, cha: 1 };
  // Мягкая миграция старых аккаунтов на 3 Столпа
  const pillars = {
    physical: clamp(
      rawUser.pillars?.physical ?? 50 + (legacyStats.str || 1) * 3,
    ),
    mental: clamp(rawUser.pillars?.mental ?? 50 + (legacyStats.int || 1) * 3),
    energy: clamp(rawUser.pillars?.energy ?? rawUser.hp ?? 80),
  };

  return {
    level: rawUser.level || 1,
    hp: pillars.energy,
    maxHp: 100,
    xp: rawUser.xp || 0,
    maxXp: rawUser.maxXp || 100,
    gold: toMoney(rawUser.gold || 0),
    totalTasks: rawUser.totalTasks || 0,
    streak: rawUser.streak || 0,
    graceUsedDate: rawUser.graceUsedDate || null,
    lastActiveDate: rawUser.lastActiveDate || null,
    lastResetDate: rawUser.lastResetDate || todayStr,
    dailyRewardedCount: rawUser.dailyRewardedCount || 0,
    lastRecoveryDate: rawUser.lastRecoveryDate || null,
    stats: legacyStats,
    pillars,
  };
};

// Значение поля документа с подстановкой значений по умолчанию.
const normalizeField = (field, value) => {
  switch (field) {
    case "user":
      return normalizeUser(value);
    case "skills":
      return value || [];
    case "shopItems":
      return value || [];
    case "boss":
      return value || DEFAULT_BOSS;
    case "tutorials":
      return value || DEFAULT_TUTORIALS;
    case "history":
      return value || {};
    case "financeSettings":
      return normalizeFinanceSettings(value);
    case "prefs":
      return normalizePrefs(value);
    case "fcmToken":
      return value || "";
    default:
      return value || [];
  }
};

export const GameProvider = ({ children, uid }) => {
  const [user, setUser] = useState(null);
  const [habits, setHabits] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [skills, setSkills] = useState([]);
  const [shopItems, setShopItems] = useState([]);
  const [history, setHistory] = useState({});
  const [boss, setBoss] = useState(null);
  // Дневник и транзакции живут в помесячных документах (см. utils/entries.js).
  const [monthEntries, setMonthEntries] = useState({
    journal: [],
    transactions: [],
  });
  // Старые записи, ещё лежащие в главном документе (до переноса по месяцам).
  const [legacyEntries, setLegacyEntries] = useState({
    journal: [],
    transactions: [],
  });
  const [hiddenLegacyIds, setHiddenLegacyIds] = useState(() => new Set());
  const journal = useMemo(
    () =>
      mergeEntries(
        monthEntries.journal,
        legacyEntries.journal,
        hiddenLegacyIds,
      ),
    [monthEntries.journal, legacyEntries.journal, hiddenLegacyIds],
  );
  const transactions = useMemo(
    () =>
      mergeEntries(
        monthEntries.transactions,
        legacyEntries.transactions,
        hiddenLegacyIds,
      ),
    [monthEntries.transactions, legacyEntries.transactions, hiddenLegacyIds],
  );
  const migratingRef = useRef(false);
  const [tutorials, setTutorials] = useState({});
  const [financialGoals, setFinancialGoals] = useState([]);
  const [financeSettings, setFinanceSettings] = useState(() =>
    normalizeFinanceSettings(null),
  );
  const [prefs, setPrefs] = useState(() => normalizePrefs(null));
  // «С возвращением»: сколько дней пользователь не открывал приложение.
  const [welcomeBack, setWelcomeBack] = useState(null);
  const deletingRef = useRef(false);
  useEffect(() => {
    deletingRef.current = false;
  }, [uid]);
  const [fcmToken, setFcmToken] = useState("");

  const [loadingCloud, setLoadingCloud] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [waitingForServer, setWaitingForServer] = useState(false);
  // Запись в облако разрешена только после свежих данных с сервера (или офлайн-таймаута).
  const [canWrite, setCanWrite] = useState(false);
  const lastSyncedRef = useRef({});
  const lastLeaderboardRef = useRef("");
  const serverSyncedRef = useRef(false);
  const saveNowRef = useRef(() => {});
  const [showLevelModal, setShowLevelModal] = useState(false);
  const [theme, setTheme] = useLocalStorage("rpg_theme", "dark");

  // Свежие значения состояния для таймеров и обработчиков (без устаревших замыканий).
  const latestRef = useRef({});
  latestRef.current = { user, habits, skills, boss, financialGoals };

  // Всплывающие уведомления вместо alert(): не блокируют экран и не ломают PWA.
  const [toasts, setToasts] = useState([]);
  const toastTimersRef = useRef(new Set());
  const notify = useCallback((text, tone = "info") => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
    const timer = setTimeout(() => {
      toastTimersRef.current.delete(timer);
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
    toastTimersRef.current.add(timer);
  }, []);
  const dismissToast = useCallback(
    (id) => setToasts((prev) => prev.filter((t) => t.id !== id)),
    [],
  );
  useEffect(() => {
    const timers = toastTimersRef.current;
    return () => timers.forEach(clearTimeout);
  }, []);

  // Новый уровень: звук и окно поздравления. Срабатывает только на рост уровня
  // после загрузки (в т.ч. если уровень поднялся на другом устройстве).
  const prevLevelRef = useRef(null);
  useEffect(() => {
    const level = user?.level;
    if (level == null) return;
    if (prevLevelRef.current != null && level > prevLevelRef.current) {
      playSound("levelup");
      setShowLevelModal(true);
    }
    prevLevelRef.current = level;
  }, [user?.level]);

  const toggleTheme = () => {
    playSound("coin");
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  };

  // === 1. ЗАГРУЗКА, МИГРАЦИЯ И ЖИВАЯ СИНХРОНИЗАЦИЯ ДАННЫХ ===
  // Слушаем документ игрока в реальном времени: изменения с другого устройства
  // (телефон / ноутбук) сразу появляются здесь, и устаревшая копия их не затрёт.
  // Сеттеры useState стабильны, поэтому объект создаём один раз.
  const setters = useMemo(
    () => ({
      user: setUser,
      habits: setHabits,
      inventory: setInventory,
      skills: setSkills,
      shopItems: setShopItems,
      history: setHistory,
      boss: setBoss,
      tutorials: setTutorials,
      financialGoals: setFinancialGoals,
      financeSettings: setFinanceSettings,
      prefs: setPrefs,
      fcmToken: setFcmToken,
    }),
    [],
  );

  useEffect(() => {
    if (!uid) return;
    lastSyncedRef.current = {};
    lastLeaderboardRef.current = "";
    serverSyncedRef.current = false;
    let loaded = false;
    setCanWrite(false);
    setLoadingCloud(true);
    setLoadError("");
    setWaitingForServer(false);

    const applyFields = (data, fieldFingerprints) => {
      for (const field of Object.keys(fieldFingerprints)) {
        const setter = setters[field];
        if (setter) setter(normalizeField(field, data[field]));
        lastSyncedRef.current[field] = fieldFingerprints[field];
      }
    };

    const unsubscribe = onSnapshot(
      doc(db, "users", uid),
      (docSnap) => {
        const fromServer = !docSnap.metadata.fromCache;

        if (!docSnap.exists()) {
          // Кэш пуст, а сервер недоступен: НЕ создаём нового героя,
          // иначе пустой профиль перезапишет настоящие данные при появлении сети.
          if (!fromServer) {
            if (!loaded) setWaitingForServer(true);
            return;
          }
          if (!loaded) {
            // Сервер подтвердил: это действительно новый игрок.
            for (const field of Object.keys(setters)) {
              setters[field](normalizeField(field, undefined));
            }
            loaded = true;
            serverSyncedRef.current = true;
            setCanWrite(true);
            setWaitingForServer(false);
            setLoadingCloud(false);
          }
          return;
        }

        const data = docSnap.data();
        setLegacyEntries({
          journal: Array.isArray(data.journal) ? data.journal : [],
          transactions: Array.isArray(data.transactions)
            ? data.transactions
            : [],
        });
        if (!loaded) {
          // Первая загрузка: применяем всё и запоминаем отпечатки полей.
          const all = {};
          for (const field of SYNC_FIELDS) {
            all[field] = stableStringify(data[field]);
          }
          for (const field of Object.keys(setters)) {
            setters[field](normalizeField(field, data[field]));
          }
          lastSyncedRef.current = all;
          loaded = true;
          setWaitingForServer(false);
          setLoadingCloud(false);
        } else {
          // Дальше применяем только поля, реально изменённые на другом устройстве.
          applyFields(data, diffIncoming(data, lastSyncedRef.current));
        }

        if (fromServer && !serverSyncedRef.current) {
          serverSyncedRef.current = true;
          setCanWrite(true);
        }
      },
      (error) => {
        console.error("Ошибка загрузки данных:", error);
        if (!loaded) {
          setLoadError(
            error?.code === "permission-denied"
              ? "Нет доступа к данным профиля. Попробуйте выйти и войти снова."
              : "Не удалось загрузить данные. Проверьте интернет и попробуйте ещё раз.",
          );
          setLoadingCloud(false);
        }
      },
    );

    // Если сервер так и не ответил (офлайн), через несколько секунд разрешаем
    // работать с данными из кэша: изменения уйдут на сервер, когда появится сеть.
    const offlineTimer = setTimeout(() => {
      if (loaded) setCanWrite(true);
    }, 5000);

    return () => {
      unsubscribe();
      clearTimeout(offlineTimer);
    };
  }, [uid, setters]);

  // === 1б. ДНЕВНИК И ТРАНЗАКЦИИ ПО МЕСЯЦАМ ===
  useEffect(() => {
    if (!uid) return;
    setMonthEntries({ journal: [], transactions: [] });
    const unsubscribers = ENTRY_COLLECTIONS.map((name) =>
      onSnapshot(
        collection(db, "users", uid, name),
        (snap) => {
          const list = flattenMonthDocs(snap.docs.map((d) => d.data()));
          setMonthEntries((prev) => ({ ...prev, [name]: list }));
        },
        (error) => console.error(`Ошибка загрузки (${name}):`, error),
      ),
    );
    return () => unsubscribers.forEach((unsub) => unsub());
  }, [uid]);

  // Однократный перенос старых записей из главного документа в помесячные.
  // Одна атомарная транзакция: либо всё перенесено и удалено из профиля, либо ничего.
  const hasLegacy =
    legacyEntries.journal.length > 0 || legacyEntries.transactions.length > 0;
  useEffect(() => {
    if (!uid || !canWrite || !hasLegacy || migratingRef.current) return;
    migratingRef.current = true;
    const userRef = doc(db, "users", uid);
    runTransaction(db, async (tx) => {
      const snap = await tx.get(userRef);
      if (!snap.exists()) return;
      const data = snap.data();
      const writes = [];
      for (const name of ENTRY_COLLECTIONS) {
        const groups = groupByMonth(data[name]);
        for (const month of Object.keys(groups)) {
          writes.push([doc(db, "users", uid, name, month), groups[month]]);
        }
      }
      // Сначала все чтения: существующие месячные документы, чтобы не затереть их.
      const existing = await Promise.all(writes.map(([ref]) => tx.get(ref)));
      writes.forEach(([ref, entries], i) => {
        const current = existing[i].exists()
          ? existing[i].data().entries || {}
          : {};
        tx.set(ref, { entries: { ...entries, ...current } });
      });
      tx.update(userRef, {
        journal: deleteField(),
        transactions: deleteField(),
      });
    })
      .then(() => console.info("LifeRPG: записи перенесены по месяцам"))
      .catch((error) => console.error("Ошибка переноса записей:", error))
      .finally(() => {
        migratingRef.current = false;
      });
  }, [uid, canWrite, hasLegacy]);

  const putEntry = (name, entry) => {
    const clean = sanitizeEntry(entry);
    setDoc(
      doc(db, "users", uid, name, monthKey(clean)),
      { entries: { [String(clean.id)]: clean } },
      { merge: true },
    ).catch((error) => {
      console.error(`Ошибка сохранения (${name}):`, error?.code || error);
      notify(
        "Запись не сохранилась в облаке. Проверь вход и попробуй ещё раз.",
        "error",
      );
    });
  };

  const removeEntry = (name, id, list) => {
    const entry = list.find((e) => e.id === id);
    if (!entry) return;
    const key = String(id);
    if (legacyEntries[name].some((e) => String(e.id) === key)) {
      setHiddenLegacyIds((prev) => new Set(prev).add(key));
    }
    updateDoc(
      doc(db, "users", uid, name, monthKey(entry)),
      new FieldPath("entries", key),
      deleteField(),
    ).catch((error) => {
      if (error?.code !== "not-found") {
        console.error(`Ошибка удаления (${name}):`, error?.code || error);
        notify("Не получилось удалить запись в облаке.", "error");
      }
    });
  };

  const hasUser = Boolean(user);
  // === 2. АВТО-СБРОС ДНЯ В ПОЛНОЧЬ И ПРОВЕРКА СЕРИИ (БЕЗ ТОКСИЧНОГО ОБНУЛЕНИЯ) ===
  useEffect(() => {
    // Ждём свежих данных с сервера: иначе сброс дня по устаревшему кэшу
    // мог бы стереть задачи, отмеченные сегодня на другом устройстве.
    if (loadingCloud || !hasUser || !canWrite) return;

    const checkNewDay = () => {
      const todayStr = dayKey();
      const lastReset = latestRef.current.user?.lastResetDate || todayStr;

      if (lastReset !== todayStr) {
        const lastDate = parseDayKey(lastReset);
        const todayDate = parseDayKey(todayStr);
        if (lastDate && todayDate) {
          const away = Math.round((todayDate - lastDate) / 86400000);
          if (away >= 3) setWelcomeBack({ days: away });
        }
        // Оценку дня считаем по свежим задачам до сброса (не внутри setState:
        // функции-обновители React может вызвать дважды).
        // В оценку дня идут только задачи, запланированные на тот день.
        const ratedDate = parseDayKey(lastReset);
        const dayResult = rateDay(
          ratedDate
            ? latestRef.current.habits.filter((h) =>
                isScheduledOn(h, ratedDate),
              )
            : latestRef.current.habits,
        );
        if (dayResult) {
          setHistory((prevHistory) => ({
            ...prevHistory,
            [lastReset]: dayResult,
          }));
        }
        // Выполненные разовые задачи уходят, остальные снова не отмечены.
        setHabits((prevHabits) => resetForNewDay(prevHabits));

        // Мягкое восстановление энергии во сне (+10) и сброс дневного лимита наград
        setUser((prev) => {
          const newEnergy = clamp((prev.pillars?.energy ?? prev.hp ?? 75) + 10);
          return {
            ...prev,
            lastResetDate: todayStr,
            dailyRewardedCount: 0,
            hp: newEnergy,
            pillars: {
              ...(prev.pillars || { physical: 60, mental: 60, energy: 80 }),
              energy: newEnergy,
            },
          };
        });
      }
    };

    checkNewDay();
    const midnightTimer = setInterval(checkNewDay, 60000);
    return () => clearInterval(midnightTimer);
  }, [loadingCloud, canWrite, hasUser, user?.lastResetDate]);

  // === 3. СОХРАНЕНИЕ ТОЛЬКО ИЗМЕНЁННЫХ ПОЛЕЙ (DEBOUNCE 1 СЕК) ===
  // Сохраняем не весь документ, а только поля, которые изменились на ЭТОМ устройстве.
  saveNowRef.current = () => {
    if (loadingCloud || !user || !uid || !canWrite || deletingRef.current)
      return;

    // В публичный рейтинг уходит только имя (без почты): displayName,
    // ник из регистрации или нейтральное «Герой».
    const playerName =
      cleanText(
        auth.currentUser?.displayName ||
          localStorage.getItem("rpg_custom_name") ||
          "Герой",
        LIMITS.name,
      ) || "Герой";
    const playerEmail = auth.currentUser?.email || "Без почты";

    const { changes, snapshot } = diffForSave(
      {
        playerName,
        playerEmail,
        fcmToken,
        user,
        habits,
        inventory,
        skills,
        shopItems,
        history,
        boss,
        tutorials,
        financialGoals,
        financeSettings,
        prefs,
      },
      lastSyncedRef.current,
    );

    if (Object.keys(changes).length > 0) {
      const previous = {};
      for (const field of Object.keys(snapshot)) {
        previous[field] = lastSyncedRef.current[field];
        lastSyncedRef.current[field] = snapshot[field];
      }
      setDoc(doc(db, "users", uid), changes, { merge: true }).catch((error) => {
        console.error("Ошибка синхронизации с облаком:", error);
        // Откатываем отпечатки, чтобы следующее сохранение повторило попытку.
        for (const field of Object.keys(previous)) {
          if (lastSyncedRef.current[field] === snapshot[field]) {
            lastSyncedRef.current[field] = previous[field];
          }
        }
      });
    }

    const leaderboardEntry = {
      name: playerName,
      level: Number(user.level) || 1,
      xp: Number(user.xp) || 0,
      gold: toMoney(user.gold || 0),
    };
    const lbFingerprint = stableStringify(leaderboardEntry);
    if (lbFingerprint !== lastLeaderboardRef.current) {
      lastLeaderboardRef.current = lbFingerprint;
      setDoc(
        doc(db, "leaderboard", uid),
        { ...leaderboardEntry, updatedAt: new Date().toISOString() },
        { merge: true },
      ).catch((error) => {
        console.error("Ошибка обновления рейтинга:", error);
        lastLeaderboardRef.current = "";
      });
    }
  };

  useEffect(() => {
    if (loadingCloud || !user || !uid || !canWrite) return;
    const saveTimer = setTimeout(() => saveNowRef.current(), 1000);
    return () => clearTimeout(saveTimer);
  }, [
    user,
    habits,
    inventory,
    skills,
    shopItems,
    history,
    boss,
    tutorials,
    financialGoals,
    financeSettings,
    prefs,
    fcmToken,
    uid,
    loadingCloud,
    canWrite,
  ]);

  // Приложение сворачивают или закрывают — сохраняем сразу, не дожидаясь таймера.
  useEffect(() => {
    const flush = () => saveNowRef.current();
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flush();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", flush);
    };
  }, []);

  // === 4. ЯДРО ПРОГРЕССА И АНТИ-ЧИТ МЕХАНИКИ ===
  const dismissTutorial = (pageId) => {
    playSound("coin");
    setTutorials((prev) => ({ ...prev, [pageId]: false }));
  };

  // Начисление наград с учетом устойчивой серии (Grace Day), столпов и дополнительных статов.
  // Расчёт — чистая функция applyReward (utils/progression.js); звук нового уровня
  // и окно поздравления включает эффект на user.level, а не обновитель состояния.
  const giveReward = (
    baseXp,
    goldAmount,
    pillarDeltas = {},
    extraUpdates = {},
  ) => {
    if (baseXp > 0 || goldAmount > 0) playSound("coin");
    setUser(
      (prev) =>
        applyReward(prev, {
          baseXp,
          gold: goldAmount,
          pillarDeltas,
          extra: extraUpdates,
        }).user,
    );
  };

  // Выполнение ИЛИ отмена выполнения задачи (Честный Undo против накрутки)
  const completeHabit = (id) => {
    const habit = habits.find((h) => h.id === id);
    if (!habit) return;

    // 1. Если задача уже выполнена — делаем честный UNDO (возврат наград, включая уровень)
    if (habit.isCompleted) {
      const snap = habit.lastReward || {
        xp: 0,
        gold: 0,
        pillar: "physical",
        pillarDelta: 0,
        bossDmg: 0,
        countedInCap: false,
      };

      setHabits((prev) =>
        prev.map((h) =>
          h.id === id ? { ...h, isCompleted: false, lastReward: null } : h,
        ),
      );
      setUser((prev) => revertReward(prev, snap, habit.stat || "str"));

      if (snap.bossDmg > 0) {
        setBoss((prev) =>
          prev
            ? { ...prev, hp: Math.min(prev.maxHp, prev.hp + snap.bossDmg) }
            : prev,
        );
      }
      return;
    }

    // 2. Выполнение активной задачи
    const diffConfig =
      TASK_DIFFICULTIES.find((d) => d.id === habit.difficulty) ||
      TASK_DIFFICULTIES[1];
    const targetPillar =
      habit.pillar ||
      (habit.stat === "int"
        ? "mental"
        : habit.stat === "end"
          ? "energy"
          : "physical");

    const currentRewarded = user?.dailyRewardedCount || 0;
    const withinCap = currentRewarded < DAILY_REWARD_CAP;
    const baseXp = withinCap ? diffConfig.xp : 0;
    // Снимок считаем той же функцией, что и начисление (с учётом роста серии),
    // поэтому Undo снимает ровно столько опыта, сколько было начислено.
    const earnedXp = previewXp(user, baseXp);
    const earnedGold = withinCap ? diffConfig.gold : 0;
    const pillarDelta = withinCap ? diffConfig.pillarDelta : 1;
    const bossDmg = withinCap ? diffConfig.bossDmg : 5;

    const rewardSnapshot = {
      xp: earnedXp,
      gold: earnedGold,
      pillar: targetPillar,
      pillarDelta,
      bossDmg,
      countedInCap: withinCap,
    };

    setHabits((prev) =>
      prev.map((h) =>
        h.id === id
          ? { ...h, isCompleted: true, lastReward: rewardSnapshot }
          : h,
      ),
    );

    playSound("hit");

    giveReward(
      baseXp,
      earnedGold,
      { [targetPillar]: pillarDelta },
      {
        legacyStatKey: habit.stat || "str",
        totalTasksDelta: 1,
        dailyRewardedDelta: withinCap ? 1 : 0,
      },
    );

    // Удар по «боссу». Решение о победе — по текущему состоянию, вне обновителя.
    const currentBoss = latestRef.current.boss;
    const defeated = currentBoss && currentBoss.hp - bossDmg <= 0;
    setBoss((prev) => {
      if (!prev) return prev;
      if (prev.hp - bossDmg <= 0) {
        return {
          ...prev,
          level: prev.level + 1,
          maxHp: prev.maxHp + 50,
          hp: prev.maxHp + 50,
          name: `Индекс сопротивления Ур.${prev.level + 1}`,
        };
      }
      return { ...prev, hp: prev.hp - bossDmg };
    });
    if (defeated) {
      giveReward(150, 80, { energy: 5 });
      notify(
        "Рубеж сопротивления пройден! Бонус дисциплины: +150 XP и +80 золота.",
        "success",
      );
    }
  };

  // Расписание задачи: каждый день, по дням недели или разово.
  const cleanSchedule = (schedule = {}) => {
    const repeat = REPEAT_MODES.includes(schedule.repeat)
      ? schedule.repeat
      : "daily";
    const days = repeat === "weekdays" ? cleanDays(schedule.days) : [];
    // Дни не выбраны — значит каждый день.
    return repeat === "weekdays" && days.length === 0
      ? { repeat: "daily", days: [] }
      : { repeat, days };
  };

  const pillarAndStat = (statOrPillar) => {
    const isPillar = ["physical", "mental", "energy"].includes(statOrPillar);
    const pillar = isPillar
      ? statOrPillar
      : statOrPillar === "int"
        ? "mental"
        : statOrPillar === "end"
          ? "energy"
          : "physical";
    const stat = isPillar
      ? pillar === "mental"
        ? "int"
        : pillar === "energy"
          ? "end"
          : "str"
      : statOrPillar;
    return { pillar, stat };
  };

  const validDifficulty = (difficulty) =>
    TASK_DIFFICULTIES.some((d) => d.id === difficulty)
      ? difficulty
      : TASK_DIFFICULTIES[1].id;

  const addHabit = (
    title,
    statOrPillar = "physical",
    difficulty = "focus",
    schedule = {},
  ) => {
    const cleanTitle = cleanText(title, LIMITS.title);
    if (!cleanTitle) return false;
    const { pillar, stat } = pillarAndStat(statOrPillar);

    setHabits((prev) => [
      ...prev,
      {
        id: makeId(),
        title: cleanTitle,
        stat,
        pillar,
        difficulty: validDifficulty(difficulty),
        ...cleanSchedule(schedule),
        createdAt: Date.now(),
        isCompleted: false,
        lastReward: null,
      },
    ]);
    return true;
  };

  // Правка задачи. Уже начисленная награда (lastReward) не меняется,
  // поэтому Undo вернёт ровно то, что было начислено.
  const updateHabit = (id, changes = {}) => {
    const cleanTitle = cleanText(changes.title, LIMITS.title);
    if (!cleanTitle) return false;
    const { pillar, stat } = pillarAndStat(changes.pillar || "physical");
    setHabits((prev) =>
      prev.map((h) =>
        h.id === id
          ? {
              ...h,
              title: cleanTitle,
              pillar,
              stat,
              difficulty: validDifficulty(changes.difficulty),
              ...cleanSchedule(changes),
            }
          : h,
      ),
    );
    return true;
  };

  const deleteHabit = (id) =>
    setHabits((prev) => prev.filter((h) => h.id !== id));

  // Мягкий штраф ресурса (Энергии) вместо токсичной потери уровней и золота
  const applyPenalty = (dmg, habitObj = null) => {
    playSound("error");
    const current = latestRef.current.user;
    const before = current?.pillars?.energy ?? current?.hp ?? 80;
    const after = clamp(before - (Number(dmg) || 10), 5, 100);
    setUser((prev) => {
      const p = prev.pillars || {
        physical: 60,
        mental: 60,
        energy: prev.hp || 80,
      };
      const newEnergy = clamp(p.energy - (Number(dmg) || 10), 5, 100);
      const newPhysical = clamp(
        p.physical - (habitObj?.physicalDrain || 0),
        10,
        100,
      );
      const newMental = clamp(p.mental - (habitObj?.mentalDrain || 0), 10, 100);
      return {
        ...prev,
        hp: newEnergy,
        pillars: {
          physical: newPhysical,
          mental: newMental,
          energy: newEnergy,
        },
      };
    });
    if (after <= 20 && before > 20) {
      notify(
        "Энергия упала ниже 20%. Включен режим бережного восстановления — сделай запись в Летописи или отдохни, чтобы вернуть ресурс.",
        "warning",
      );
    }
  };

  // Чекин здорового восстановления (1 раз в сутки: полноценный сон / разминка)
  const claimDailyRecovery = () => {
    const today = dayKey();
    if (user?.lastRecoveryDate === today) return;
    playSound("coin");
    setUser((prev) => {
      if (prev.lastRecoveryDate === today) return prev;
      const p = prev.pillars || { physical: 60, mental: 60, energy: 80 };
      const newEnergy = clamp(p.energy + 12);
      const newPhysical = clamp(p.physical + 4);
      return {
        ...prev,
        lastRecoveryDate: today,
        hp: newEnergy,
        pillars: { ...p, energy: newEnergy, physical: newPhysical },
      };
    });
  };

  // === МАГАЗИН (ВОССТАНАВЛИВАЕТ ЭНЕРГИЮ ПРИ ИСПОЛЬЗОВАНИИ НАГРАДЫ) ===
  const buyItem = (item) => {
    const price = toMoney(item?.price);
    if (!item || price <= 0) return;
    if ((latestRef.current.user?.gold || 0) >= price) {
      playSound("coin");
      // Повторная проверка внутри обновителя: золото не уйдёт в минус.
      setUser((prev) =>
        (prev.gold || 0) < price
          ? prev
          : { ...prev, gold: toMoney(prev.gold - price) },
      );
      setInventory((prev) => [...prev, { ...item, instanceId: makeId() }]);
    } else {
      playSound("error");
      notify("Не хватает золота на эту награду.", "warning");
    }
  };

  const consumeItem = (instanceId) => {
    if (!inventory.some((item) => item.instanceId === instanceId)) return;
    playSound("coin");
    setInventory((prev) =>
      prev.filter((item) => item.instanceId !== instanceId),
    );
    // Осознанный отдых в инвентаре восстанавливает +8 Энергии
    setUser((prev) => {
      const p = prev.pillars || { physical: 60, mental: 60, energy: 80 };
      const newEnergy = clamp(p.energy + 8);
      return { ...prev, hp: newEnergy, pillars: { ...p, energy: newEnergy } };
    });
  };

  const addShopItem = (title, desc, price, icon) => {
    const cleanTitle = cleanText(title, LIMITS.title);
    const cleanPrice = cleanMoney(price, LIMITS.price);
    if (!cleanTitle || cleanPrice < 1) return;
    playSound("coin");
    setShopItems((prev) => [
      {
        id: String(makeId()),
        title: cleanTitle,
        desc: cleanText(desc, LIMITS.desc),
        price: cleanPrice,
        icon: cleanIcon(icon, "🎁"),
      },
      ...prev,
    ]);
  };

  const deleteShopItem = (id) => {
    playSound("error");
    setShopItems((prev) => prev.filter((item) => item.id !== id));
  };

  // === ДОЛГОСРОЧНЫЕ ЦЕЛИ (С ПОДДЕРЖКОЙ ОСОЗНАННОЙ ПАУЗЫ) ===
  const addSkill = (title, desc, maxProgress, icon, pillar = "mental") => {
    const cleanTitle = cleanText(title, LIMITS.title);
    if (!cleanTitle) return;
    playSound("coin");
    const validDays = cleanInt(maxProgress, 1, LIMITS.days, 30);
    setSkills((prev) => [
      {
        id: String(makeId()),
        title: cleanTitle,
        desc: cleanText(desc, LIMITS.desc),
        progress: 0,
        maxProgress: validDays,
        xpPerStep: 40,
        finalXp: validDays * 20,
        finalGold: validDays * 10,
        icon: cleanIcon(icon, "🎯"),
        pillar: ["physical", "mental", "energy"].includes(pillar)
          ? pillar
          : "mental",
        isCompleted: false,
        lastStepDate: null,
        freezeCount: 0,
        lastFreezeDate: null,
      },
      ...prev,
    ]);
  };

  const deleteSkill = (id) => {
    playSound("error");
    setSkills((prev) => prev.filter((s) => s.id !== id));
  };

  const progressSkill = (id) => {
    const today = dayKey();
    const skill = latestRef.current.skills.find((s) => s.id === id);
    // Один шаг в день и никаких шагов после завершения марафона.
    if (!skill || skill.isCompleted || skill.lastStepDate === today) return;
    const newProgress = Math.min(skill.maxProgress, skill.progress + 1);
    const isNowCompleted = newProgress >= skill.maxProgress;
    const targetPillar = skill.pillar || "mental";

    setSkills((prevSkills) =>
      prevSkills.map((s) =>
        s.id === id && s.lastStepDate !== today && !s.isCompleted
          ? {
              ...s,
              progress: newProgress,
              isCompleted: isNowCompleted,
              lastStepDate: today,
            }
          : s,
      ),
    );
    // Сразу помечаем в «свежем» состоянии: двойной тап не даст вторую награду.
    latestRef.current.skills = latestRef.current.skills.map((s) =>
      s.id === id ? { ...s, lastStepDate: today } : s,
    );
    giveReward(skill.xpPerStep, 0, { [targetPillar]: 3 });
    if (isNowCompleted) {
      giveReward(skill.finalXp, skill.finalGold, {
        [targetPillar]: 10,
        energy: 10,
      });
      notify(`Цель «${skill.title}» достигнута! Награда начислена.`, "success");
    }
  };

  const freezeSkillToday = (id, reason = "Восстановление") => {
    const today = dayKey();
    playSound("coin");
    setSkills((prevSkills) =>
      prevSkills.map((skill) => {
        if (
          skill.id === id &&
          skill.lastStepDate !== today &&
          skill.lastFreezeDate !== today
        ) {
          return {
            ...skill,
            lastFreezeDate: today,
            lastFreezeReason: cleanText(reason, LIMITS.note),
            freezeCount: (skill.freezeCount || 0) + 1,
          };
        }
        return skill;
      }),
    );
  };

  // === ФИНАНСЫ (ТОЧНАЯ МАТЕМАТИКА И СВЯЗЬ КАРТ С КОПИЛКАМИ) ===
  const validAccount = (account) =>
    financeSettings.accounts.includes(account) ? account : FALLBACK_ACCOUNT;

  // Свои счета: добавить можно до MAX_ACCOUNTS, удалить — только пустой.
  const addAccount = (name) => {
    const list = financeSettings.accounts;
    const next = cleanAccounts([...list.slice(0, -1), name]);
    if (next.length === list.length) {
      notify(
        list.length >= MAX_ACCOUNTS
          ? `Не больше ${MAX_ACCOUNTS} счетов`
          : "Такой счёт уже есть",
        "warning",
      );
      return false;
    }
    setFinanceSettings((prev) => ({ ...prev, accounts: next }));
    return true;
  };

  const removeAccount = (name) => {
    if (name === FALLBACK_ACCOUNT) return false;
    const balance = computeBalances(
      transactions,
      financeSettings.accounts,
    ).find((a) => a.name === name);
    if (balance && balance.sum !== 0) {
      notify("Сначала обнулите баланс счёта", "warning");
      return false;
    }
    setFinanceSettings((prev) => ({
      ...prev,
      accounts: cleanAccounts(prev.accounts.filter((a) => a !== name)),
    }));
    return true;
  };

  const setCurrency = (currency) => {
    if (!CURRENCIES.includes(currency)) return;
    setFinanceSettings((prev) => ({ ...prev, currency }));
  };

  // Бюджет категории на месяц; 0 или пусто — убрать бюджет.
  const setBudget = (category, limit) => {
    const key = cleanText(category, LIMITS.title);
    if (!key) return false;
    const amount = cleanMoney(limit);
    setFinanceSettings((prev) => {
      const next = { ...prev.budgets };
      if (amount > 0) next[key] = amount;
      else delete next[key];
      return { ...prev, budgets: cleanBudgets(next) };
    });
    return true;
  };

  // Перевод между своими счетами: одна запись, в доходы и расходы не входит.
  const addTransfer = (fromAccount, toAccount, amount, note = "") => {
    const cleanAmount = cleanMoney(amount);
    const from = validAccount(fromAccount);
    const to = validAccount(toAccount);
    if (cleanAmount <= 0) return false;
    if (from === to) {
      notify("Выберите два разных счёта", "warning");
      return false;
    }
    playSound("coin");
    putEntry("transactions", {
      id: makeId(),
      type: "transfer",
      amount: cleanAmount,
      category: "Перевод",
      note: cleanText(note, LIMITS.note),
      account: from,
      toAccount: to,
      date: new Date().toISOString(),
    });
    return true;
  };

  // === НАСТРОЙКИ ИНТЕРФЕЙСА И ДРУЗЬЯ ===
  const setSimpleMode = (on) =>
    setPrefs((prev) => ({ ...prev, simpleMode: Boolean(on) }));

  const addFriend = (code) => {
    const clean = String(code ?? "").trim();
    if (!isFriendCode(clean)) {
      notify("Код друга не похож на настоящий", "warning");
      return false;
    }
    if (clean === uid) {
      notify("Это ваш собственный код", "warning");
      return false;
    }
    if (prefs.friends.includes(clean)) {
      notify("Этот друг уже добавлен", "info");
      return false;
    }
    if (prefs.friends.length >= MAX_FRIENDS) {
      notify(`Не больше ${MAX_FRIENDS} друзей`, "warning");
      return false;
    }
    setPrefs((prev) =>
      normalizePrefs({ ...prev, friends: [...prev.friends, clean] }),
    );
    return true;
  };

  const removeFriend = (code) =>
    setPrefs((prev) => ({
      ...prev,
      friends: prev.friends.filter((f) => f !== code),
    }));

  // === МОИ ДАННЫЕ: ЭКСПОРТ И УДАЛЕНИЕ ===
  const exportData = () => ({
    exportedAt: new Date().toISOString(),
    app: "LifeRPG",
    user,
    habits,
    skills,
    history,
    inventory,
    shopItems,
    boss,
    financialGoals,
    financeSettings,
    prefs,
    transactions,
    journal,
  });

  // Удаляет все данные и сам аккаунт. Firebase требует недавний вход:
  // если вход был давно, просим войти заново и ничего не трогаем.
  const deleteAccount = async () => {
    const current = auth.currentUser;
    if (!current || !uid) return { ok: false, reason: "no-user" };
    const lastSignIn = Date.parse(current.metadata?.lastSignInTime || "");
    if (
      !Number.isFinite(lastSignIn) ||
      Date.now() - lastSignIn > 5 * 60 * 1000
    ) {
      return { ok: false, reason: "requires-recent-login" };
    }
    deletingRef.current = true;
    setCanWrite(false);
    try {
      for (const name of ENTRY_COLLECTIONS) {
        const snap = await getDocs(collection(db, "users", uid, name));
        await Promise.all(snap.docs.map((d) => deleteDoc(d.ref)));
      }
      await deleteDoc(doc(db, "leaderboard", uid)).catch(() => {});
      await deleteDoc(doc(db, "users", uid));
      localStorage.removeItem("rpg_custom_name");
      await deleteUser(current);
      return { ok: true };
    } catch (error) {
      console.error("Удаление аккаунта:", error?.code || error);
      // Часть данных могла уже удалиться: не сохраняем старое состояние
      // обратно в облако, а выходим. После входа удаление можно повторить.
      await signOut(auth).catch(() => {});
      return {
        ok: false,
        reason:
          error?.code === "auth/requires-recent-login"
            ? "requires-recent-login"
            : "failed",
      };
    }
  };

  const addTransaction = (
    type,
    amount,
    category,
    note = "",
    account = "Каспи",
  ) => {
    const cleanAmount = cleanMoney(amount);
    if (cleanAmount <= 0) return false;
    if (!["income", "expense"].includes(type)) return false;
    playSound("coin");
    putEntry("transactions", {
      id: makeId(),
      type, // 'income' | 'expense' (копилки пишут 'reserve' / 'release')
      amount: cleanAmount,
      category: cleanText(category, LIMITS.title) || "Другое",
      note: cleanText(note, LIMITS.note),
      account: validAccount(account),
      date: new Date().toISOString(),
    });
    return true;
  };

  // Удаление перевода в копилку возвращает деньги и из копилки, иначе сумма
  // считалась бы дважды: и на счёте, и в фонде.
  const deleteTransaction = (id) => {
    const tx = transactions.find((t) => String(t.id) === String(id));
    removeEntry("transactions", id, transactions);
    if (tx?.goalId && (tx.type === "reserve" || tx.type === "release")) {
      const delta = tx.type === "reserve" ? -tx.amount : tx.amount;
      setFinancialGoals((prev) =>
        prev.map((g) =>
          g.id === tx.goalId
            ? { ...g, current: Math.max(0, toMoney(g.current + delta)) }
            : g,
        ),
      );
    }
  };

  const addFinancialGoal = (title, target) => {
    const cleanTitle = cleanText(title, LIMITS.title);
    const cleanTarget = cleanMoney(target);
    if (!cleanTitle || cleanTarget <= 0) return false;
    playSound("coin");
    setFinancialGoals((prev) => [
      {
        id: String(makeId()),
        title: cleanTitle,
        target: Math.max(1, cleanTarget),
        current: 0,
      },
      ...prev,
    ]);
    return true;
  };

  // При пополнении копилки деньги списываются с выбранного банковского счета (тип 'reserve')
  const updateFinancialGoal = (id, amountToAdd, fromAccount = "Каспи") => {
    const cleanAdd = cleanMoney(amountToAdd);
    const goal = financialGoals.find((g) => g.id === id);
    if (cleanAdd <= 0 || !goal) return false;
    playSound("coin");

    setFinancialGoals((prev) =>
      prev.map((g) =>
        g.id === id ? { ...g, current: toMoney(g.current + cleanAdd) } : g,
      ),
    );

    if (fromAccount && fromAccount !== "Без списания") {
      putEntry("transactions", {
        id: makeId(),
        type: "reserve",
        amount: cleanAdd,
        category: "Перевод в фонд",
        note: cleanText(`Фонд: ${goal.title}`, LIMITS.note),
        account: validAccount(fromAccount),
        goalId: goal.id,
        date: new Date().toISOString(),
      });
    }
    return true;
  };

  // Удаление копилки: накопленное возвращается на выбранный счёт операцией 'release',
  // а не исчезает из баланса.
  const deleteFinancialGoal = (id, toAccount = "Каспи") => {
    const goal = financialGoals.find((g) => g.id === id);
    if (!goal) return;
    playSound("error");
    setFinancialGoals((prev) => prev.filter((g) => g.id !== id));
    const saved = toMoney(goal.current);
    if (saved > 0 && toAccount && toAccount !== "Без списания") {
      putEntry("transactions", {
        id: makeId(),
        type: "release",
        amount: saved,
        category: "Возврат из фонда",
        note: cleanText(`Фонд закрыт: ${goal.title}`, LIMITS.note),
        account: validAccount(toAccount),
        date: new Date().toISOString(),
      });
    }
  };

  // === ЛЕТОПИСЬ (ГЛУБОКАЯ РЕФЛЕКСИЯ + СВЯЗЬ С МЕНТАЛКОЙ И ЭНЕРГИЕЙ) ===
  const addJournalEntry = (text, mood, trigger = "Общее") => {
    const cleanBody = cleanText(text, LIMITS.journal);
    if (!cleanBody) return false;

    const today = dayKey();
    const alreadyRewardedToday = journal.some(
      (entry) => dayKeyOfIso(entry.date) === today && entry.rewarded === true,
    );

    // Анти-чит: бонус дается только за осмысленную запись от 60 символов
    const isMeaningful = cleanBody.length >= 60;
    const shouldReward = isMeaningful && !alreadyRewardedToday;

    // Храним только нужные поля настроения, а не весь объект из справочника.
    const cleanMood = mood
      ? {
          id: mood.id ?? null,
          label: cleanText(mood.label, LIMITS.name) || null,
          icon: mood.icon ?? null,
          color: mood.color ?? null,
          mentalDelta: Number(mood.mentalDelta) || 0,
          energyDelta: Number(mood.energyDelta) || 0,
        }
      : null;

    putEntry("journal", {
      id: makeId(),
      text: cleanBody,
      mood: cleanMood,
      trigger: cleanText(trigger, LIMITS.name) || "Общее",
      rewarded: shouldReward,
      date: new Date().toISOString(),
    });

    if (shouldReward) {
      const mDelta = mood?.mentalDelta || 10;
      const eDelta = mood?.energyDelta || 8;
      giveReward(30, 10, { mental: mDelta, energy: eDelta });
    } else {
      playSound("hit");
    }
    return true;
  };

  const deleteJournalEntry = (id) => removeEntry("journal", id, journal);

  // === РЕДАКТИРОВАНИЕ ===
  // Цель-марафон: название, описание и иконка. Длительность и награды не меняем,
  // чтобы правка не превращалась в способ накрутить опыт.
  const updateSkill = (id, changes = {}) => {
    const cleanTitle = cleanText(changes.title, LIMITS.title);
    if (!cleanTitle) return false;
    setSkills((prev) =>
      prev.map((s) =>
        s.id === id
          ? {
              ...s,
              title: cleanTitle,
              desc: cleanText(changes.desc, LIMITS.desc),
              icon: cleanIcon(changes.icon, s.icon || "🎯"),
            }
          : s,
      ),
    );
    return true;
  };

  // Копилка: название и сумма цели (накопленное не трогаем).
  const editFinancialGoal = (id, changes = {}) => {
    const cleanTitle = cleanText(changes.title, LIMITS.title);
    const cleanTarget = cleanMoney(changes.target);
    if (!cleanTitle || cleanTarget <= 0) return false;
    setFinancialGoals((prev) =>
      prev.map((g) =>
        g.id === id
          ? { ...g, title: cleanTitle, target: Math.max(1, cleanTarget) }
          : g,
      ),
    );
    return true;
  };

  // Операция: сумма, категория, заметка, счёт. Дата остаётся прежней, поэтому
  // запись остаётся в своём месячном документе. У переводов в копилку и
  // возвратов меняется только заметка: иначе разъедутся счёт и копилка.
  const updateTransaction = (id, changes = {}) => {
    const tx = transactions.find((t) => String(t.id) === String(id));
    if (!tx) return false;
    const linked = ["reserve", "release", "transfer"].includes(tx.type);
    let next = { ...tx, note: cleanText(changes.note, LIMITS.note) };
    if (!linked) {
      const amount = cleanMoney(changes.amount);
      if (amount <= 0) return false;
      const type = ["income", "expense"].includes(changes.type)
        ? changes.type
        : tx.type;
      next = {
        ...next,
        type,
        amount,
        category:
          cleanText(changes.category, LIMITS.title) || tx.category || "Другое",
        account: validAccount(changes.account),
      };
    }
    putEntry("transactions", { ...next, editedAt: new Date().toISOString() });
    return true;
  };

  // Запись дневника: только текст. Бонус за день уже начислен или нет — не меняется.
  const updateJournalEntry = (id, text) => {
    const entry = journal.find((e) => String(e.id) === String(id));
    const cleanBody = cleanText(text, LIMITS.journal);
    if (!entry || !cleanBody) return false;
    putEntry("journal", {
      ...entry,
      text: cleanBody,
      editedAt: new Date().toISOString(),
    });
    return true;
  };

  // Нет данных: показываем понятное сообщение вместо белого экрана.
  if (!loadingCloud && (loadError || !user)) {
    return (
      <StatusScreen
        title="Не получилось загрузить профиль"
        text={loadError || "Что-то пошло не так при загрузке данных."}
        actionLabel="Попробовать снова"
        onAction={() => window.location.reload()}
      />
    );
  }

  if (loadingCloud) {
    if (waitingForServer) {
      return (
        <StatusScreen
          title="Нет связи с сервером"
          text="Ждём интернет, чтобы загрузить твой профиль. Как только связь появится, всё откроется само."
          actionLabel="Обновить"
          onAction={() => window.location.reload()}
          showSpinner
        />
      );
    }
    return <LoadingSkeleton />;
  }

  return (
    <GameContext.Provider
      value={{
        user,
        habits,
        inventory,
        skills,
        shopItems,
        history,
        boss,
        transactions,
        journal,
        tutorials,
        financialGoals,
        financeSettings,
        addAccount,
        removeAccount,
        setCurrency,
        setBudget,
        addTransfer,
        prefs,
        setSimpleMode,
        addFriend,
        removeFriend,
        myFriendCode: uid,
        welcomeBack,
        dismissWelcomeBack: () => setWelcomeBack(null),
        exportData,
        deleteAccount,
        showLevelModal,
        setShowLevelModal,
        theme,
        toggleTheme,
        dismissTutorial,
        completeHabit,
        addHabit,
        deleteHabit,
        applyPenalty,
        claimDailyRecovery,
        buyItem,
        consumeItem,
        addShopItem,
        deleteShopItem,
        progressSkill,
        freezeSkillToday,
        addSkill,
        deleteSkill,
        giveReward,
        addTransaction,
        deleteTransaction,
        addJournalEntry,
        deleteJournalEntry,
        addFinancialGoal,
        updateFinancialGoal,
        deleteFinancialGoal,
        updateHabit,
        updateSkill,
        editFinancialGoal,
        updateTransaction,
        updateJournalEntry,
        notify,
      }}
    >
      {children}
      <Toaster toasts={toasts} onDismiss={dismissToast} theme={theme} />
    </GameContext.Provider>
  );
};

function LoadingSkeleton() {
  return (
    <div
      style={{
        background: "#0E1116",
        minHeight: "100vh",
        padding: "28px 18px",
      }}
    >
      <div
        style={{
          maxWidth: "580px",
          margin: "0 auto",
          display: "flex",
          flexDirection: "column",
          gap: "16px",
        }}
      >
        <div
          className="skeleton-box"
          style={{ height: "54px", width: "100%", borderRadius: "18px" }}
        />
        <div
          className="skeleton-box"
          style={{ height: "150px", width: "100%", borderRadius: "22px" }}
        />
        <div
          className="skeleton-box"
          style={{ height: "72px", width: "100%", borderRadius: "18px" }}
        />
        <div
          className="skeleton-box"
          style={{ height: "72px", width: "100%", borderRadius: "18px" }}
        />
      </div>
    </div>
  );
}

function StatusScreen({ title, text, actionLabel, onAction, showSpinner }) {
  return (
    <div
      style={{
        background: "#0E1116",
        color: "#F1F5F9",
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px",
        fontFamily: "inherit",
      }}
    >
      <div
        style={{
          maxWidth: "380px",
          width: "100%",
          textAlign: "center",
          background: "#151921",
          border: "1px solid rgba(255, 255, 255, 0.07)",
          borderRadius: "22px",
          padding: "28px 22px",
        }}
      >
        {showSpinner && (
          <div
            className="skeleton-box"
            style={{
              width: "44px",
              height: "44px",
              borderRadius: "50%",
              margin: "0 auto 16px",
            }}
          />
        )}
        <div style={{ fontSize: "18px", fontWeight: 800, marginBottom: "8px" }}>
          {title}
        </div>
        <div
          style={{
            fontSize: "14px",
            lineHeight: 1.5,
            color: "#8B95A5",
            marginBottom: "20px",
          }}
        >
          {text}
        </div>
        <button
          onClick={onAction}
          style={{
            background: "#10B981",
            color: "#04130D",
            border: "none",
            borderRadius: "14px",
            padding: "12px 20px",
            fontSize: "14px",
            fontWeight: 700,
            cursor: "pointer",
            width: "100%",
          }}
        >
          {actionLabel}
        </button>
      </div>
    </div>
  );
}

const TOAST_COLORS = {
  info: "#3B82F6",
  success: "#10B981",
  warning: "#F59E0B",
  error: "#FB7185",
};

function Toaster({ toasts, onDismiss, theme }) {
  if (toasts.length === 0) return null;
  const isLight = theme === "light";
  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        position: "fixed",
        top: "calc(12px + env(safe-area-inset-top, 0px))",
        left: "50%",
        transform: "translateX(-50%)",
        width: "min(440px, calc(100vw - 24px))",
        display: "flex",
        flexDirection: "column",
        gap: "8px",
        zIndex: 10050,
        pointerEvents: "none",
      }}
    >
      {toasts.map((t) => (
        <button
          key={t.id}
          type="button"
          onClick={() => onDismiss(t.id)}
          style={{
            pointerEvents: "auto",
            textAlign: "left",
            background: isLight ? "#FFFFFF" : "#151921",
            color: isLight ? "#1E293B" : "#F1F5F9",
            border: `1px solid ${isLight ? "rgba(15,23,42,0.1)" : "rgba(255,255,255,0.1)"}`,
            borderLeft: `4px solid ${TOAST_COLORS[t.tone] || TOAST_COLORS.info}`,
            borderRadius: "14px",
            padding: "12px 14px",
            fontSize: "14px",
            lineHeight: 1.45,
            fontWeight: 600,
            boxShadow: "0 10px 30px rgba(0,0,0,0.25)",
            cursor: "pointer",
            fontFamily: "inherit",
          }}
        >
          {t.text}
        </button>
      ))}
    </div>
  );
}
