import { createContext, useState, useEffect, useRef, useMemo } from "react";
import {
  collection,
  deleteField,
  doc,
  FieldPath,
  onSnapshot,
  runTransaction,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { db, auth } from "../firebase";
import { playSound } from "../utils/sounds";
import {
  INITIAL_MARATHONS,
  SHOP_ITEMS as INITIAL_SHOP,
  TASK_DIFFICULTIES,
} from "../data/constants";
import { useLocalStorage } from "../hooks/useLocalStorage";
import { calculateXpWithStreak } from "../utils/gameHelpers";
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
  const todayStr = new Date().toLocaleDateString("ru-RU");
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
    physical: clamp(rawUser.pillars?.physical ?? 50 + (legacyStats.str || 1) * 3),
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
      return value || INITIAL_MARATHONS;
    case "shopItems":
      return value || INITIAL_SHOP;
    case "boss":
      return value || DEFAULT_BOSS;
    case "tutorials":
      return value || DEFAULT_TUTORIALS;
    case "history":
      return value || {};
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
    () => mergeEntries(monthEntries.journal, legacyEntries.journal, hiddenLegacyIds),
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

  const toggleTheme = () => {
    playSound("coin");
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  };

  // === 1. ЗАГРУЗКА, МИГРАЦИЯ И ЖИВАЯ СИНХРОНИЗАЦИЯ ДАННЫХ ===
  // Слушаем документ игрока в реальном времени: изменения с другого устройства
  // (телефон / ноутбук) сразу появляются здесь, и устаревшая копия их не затрёт.
  const setters = {
    user: setUser,
    habits: setHabits,
    inventory: setInventory,
    skills: setSkills,
    shopItems: setShopItems,
    history: setHistory,
    boss: setBoss,
    tutorials: setTutorials,
    financialGoals: setFinancialGoals,
    fcmToken: setFcmToken,
  };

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
  }, [uid]);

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
    ).catch((error) => console.error(`Ошибка сохранения (${name}):`, error));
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
        console.error(`Ошибка удаления (${name}):`, error);
      }
    });
  };

  // === 2. АВТО-СБРОС ДНЯ В ПОЛНОЧЬ И ПРОВЕРКА СЕРИИ (БЕЗ ТОКСИЧНОГО ОБНУЛЕНИЯ) ===
  useEffect(() => {
    // Ждём свежих данных с сервера: иначе сброс дня по устаревшему кэшу
    // мог бы стереть задачи, отмеченные сегодня на другом устройстве.
    if (loadingCloud || !user || !canWrite) return;

    const checkNewDay = () => {
      const todayStr = new Date().toLocaleDateString("ru-RU");
      const lastReset = user.lastResetDate || todayStr;

      if (lastReset !== todayStr) {
        setHabits((prevHabits) => {
          const completedCount = prevHabits.filter((h) => h.isCompleted).length;
          const totalCount = prevHabits.length;

          if (totalCount > 0) {
            let rating = "D";
            const percent = completedCount / totalCount;
            if (percent === 1) rating = "S";
            else if (percent >= 0.7) rating = "A";
            else if (percent >= 0.4) rating = "B";
            else if (percent > 0) rating = "C";

            setHistory((prevHistory) => ({
              ...prevHistory,
              [lastReset]: {
                completed: completedCount,
                total: totalCount,
                rating,
              },
            }));
          }

          return prevHabits.map((h) => ({
            ...h,
            isCompleted: false,
            lastReward: null,
          }));
        });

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
  }, [loadingCloud, canWrite, user?.lastResetDate]);

  // === 3. СОХРАНЕНИЕ ТОЛЬКО ИЗМЕНЁННЫХ ПОЛЕЙ (DEBOUNCE 1 СЕК) ===
  // Сохраняем не весь документ, а только поля, которые изменились на ЭТОМ устройстве.
  saveNowRef.current = () => {
    if (loadingCloud || !user || !uid || !canWrite) return;

    const fallbackNick = auth.currentUser?.email
      ? auth.currentUser.email.split("@")[0]
      : "Участник системы";
    const playerName =
      auth.currentUser?.displayName ||
      localStorage.getItem("rpg_custom_name") ||
      fallbackNick;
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
      },
      lastSyncedRef.current,
    );

    if (Object.keys(changes).length > 0) {
      const previous = {};
      for (const field of Object.keys(snapshot)) {
        previous[field] = lastSyncedRef.current[field];
        lastSyncedRef.current[field] = snapshot[field];
      }
      setDoc(doc(db, "users", uid), changes, { merge: true }).catch(
        (error) => {
          console.error("Ошибка синхронизации с облаком:", error);
          // Откатываем отпечатки, чтобы следующее сохранение повторило попытку.
          for (const field of Object.keys(previous)) {
            if (lastSyncedRef.current[field] === snapshot[field]) {
              lastSyncedRef.current[field] = previous[field];
            }
          }
        },
      );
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

  // Начисление наград с учетом устойчивой серии (Grace Day), столпов и дополнительных статов
  const giveReward = (
    baseXp,
    goldAmount,
    pillarDeltas = {},
    extraUpdates = {},
  ) => {
    setUser((prev) => {
      const today = new Date().toLocaleDateString("ru-RU");
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const yesterdayStr = yesterday.toLocaleDateString("ru-RU");

      const twoDaysAgo = new Date();
      twoDaysAgo.setDate(twoDaysAgo.getDate() - 2);
      const twoDaysAgoStr = twoDaysAgo.toLocaleDateString("ru-RU");

      let currentStreak = prev.streak || 0;
      let graceUsedDate = prev.graceUsedDate || null;

      if (prev.lastActiveDate !== today) {
        if (prev.lastActiveDate === yesterdayStr) {
          currentStreak += 1;
        } else if (
          prev.lastActiveDate === twoDaysAgoStr &&
          graceUsedDate !== yesterdayStr
        ) {
          // Сработала заморозка серии (1 пропущенный день не обнуляет стрик!)
          currentStreak += 1;
          graceUsedDate = yesterdayStr;
        } else {
          currentStreak = 1;
        }
      }

      const currentEnergy = prev.pillars?.energy ?? prev.hp ?? 80;
      // При низкой энергии (< 25%) множитель отключается (защита от выгорания)
      const earnedXp = calculateXpWithStreak(
        baseXp,
        currentEnergy < 25 ? 0 : currentStreak,
      );

      let newXp = (prev.xp || 0) + earnedXp;
      let newLevel = prev.level || 1;
      let newMaxXp = prev.maxXp || 100;

      let leveledUp = false;
      while (newXp >= newMaxXp) {
        newLevel += 1;
        newXp -= newMaxXp;
        newMaxXp = Math.floor(newMaxXp * 1.5);
        leveledUp = true;
      }

      if (leveledUp) {
        playSound("levelup");
        setShowLevelModal(true);
      } else if (baseXp > 0 || goldAmount > 0) {
        playSound("coin");
      }

      const prevPillars = prev.pillars || {
        physical: 60,
        mental: 60,
        energy: 80,
      };
      const updatedPillars = {
        physical: clamp(prevPillars.physical + (pillarDeltas.physical || 0)),
        mental: clamp(prevPillars.mental + (pillarDeltas.mental || 0)),
        energy: clamp(prevPillars.energy + (pillarDeltas.energy || 0)),
      };

      const nextStats = extraUpdates.legacyStatKey
        ? {
            ...prev.stats,
            [extraUpdates.legacyStatKey]:
              (prev.stats?.[extraUpdates.legacyStatKey] || 1) + 1,
          }
        : prev.stats;

      return {
        ...prev,
        stats: nextStats,
        totalTasks:
          (prev.totalTasks || 0) + (extraUpdates.totalTasksDelta || 0),
        dailyRewardedCount:
          (prev.dailyRewardedCount || 0) +
          (extraUpdates.dailyRewardedDelta || 0),
        xp: newXp,
        gold: toMoney((prev.gold || 0) + goldAmount),
        level: newLevel,
        maxXp: newMaxXp,
        streak: currentStreak,
        graceUsedDate,
        lastActiveDate: today,
        hp: updatedPillars.energy,
        pillars: updatedPillars,
      };
    });
  };

  // Выполнение ИЛИ отмена выполнения задачи (Честный Undo против накрутки)
  const completeHabit = (id) => {
    const habit = habits.find((h) => h.id === id);
    if (!habit) return;

    // 1. Если задача уже выполнена — делаем честный UNDO (возврат наград)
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

      setUser((prev) => {
        const p = prev.pillars || { physical: 60, mental: 60, energy: 80 };
        const updatedPillars = {
          ...p,
          [snap.pillar]: clamp(
            (p[snap.pillar] || 60) - (snap.pillarDelta || 0),
          ),
        };
        const legacyStatKey = habit.stat || "str";
        return {
          ...prev,
          xp: Math.max(0, (prev.xp || 0) - (snap.xp || 0)),
          gold: Math.max(0, toMoney((prev.gold || 0) - (snap.gold || 0))),
          totalTasks: Math.max(0, (prev.totalTasks || 1) - 1),
          dailyRewardedCount: snap.countedInCap
            ? Math.max(0, (prev.dailyRewardedCount || 1) - 1)
            : prev.dailyRewardedCount || 0,
          hp: updatedPillars.energy,
          pillars: updatedPillars,
          stats: {
            ...prev.stats,
            [legacyStatKey]: Math.max(
              1,
              (prev.stats?.[legacyStatKey] || 2) - 1,
            ),
          },
        };
      });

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

    const currentEnergy = user?.pillars?.energy ?? user?.hp ?? 80;
    const earnedXp = withinCap
      ? calculateXpWithStreak(
          diffConfig.xp,
          currentEnergy < 25 ? 0 : user?.streak || 0,
        )
      : 0;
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
      withinCap ? diffConfig.xp : 0,
      earnedGold,
      { [targetPillar]: pillarDelta },
      {
        legacyStatKey: habit.stat || "str",
        totalTasksDelta: 1,
        dailyRewardedDelta: withinCap ? 1 : 0,
      },
    );

    setBoss((prev) => {
      if (!prev) return prev;
      if (prev.hp - bossDmg <= 0) {
        setTimeout(
          () =>
            alert(
              "Рубеж сопротивления пройден! Бонус дисциплины: +150 XP и +80 золота.",
            ),
          400,
        );
        giveReward(150, 80, { energy: 5 });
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
  };

  const addHabit = (title, statOrPillar = "physical", difficulty = "focus") => {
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

    setHabits((prev) => [
      ...prev,
      {
        id: Date.now(),
        title: title.trim(),
        stat,
        pillar,
        difficulty,
        createdAt: Date.now(),
        isCompleted: false,
        lastReward: null,
      },
    ]);
  };

  const deleteHabit = (id) =>
    setHabits((prev) => prev.filter((h) => h.id !== id));

  // Мягкий штраф ресурса (Энергии) вместо токсичной потери уровней и золота
  const applyPenalty = (dmg, habitObj = null) => {
    playSound("error");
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

      if (newEnergy <= 20 && p.energy > 20) {
        setTimeout(
          () =>
            alert(
              "ВНИМАНИЕ: Энергия упала до критической отметки (<20%). Включен режим бережного восстановления — сделай запись в Летописи или отдохни, чтобы вернуть ресурс.",
            ),
          250,
        );
      }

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
  };

  // Чекин здорового восстановления (1 раз в сутки: полноценный сон / разминка)
  const claimDailyRecovery = () => {
    const today = new Date().toLocaleDateString("ru-RU");
    if (user?.lastRecoveryDate === today) return;
    playSound("coin");
    setUser((prev) => {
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
    const price = toMoney(item.price);
    if ((user?.gold || 0) >= price) {
      playSound("coin");
      setUser((prev) => ({ ...prev, gold: toMoney(prev.gold - price) }));
      setInventory((prev) => [...prev, { ...item, instanceId: Date.now() }]);
    } else {
      playSound("error");
    }
  };

  const consumeItem = (instanceId) => {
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
    playSound("coin");
    setShopItems((prev) => [
      {
        id: Date.now().toString(),
        title: title.trim(),
        desc: desc.trim(),
        price: Math.max(1, toMoney(price)),
        icon: icon || "🎁",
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
    playSound("coin");
    const validDays = Math.max(1, Math.round(Number(maxProgress) || 30));
    setSkills((prev) => [
      {
        id: Date.now().toString(),
        title: title.trim(),
        desc: desc.trim(),
        progress: 0,
        maxProgress: validDays,
        xpPerStep: 40,
        finalXp: validDays * 20,
        finalGold: validDays * 10,
        icon: icon || "🎯",
        pillar,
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
    const today = new Date().toLocaleDateString("ru-RU");
    setSkills((prevSkills) =>
      prevSkills.map((skill) => {
        if (skill.id === id) {
          if (skill.lastStepDate === today) return skill;
          const newProgress = skill.progress + 1;
          const isNowCompleted = newProgress >= skill.maxProgress;
          const targetPillar = skill.pillar || "mental";
          giveReward(skill.xpPerStep, 0, { [targetPillar]: 3 });
          if (isNowCompleted)
            giveReward(skill.finalXp, skill.finalGold, {
              [targetPillar]: 10,
              energy: 10,
            });
          return {
            ...skill,
            progress: newProgress,
            isCompleted: isNowCompleted,
            lastStepDate: today,
          };
        }
        return skill;
      }),
    );
  };

  const freezeSkillToday = (id, reason = "Восстановление") => {
    const today = new Date().toLocaleDateString("ru-RU");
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
            lastFreezeReason: reason,
            freezeCount: (skill.freezeCount || 0) + 1,
          };
        }
        return skill;
      }),
    );
  };

  // === ФИНАНСЫ (ТОЧНАЯ МАТЕМАТИКА И СВЯЗЬ КАРТ С КОПИЛКАМИ) ===
  const addTransaction = (
    type,
    amount,
    category,
    note = "",
    account = "Каспи",
  ) => {
    const cleanAmount = toMoney(amount);
    if (cleanAmount <= 0) return;
    playSound("coin");
    putEntry("transactions", {
      id: Date.now() + Math.floor(Math.random() * 1000),
      type, // 'income' | 'expense' | 'reserve'
      amount: cleanAmount,
      category,
      note: note.trim(),
      account,
      date: new Date().toISOString(),
    });
  };

  const deleteTransaction = (id) =>
    removeEntry("transactions", id, transactions);

  const addFinancialGoal = (title, target) => {
    const cleanTarget = Math.max(1, toMoney(target));
    playSound("coin");
    setFinancialGoals((prev) => [
      {
        id: Date.now().toString(),
        title: title.trim(),
        target: cleanTarget,
        current: 0,
      },
      ...prev,
    ]);
  };

  // При пополнении копилки деньги списываются с выбранного банковского счета (тип 'reserve')
  const updateFinancialGoal = (id, amountToAdd, fromAccount = "Каспи") => {
    const cleanAdd = toMoney(amountToAdd);
    if (cleanAdd <= 0) return;
    playSound("coin");

    let goalTitle = "Целевой фонд";
    setFinancialGoals((prev) =>
      prev.map((g) => {
        if (g.id === id) {
          goalTitle = g.title;
          return { ...g, current: toMoney(g.current + cleanAdd) };
        }
        return g;
      }),
    );

    if (fromAccount && fromAccount !== "Без списания") {
      const goal = financialGoals.find((g) => g.id === id);
      putEntry("transactions", {
        id: Date.now() + Math.floor(Math.random() * 1000),
        type: "reserve",
        amount: cleanAdd,
        category: "Перевод в фонд",
        note: `Фонд: ${goal?.title || goalTitle}`,
        account: fromAccount,
        date: new Date().toISOString(),
      });
    }
  };

  const deleteFinancialGoal = (id) => {
    playSound("error");
    setFinancialGoals((prev) => prev.filter((g) => g.id !== id));
  };

  // === ЛЕТОПИСЬ (ГЛУБОКАЯ РЕФЛЕКСИЯ + СВЯЗЬ С МЕНТАЛКОЙ И ЭНЕРГИЕЙ) ===
  const addJournalEntry = (text, mood, trigger = "Общее") => {
    const cleanText = text.trim();
    if (!cleanText) return;

    const today = new Date().toLocaleDateString("ru-RU");
    const alreadyRewardedToday = journal.some(
      (entry) =>
        new Date(entry.date).toLocaleDateString("ru-RU") === today &&
        entry.rewarded === true,
    );

    // Анти-чит: бонус дается только за осмысленную запись от 60 символов
    const isMeaningful = cleanText.length >= 60;
    const shouldReward = isMeaningful && !alreadyRewardedToday;

    putEntry("journal", {
      id: Date.now(),
      text: cleanText,
      mood: mood ?? null,
      trigger,
      rewarded: shouldReward,
      date: new Date().toISOString(),
    });

    if (shouldReward) {
      playSound("levelup");
      const mDelta = mood?.mentalDelta || 10;
      const eDelta = mood?.energyDelta || 8;
      giveReward(30, 10, { mental: mDelta, energy: eDelta });
    } else {
      playSound("hit");
    }
  };

  const deleteJournalEntry = (id) => removeEntry("journal", id, journal);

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
      }}
    >
      {children}
    </GameContext.Provider>
  );
};

function LoadingSkeleton() {
  return (
    <div
      style={{ background: "#0E1116", minHeight: "100vh", padding: "28px 18px" }}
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
