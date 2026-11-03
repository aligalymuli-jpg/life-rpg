import { createContext, useState, useEffect } from "react";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { db, auth, messaging } from "../firebase";
import { getToken } from "firebase/messaging";
import { playSound } from "../utils/sounds";
import {
  INITIAL_MARATHONS,
  SHOP_ITEMS as INITIAL_SHOP,
} from "../data/constants";
import { useLocalStorage } from "../hooks/useLocalStorage";

export const GameContext = createContext();

export const GameProvider = ({ children, uid }) => {
  // === СТЕЙТЫ ===
  const [user, setUser] = useState(null);
  const [habits, setHabits] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [skills, setSkills] = useState([]);
  const [shopItems, setShopItems] = useState([]);
  const [history, setHistory] = useState({});
  const [boss, setBoss] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [journal, setJournal] = useState([]);
  const [tutorials, setTutorials] = useState({});
  const [financialGoals, setFinancialGoals] = useState([]);
  const [fcmToken, setFcmToken] = useState("");

  const [loadingCloud, setLoadingCloud] = useState(true);
  const [showLevelModal, setShowLevelModal] = useState(false);
  const [theme, setTheme] = useLocalStorage("rpg_theme", "dark");

  const toggleTheme = () => {
    playSound("coin");
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  };

  // === 1. ЗАГРУЗКА ДАННЫХ ===
  useEffect(() => {
    if (!uid) return;
    const loadData = async () => {
      try {
        const docRef = doc(db, "users", uid);
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
          const data = docSnap.data();
          setUser(data.user);
          setHabits(data.habits || []);
          setInventory(data.inventory || []);
          setSkills(data.skills || INITIAL_MARATHONS);
          setShopItems(data.shopItems || INITIAL_SHOP);
          setHistory(data.history || {});
          setBoss(
            data.boss || {
              name: "Дракон Прокрастинации",
              level: 1,
              hp: 100,
              maxHp: 100,
            },
          );
          setTransactions(data.transactions || []);
          setJournal(data.journal || []);
          setTutorials(
            data.tutorials || {
              dashboard: true,
              tasks: true,
              journal: true,
              finance: true,
              skills: true,
              shop: true,
            },
          );
          setFinancialGoals(data.financialGoals || []);
          if (data.fcmToken) setFcmToken(data.fcmToken);
        } else {
          const todayStr = new Date().toLocaleDateString("ru-RU");
          setUser({
            level: 1,
            hp: 100,
            maxHp: 100,
            xp: 0,
            maxXp: 100,
            gold: 0,
            totalTasks: 0,
            streak: 0,
            lastActiveDate: null,
            lastResetDate: todayStr,
            stats: { str: 1, int: 1, end: 1, cha: 1 },
          });
          setSkills(INITIAL_MARATHONS);
          setShopItems(INITIAL_SHOP);
          setBoss({
            name: "Дракон Прокрастинации",
            level: 1,
            hp: 100,
            maxHp: 100,
          });
          setTutorials({
            dashboard: true,
            tasks: true,
            journal: true,
            finance: true,
            skills: true,
            shop: true,
          });
          setFinancialGoals([]);
        }
      } catch (error) {
        console.error("Ошибка загрузки данных:", error);
      } finally {
        setLoadingCloud(false);
      }
    };
    loadData();
  }, [uid]);

  // === 1.5. ПОЛУЧЕНИЕ ТОКЕНА ПУШЕЙ (ТОЛЬКО 1 РАЗ ПРИ ВХОДЕ, А НЕ НА КАЖДЫЙ КЛИК) ===
  useEffect(() => {
    if (loadingCloud || !uid) return;
    const requestPushToken = async () => {
      try {
        if (!("Notification" in window)) return;
        const permission = await Notification.requestPermission();
        if (permission === "granted") {
          const vapidKey =
            import.meta.env.VITE_FIREBASE_VAPID_KEY ||
            "BJ89spPyHnhmRJQI-FTUHyprd0Dd4O8ufV7SJ5_V_N0rLLSAW40nfqfFYCWwqo7xVebqpkGA587m8xBIFy0PhOc";
          const token = await getToken(messaging, { vapidKey });
          if (token) setFcmToken(token);
        }
      } catch (error) {
        console.warn(
          "Пуш-уведомления недоступны в этом браузере:",
          error.message,
        );
      }
    };
    requestPushToken();
  }, [loadingCloud, uid]);

  // === 2. АВТО-СБРОС ДНЯ В ПОЛНОЧЬ (УМНЫЙ ДОЗОРНЫЙ) ===
  useEffect(() => {
    if (loadingCloud || !user) return;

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

          return prevHabits.map((h) => ({ ...h, isCompleted: false }));
        });

        setUser((prev) => ({ ...prev, lastResetDate: todayStr }));
      }
    };

    checkNewDay();
    const midnightTimer = setInterval(checkNewDay, 60000);
    return () => clearInterval(midnightTimer);
  }, [loadingCloud, user?.lastResetDate]);

  // === 3. БЕЗОПАСНОЕ СОХРАНЕНИЕ С ЗАДЕРЖКОЙ (DEBOUNCE 1 СЕК) ===
  useEffect(() => {
    if (loadingCloud || !user || !uid) return;

    const saveTimer = setTimeout(async () => {
      const playerName = auth.currentUser?.displayName || "Неизвестный Герой";
      const playerEmail = auth.currentUser?.email || "Без почты";

      try {
        // 1. Сохраняем ЛИЧНЫЕ данные в закрытую коллекцию users
        await setDoc(
          doc(db, "users", uid),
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
            transactions,
            journal,
            tutorials,
            financialGoals,
          },
          { merge: true },
        );

        // 2. Сохраняем ТОЛЬКО ПУБЛИЧНЫЕ статы в открытую коллекцию leaderboard для Таверны
        await setDoc(
          doc(db, "leaderboard", uid),
          {
            name: playerName,
            level: Number(user.level) || 1,
            xp: Number(user.xp) || 0,
            gold: Number(user.gold) || 0,
            updatedAt: new Date().toISOString(),
          },
          { merge: true },
        );
      } catch (error) {
        console.error("Ошибка синхронизации с облаком:", error);
      }
    }, 1000);

    return () => clearTimeout(saveTimer);
  }, [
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
    fcmToken,
    uid,
    loadingCloud,
  ]);

  // === 4. ИГРОВЫЕ МЕХАНИКИ ===
  const dismissTutorial = (pageId) => {
    playSound("coin");
    setTutorials((prev) => ({ ...prev, [pageId]: false }));
  };

  const giveReward = (baseXp, goldAmount) => {
    setUser((prev) => {
      const today = new Date().toLocaleDateString("ru-RU");
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const yesterdayStr = yesterday.toLocaleDateString("ru-RU");

      let currentStreak = prev.streak || 0;
      if (prev.lastActiveDate !== today) {
        currentStreak =
          prev.lastActiveDate === yesterdayStr ? currentStreak + 1 : 1;
      }

      const multiplier = Math.min(1 + currentStreak * 0.1, 2);
      let newXp = prev.xp + Math.floor(baseXp * multiplier);
      let newLevel = prev.level;
      let newMaxXp = prev.maxXp;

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

      return {
        ...prev,
        xp: newXp,
        gold: prev.gold + goldAmount,
        level: newLevel,
        maxXp: newMaxXp,
        streak: currentStreak,
        lastActiveDate: today,
      };
    });
  };

  const completeHabit = (id) => {
    const habit = habits.find((h) => h.id === id);
    if (!habit || habit.isCompleted) return;
    setHabits((prev) =>
      prev.map((h) => (h.id === id ? { ...h, isCompleted: true } : h)),
    );
    setUser((prev) => {
      let stats = { ...prev.stats };
      if (habit.stat) stats[habit.stat] = (stats[habit.stat] || 1) + 1;
      return { ...prev, stats, totalTasks: (prev.totalTasks || 0) + 1 };
    });
    playSound("hit");
    giveReward(25, 10);
    setBoss((prev) => {
      if (prev.hp - 25 <= 0) {
        setTimeout(
          () => alert("🎉 БОСС ПОВЕРЖЕН! Ты получаешь 200 XP и 100 🪙!"),
          500,
        );
        giveReward(200, 100);
        return {
          ...prev,
          level: prev.level + 1,
          maxHp: prev.maxHp + 50,
          hp: prev.maxHp + 50,
          name: `Монстр Лени Lvl.${prev.level + 1}`,
        };
      }
      return { ...prev, hp: prev.hp - 25 };
    });
  };

  const addHabit = (title, stat) =>
    setHabits([...habits, { id: Date.now(), title, stat, isCompleted: false }]);
  const deleteHabit = (id) => setHabits(habits.filter((h) => h.id !== id));

  const applyPenalty = (dmg) => {
    playSound("error");
    setUser((prev) => {
      const newHp = Math.max(0, prev.hp - dmg);
      if (newHp === 0) {
        setTimeout(
          () =>
            alert(
              "💀 ТЫ ПОГИБ! Срывы истощили твои силы. Ты теряешь 1 уровень и всё золото, но получаешь второй шанс!",
            ),
          300,
        );
        return {
          ...prev,
          hp: 100,
          gold: 0,
          xp: 0,
          level: Math.max(1, (prev.level || 1) - 1),
        };
      }
      return { ...prev, hp: newHp };
    });
  };

  const buyItem = (item) => {
    if (user.gold >= item.price) {
      playSound("coin");
      setUser((prev) => ({ ...prev, gold: prev.gold - item.price }));
      setInventory((prev) => [...prev, { ...item, instanceId: Date.now() }]);
    } else {
      playSound("error");
    }
  };
  const useItem = (instanceId) =>
    setInventory((prev) =>
      prev.filter((item) => item.instanceId !== instanceId),
    );

  const addShopItem = (title, desc, price, icon) => {
    playSound("coin");
    setShopItems((prev) => [
      {
        id: Date.now().toString(),
        title,
        desc,
        price: Math.max(1, Number(price)),
        icon: icon || "🎁",
      },
      ...prev,
    ]);
  };
  const deleteShopItem = (id) => {
    playSound("error");
    setShopItems((prev) => prev.filter((item) => item.id !== id));
  };

  const addSkill = (title, desc, maxProgress, icon) => {
    playSound("coin");
    const validDays = Math.max(1, Number(maxProgress));
    setSkills((prev) => [
      {
        id: Date.now().toString(),
        title,
        desc,
        progress: 0,
        maxProgress: validDays,
        xpPerStep: 40,
        finalXp: validDays * 20,
        finalGold: validDays * 10,
        icon: icon || "🎯",
        isCompleted: false,
        lastStepDate: null,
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
          giveReward(skill.xpPerStep, 0);
          if (isNowCompleted) giveReward(skill.finalXp, skill.finalGold);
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

  const addTransaction = (type, amount, category, note, account = "Другое") => {
    playSound("coin");
    setTransactions((prev) => [
      {
        id: Date.now(),
        type,
        amount: Math.max(0, Number(amount)),
        category,
        note,
        account,
        date: new Date().toISOString(),
      },
      ...prev,
    ]);
  };
  const deleteTransaction = (id) =>
    setTransactions((prev) => prev.filter((t) => t.id !== id));

  const addFinancialGoal = (title, target) => {
    playSound("coin");
    setFinancialGoals((prev) => [
      {
        id: Date.now().toString(),
        title,
        target: Math.max(1, Number(target)),
        current: 0,
      },
      ...prev,
    ]);
  };
  const updateFinancialGoal = (id, amountToAdd) => {
    playSound("coin");
    setFinancialGoals((prev) =>
      prev.map((g) =>
        g.id === id ? { ...g, current: g.current + Number(amountToAdd) } : g,
      ),
    );
  };
  const deleteFinancialGoal = (id) => {
    playSound("error");
    setFinancialGoals((prev) => prev.filter((g) => g.id !== id));
  };

  const addJournalEntry = (text, mood) => {
    const today = new Date().toLocaleDateString("ru-RU");
    const alreadyWroteToday = journal.some(
      (entry) => new Date(entry.date).toLocaleDateString("ru-RU") === today,
    );
    setJournal((prev) => [
      { id: Date.now(), text, mood, date: new Date().toISOString() },
      ...prev,
    ]);
    if (!alreadyWroteToday) {
      playSound("levelup");
      giveReward(30, 10);
      setTimeout(() => alert("📜 Летопись обновлена! +30 XP."), 300);
    } else {
      playSound("hit");
    }
  };
  const deleteJournalEntry = (id) =>
    setJournal((prev) => prev.filter((e) => e.id !== id));

  if (loadingCloud) {
    return (
      <div
        style={{
          background: "#080a0f",
          height: "100vh",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          color: "#e6a822",
        }}
      >
        ☁️ Синхронизация...
      </div>
    );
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
        buyItem,
        useItem,
        addShopItem,
        deleteShopItem,
        progressSkill,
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
