import { useState, useContext, useMemo, useEffect } from "react";
import { GameContext, toMoney } from "../context/GameContext";
import {
  ACCOUNTS,
  computeBalances,
  expenseByCategory,
  filterByPeriod,
  netReserved,
  sumByType,
} from "../utils/finance";
import { LIMITS, cleanMoney } from "../utils/validation";
import { motion, AnimatePresence } from "framer-motion";
import TutorialBanner from "../ui/TutorialBanner";
import { Icon } from "../ui/Icons";
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

const CATEGORIES = {
  expense: [
    { id: "Продукты", icon: "🛒" },
    { id: "Кафе и развлечения", icon: "☕" },
    { id: "Транспорт", icon: "🚕" },
    { id: "Жилье и связь", icon: "🏠" },
    { id: "Одежда и вещи", icon: "👕" },
    { id: "Подписки и софт", icon: "💻" },
    { id: "Здоровье и спорт", icon: "💊" },
    { id: "Другое", icon: "📦" },
  ],
  income: [
    { id: "Зарплата", icon: "💼" },
    { id: "Фриланс / Проекты", icon: "⚡" },
    { id: "Бизнес / Торговля", icon: "📈" },
    { id: "Стипендия / Кэшбэк", icon: "🎓" },
    { id: "Подарки / Переводы", icon: "🎁" },
    { id: "Другое", icon: "🪙" },
  ],
};

const QUICK_AMOUNTS = [500, 1000, 2000, 5000, 10000];
const PIE_COLORS = [
  "#10B981",
  "#3B82F6",
  "#F59E0B",
  "#FB7185",
  "#6366F1",
  "#14B8A6",
  "#EC4899",
  "#64748B",
];

export default function Finance() {
  const {
    transactions,
    addTransaction,
    deleteTransaction,
    financialGoals,
    addFinancialGoal,
    updateFinancialGoal,
    deleteFinancialGoal,
    theme,
  } = useContext(GameContext);

  const [tab, setTab] = useState("add");
  const [type, setType] = useState("expense");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState(CATEGORIES.expense[0].id);
  const [account, setAccount] = useState("Каспи");
  const [note, setNote] = useState("");
  const [justSaved, setJustSaved] = useState("");
  const [historyLimit, setHistoryLimit] = useState(20);
  useEffect(() => {
    if (!justSaved) return;
    const timer = setTimeout(() => setJustSaved(""), 2500);
    return () => clearTimeout(timer);
  }, [justSaved]);

  const [period, setPeriod] = useState("month");

  const [goalTitle, setGoalTitle] = useState("");
  const [goalTarget, setGoalTarget] = useState("");
  const [depositAmount, setDepositAmount] = useState({});
  const [depositAccount, setDepositAccount] = useState("Каспи");

  const isLight = theme === "light";
  const c = {
    card: isLight ? "#FFFFFF" : "#151921",
    softBg: isLight ? "#F1F5F9" : "#1E2430",
    border: isLight ? "rgba(15, 23, 42, 0.07)" : "rgba(255, 255, 255, 0.07)",
    text: isLight ? "#0F172A" : "#F1F5F9",
    muted: isLight ? "#64748B" : "#8B95A5",
    green: "#10B981",
    red: "#FB7185",
    amber: "#F59E0B",
    blue: "#3B82F6",
  };

  const triggerSave = (chosenCategory) => {
    const cleanAmt = cleanMoney(amount);
    if (cleanAmt <= 0) return;
    const finalCat = chosenCategory || category;
    if (!addTransaction(type, cleanAmt, finalCat, note, account)) return;
    setAmount("");
    setNote("");
    setJustSaved(
      `${type === "income" ? "+" : "−"}${cleanAmt.toLocaleString()} ₸ • ${finalCat} (${account})`,
    );
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    triggerSave(category);
  };

  const handleCategoryTileClick = (catId) => {
    setCategory(catId);
    if (cleanMoney(amount) > 0) {
      triggerSave(catId);
    }
  };

  const handleAddGoal = (e) => {
    e.preventDefault();
    if (!goalTitle.trim() || cleanMoney(goalTarget) <= 0) return;
    if (!addFinancialGoal(goalTitle, goalTarget)) return;
    setGoalTitle("");
    setGoalTarget("");
  };

  // 1. Точный баланс по каждой карте с учетом отложенных в фонды денег ('reserve')
  // Неизвестные счета попадают в «Другое», возвраты из копилок — в плюс.
  const accountBalances = useMemo(
    () => computeBalances(transactions),
    [transactions],
  );

  const totalLiquidCash = useMemo(
    () => accountBalances.reduce((acc, a) => toMoney(acc + a.sum), 0),
    [accountBalances],
  );

  const totalReservedInGoals = useMemo(
    () =>
      financialGoals.reduce((acc, g) => toMoney(acc + toMoney(g.current)), 0),
    [financialGoals],
  );

  // 2. Аналитика и инсайты по периоду.
  // Ключ месяца как строка: новый Date на каждом рендере больше не ломает useMemo.
  const nowKey = (() => {
    const d = new Date();
    return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  })();

  const filteredTx = useMemo(() => {
    const [y, m, d] = nowKey.split("-").map(Number);
    return filterByPeriod(transactions, period, new Date(y, m, d));
  }, [transactions, period, nowKey]);

  const totalIncome = useMemo(() => sumByType(filteredTx, "income"), [filteredTx]);
  const totalExpense = useMemo(
    () => sumByType(filteredTx, "expense"),
    [filteredTx],
  );
  // Чистый перевод в копилки за период: переводы минус возвраты из закрытых фондов.
  const totalReservedPeriod = useMemo(() => netReserved(filteredTx), [filteredTx]);

  const netFlow = toMoney(totalIncome - totalExpense - totalReservedPeriod);

  const pieData = useMemo(() => expenseByCategory(filteredTx), [filteredTx]);

  const insights = useMemo(() => {
    const list = [];
    const dayOfMonth = Math.max(1, Number(nowKey.split("-")[2]) || 1);
    const dailyBurn = Math.round(totalExpense / dayOfMonth);

    if (totalExpense > 0 && period === "month") {
      list.push({
        tag: "Темп трат",
        color: c.blue,
        text: `Средний расход: ${dailyBurn.toLocaleString()} ₸/день (~${(
          dailyBurn * 30
        ).toLocaleString()} ₸ за месяц).`,
      });
    }

    if (pieData.length > 0 && totalExpense > 0) {
      const topCat = pieData[0];
      const share = Math.round((topCat.value / totalExpense) * 100);
      list.push({
        tag: share > 40 ? "Обрати внимание" : "Главная статья",
        color: share > 40 ? c.amber : c.green,
        text: `«${topCat.name}» занимает ${share}% расходов (${topCat.value.toLocaleString()} ₸).`,
      });
    }

    if (totalIncome > 0) {
      const savedRate = Math.round(
        ((totalIncome - totalExpense) / totalIncome) * 100,
      );
      list.push({
        tag: "Сохранение",
        color: savedRate >= 20 ? c.green : c.red,
        text:
          savedRate >= 0
            ? `Удалось сохранить ${savedRate}% от доходов (${toMoney(
                totalIncome - totalExpense,
              ).toLocaleString()} ₸).`
            : `Траты превысили доходы периода на ${Math.abs(
                toMoney(totalIncome - totalExpense),
              ).toLocaleString()} ₸.`,
      });
    }

    return list;
  }, [
    totalExpense,
    totalIncome,
    pieData,
    period,
    nowKey,
    c.blue,
    c.amber,
    c.green,
    c.red,
  ]);

  const barData = [
    { name: "Доход", value: totalIncome, fill: c.green },
    { name: "Расход", value: totalExpense, fill: c.red },
    { name: "В копилки", value: totalReservedPeriod, fill: c.blue },
  ];

  const inputStyle = {
    width: "100%",
    minWidth: 0,
    boxSizing: "border-box",
    padding: "13px 16px",
    borderRadius: "14px",
    border: `1px solid ${c.border}`,
    background: c.softBg,
    color: c.text,
    fontSize: "14px",
    outline: "none",
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      style={{
        padding: "4px 14px 100px 14px",
        maxWidth: "580px",
        margin: "0 auto",
        boxSizing: "border-box",
        overflowX: "hidden",
      }}
    >
      <TutorialBanner
        pageId="finance"
        title="Учет финансов за 2 касания"
        text="Введи сумму и сразу коснись нужной категории — запись сохранится мгновенно. Глубокие графики находятся во вкладке «Анализ»."
      />

      {/* СВОДКА: СВОБОДНО НА КАРТАХ + ОТЛОЖЕНО В КОПИЛКИ */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
          gap: "10px",
          marginBottom: "16px",
        }}
      >
        <div
          style={{
            background: c.card,
            padding: "16px 14px",
            borderRadius: "18px",
            border: `1px solid ${c.border}`,
            minWidth: 0,
          }}
        >
          <div style={{ fontSize: "11px", color: c.muted, fontWeight: "600" }}>
            Свободно на картах
          </div>
          <div
            style={{
              fontSize: "19px",
              fontWeight: "800",
              color: totalLiquidCash >= 0 ? c.text : c.red,
              marginTop: "4px",
              wordBreak: "break-word",
            }}
          >
            {totalLiquidCash.toLocaleString()} ₸
          </div>
        </div>
        <div
          style={{
            background: c.card,
            padding: "16px 14px",
            borderRadius: "18px",
            border: `1px solid ${c.border}`,
            minWidth: 0,
          }}
        >
          <div style={{ fontSize: "11px", color: c.muted, fontWeight: "600" }}>
            В копилках
          </div>
          <div
            style={{
              fontSize: "19px",
              fontWeight: "800",
              color: c.green,
              marginTop: "4px",
              wordBreak: "break-word",
            }}
          >
            {totalReservedInGoals.toLocaleString()} ₸
          </div>
        </div>
      </div>

      {/* ПЕРЕКЛЮЧАТЕЛЬ ВКЛАДОК */}
      <div
        style={{
          display: "flex",
          background: c.card,
          borderRadius: "18px",
          padding: "5px",
          marginBottom: "18px",
          border: `1px solid ${c.border}`,
          gap: "4px",
        }}
      >
        {[
          { id: "add", label: "Быстрый ввод" },
          { id: "accounts", label: "Счета и копилки" },
          { id: "stats", label: "Анализ" },
        ].map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              style={{
                flex: 1,
                minWidth: 0,
                padding: "10px 6px",
                borderRadius: "13px",
                border: "none",
                background: active ? c.softBg : "transparent",
                color: active ? c.text : c.muted,
                fontWeight: active ? "700" : "500",
                fontSize: "12px",
                cursor: "pointer",
              }}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait">
        {/* ВКЛАДКА 1: ВВОД ЗА 2 КАСАНИЯ */}
        {tab === "add" && (
          <motion.div
            key="add"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            <form
              onSubmit={handleFormSubmit}
              style={{
                background: c.card,
                padding: "20px 16px",
                borderRadius: "24px",
                border: `1px solid ${c.border}`,
                boxSizing: "border-box",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  display: "flex",
                  background: c.softBg,
                  borderRadius: "14px",
                  padding: "4px",
                  marginBottom: "16px",
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    setType("expense");
                    setCategory(CATEGORIES.expense[0].id);
                  }}
                  style={{
                    flex: 1,
                    padding: "10px",
                    borderRadius: "11px",
                    border: "none",
                    cursor: "pointer",
                    background: type === "expense" ? c.card : "transparent",
                    color: type === "expense" ? c.text : c.muted,
                    fontWeight: "700",
                    fontSize: "13px",
                  }}
                >
                  Расход (−)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setType("income");
                    setCategory(CATEGORIES.income[0].id);
                  }}
                  style={{
                    flex: 1,
                    padding: "10px",
                    borderRadius: "11px",
                    border: "none",
                    cursor: "pointer",
                    background:
                      type === "income"
                        ? "rgba(16, 185, 129, 0.16)"
                        : "transparent",
                    color: type === "income" ? c.green : c.muted,
                    fontWeight: "700",
                    fontSize: "13px",
                  }}
                >
                  Доход (+)
                </button>
              </div>

              <input
                type="number"
                step="any"
                inputMode="decimal"
                min="0"
                max={LIMITS.money}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0 ₸"
                style={{
                  ...inputStyle,
                  fontSize: "26px",
                  fontWeight: "800",
                  textAlign: "center",
                  marginBottom: "12px",
                  padding: "14px",
                }}
                required
              />

              {/* Быстрые суммы */}
              <div
                style={{
                  display: "flex",
                  justifyContent: "center",
                  gap: "6px",
                  flexWrap: "wrap",
                  marginBottom: "16px",
                }}
              >
                {QUICK_AMOUNTS.map((q) => (
                  <button
                    type="button"
                    key={q}
                    onClick={() =>
                      setAmount((prev) =>
                        String(toMoney((Number(prev) || 0) + q)),
                      )
                    }
                    style={{
                      background: c.softBg,
                      border: "none",
                      color: c.text,
                      borderRadius: "999px",
                      padding: "7px 12px",
                      fontSize: "12px",
                      fontWeight: "600",
                      cursor: "pointer",
                    }}
                  >
                    +{q.toLocaleString()}
                  </button>
                ))}
                {amount && (
                  <button
                    type="button"
                    onClick={() => setAmount("")}
                    style={{
                      background: "transparent",
                      border: `1px solid ${c.border}`,
                      color: c.muted,
                      borderRadius: "999px",
                      padding: "7px 12px",
                      fontSize: "12px",
                      cursor: "pointer",
                    }}
                  >
                    Сброс
                  </button>
                )}
              </div>

              {/* Счет / Карта (теперь с flexWrap, чтобы ничего не обрезалось справа) */}
              <div
                style={{
                  display: "flex",
                  gap: "6px",
                  flexWrap: "wrap",
                  justifyContent: "center",
                  marginBottom: "16px",
                }}
              >
                {ACCOUNTS.map((acc) => {
                  const active = account === acc;
                  return (
                    <button
                      type="button"
                      key={acc}
                      onClick={() => setAccount(acc)}
                      style={{
                        flex: "1 1 auto",
                        minWidth: "78px",
                        padding: "9px 10px",
                        borderRadius: "12px",
                        cursor: "pointer",
                        fontSize: "12px",
                        fontWeight: "600",
                        background: active
                          ? "rgba(16, 185, 129, 0.14)"
                          : c.softBg,
                        color: active ? c.green : c.muted,
                        border: `1px solid ${active ? c.green : "transparent"}`,
                        textAlign: "center",
                      }}
                    >
                      {acc}
                    </button>
                  );
                })}
              </div>

              {/* Заголовок категорий */}
              <div
                style={{
                  fontSize: "12px",
                  color: c.muted,
                  fontWeight: "600",
                  marginBottom: "10px",
                  textAlign: "center",
                }}
              >
                {toMoney(amount) > 0
                  ? "Коснись категории для мгновенного сохранения:"
                  : "Выбери категорию:"}
              </div>

              {/* ИСПРАВЛЕННАЯ СЕТКА КАТЕГОРИЙ: minmax(0, 1fr) + перенос длинных слов */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                  gap: "8px",
                  marginBottom: "16px",
                  width: "100%",
                }}
              >
                {CATEGORIES[type].map((cat) => {
                  const selected = category === cat.id;
                  return (
                    <button
                      type="button"
                      key={cat.id}
                      onClick={() => handleCategoryTileClick(cat.id)}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                        padding: "12px 10px",
                        minWidth: 0,
                        width: "100%",
                        boxSizing: "border-box",
                        borderRadius: "15px",
                        cursor: "pointer",
                        textAlign: "left",
                        background: c.softBg,
                        border: `1.5px solid ${
                          selected ? c.green : "transparent"
                        }`,
                        color: c.text,
                        fontSize: "12.5px",
                        fontWeight: "600",
                        lineHeight: "1.25",
                      }}
                    >
                      <span style={{ fontSize: "17px", flexShrink: 0 }}>
                        {cat.icon}
                      </span>
                      <span
                        style={{
                          minWidth: 0,
                          overflowWrap: "break-word",
                          wordBreak: "break-word",
                        }}
                      >
                        {cat.id}
                      </span>
                    </button>
                  );
                })}
              </div>

              <input
                type="text"
                value={note}
                maxLength={LIMITS.note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Заметка (необязательно)..."
                style={{
                  ...inputStyle,
                  marginBottom: "14px",
                  fontSize: "13px",
                }}
              />

              {justSaved && (
                <div
                  style={{
                    background: "rgba(16, 185, 129, 0.14)",
                    color: c.green,
                    padding: "11px 14px",
                    borderRadius: "14px",
                    fontSize: "13px",
                    fontWeight: "700",
                    marginBottom: "14px",
                    textAlign: "center",
                  }}
                >
                  ✓ Записано: {justSaved}
                </div>
              )}

              <button
                type="submit"
                style={{
                  width: "100%",
                  padding: "14px",
                  borderRadius: "14px",
                  border: "none",
                  background: c.green,
                  color: "#0E1116",
                  fontWeight: "700",
                  fontSize: "14px",
                  cursor: "pointer",
                }}
              >
                Сохранить ({category})
              </button>
            </form>
          </motion.div>
        )}

        {/* ВКЛАДКА 2: СЧЕТА И КОПИЛКИ */}
        {tab === "accounts" && (
          <motion.div
            key="accounts"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                gap: "10px",
                marginBottom: "22px",
              }}
            >
              {accountBalances.map((acc) => (
                <div
                  key={acc.name}
                  style={{
                    background: c.card,
                    padding: "14px",
                    borderRadius: "18px",
                    border: `1px solid ${c.border}`,
                    minWidth: 0,
                  }}
                >
                  <div
                    style={{
                      fontSize: "12px",
                      color: c.muted,
                      marginBottom: "4px",
                    }}
                  >
                    {acc.name}
                  </div>
                  <div
                    style={{
                      fontSize: "16px",
                      fontWeight: "800",
                      color: acc.sum >= 0 ? c.text : c.red,
                      wordBreak: "break-word",
                    }}
                  >
                    {acc.sum.toLocaleString()} ₸
                  </div>
                </div>
              ))}
            </div>

            <div
              style={{
                background: c.card,
                padding: "20px 16px",
                borderRadius: "24px",
                border: `1px solid ${c.border}`,
                boxSizing: "border-box",
              }}
            >
              <div
                style={{
                  fontSize: "16px",
                  fontWeight: "700",
                  color: c.text,
                  marginBottom: "14px",
                }}
              >
                Целевые фонды и копилки
              </div>

              <form
                onSubmit={handleAddGoal}
                style={{
                  display: "flex",
                  gap: "8px",
                  marginBottom: "14px",
                  flexWrap: "wrap",
                }}
              >
                <input
                  type="text"
                  placeholder="На что копим?"
                  value={goalTitle}
                  maxLength={LIMITS.title}
                  onChange={(e) => setGoalTitle(e.target.value)}
                  style={{ ...inputStyle, flex: "2 1 140px" }}
                  required
                />
                <input
                  type="number"
                  placeholder="Цель ₸"
                  inputMode="decimal"
                  min="1"
                  max={LIMITS.money}
                  value={goalTarget}
                  onChange={(e) => setGoalTarget(e.target.value)}
                  style={{ ...inputStyle, flex: "1 1 90px" }}
                  required
                />
                <button
                  type="submit"
                  style={{
                    background: c.green,
                    color: "#0E1116",
                    border: "none",
                    borderRadius: "14px",
                    padding: "12px 18px",
                    fontWeight: "800",
                    cursor: "pointer",
                  }}
                >
                  +
                </button>
              </form>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "8px",
                  marginBottom: "16px",
                  fontSize: "12px",
                  color: c.muted,
                  flexWrap: "wrap",
                }}
              >
                <span>Списывать пополнения со счета:</span>
                <select
                  value={depositAccount}
                  onChange={(e) => setDepositAccount(e.target.value)}
                  style={{
                    background: c.softBg,
                    color: c.text,
                    border: "none",
                    borderRadius: "10px",
                    padding: "6px 10px",
                    fontSize: "12px",
                    fontWeight: "700",
                    outline: "none",
                  }}
                >
                  {ACCOUNTS.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                  <option value="Без списания">Без списания с карты</option>
                </select>
              </div>

              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "12px",
                }}
              >
                {financialGoals.map((goal) => {
                  const percent = Math.min(
                    100,
                    Math.round(
                      (toMoney(goal.current) /
                        Math.max(1, toMoney(goal.target))) *
                        100,
                    ),
                  );
                  return (
                    <div
                      key={goal.id}
                      style={{
                        background: c.softBg,
                        padding: "16px",
                        borderRadius: "18px",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          marginBottom: "6px",
                        }}
                      >
                        <strong style={{ color: c.text, fontSize: "14px" }}>
                          {goal.title}
                        </strong>
                        <button
                          aria-label={`Удалить копилку ${goal.title}`}
                          title="Удалить копилку"
                          onClick={() => {
                            const saved = toMoney(goal.current);
                            const noReturn = depositAccount === "Без списания";
                            const msg =
                              saved > 0
                                ? noReturn
                                  ? `Удалить копилку «${goal.title}»?
Выбрано «Без списания»: ${saved.toLocaleString()} ₸ не вернутся ни на один счёт.`
                                  : `Удалить копилку «${goal.title}»?
${saved.toLocaleString()} ₸ вернутся на счёт «${depositAccount}».`
                                : `Удалить копилку «${goal.title}»?`;
                            if (window.confirm(msg)) {
                              deleteFinancialGoal(goal.id, depositAccount);
                            }
                          }}
                          style={{
                            background: "none",
                            border: "none",
                            color: c.muted,
                            cursor: "pointer",
                          }}
                        >
                          <Icon name="trash" size={14} color={c.muted} />
                        </button>
                      </div>

                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          fontSize: "12px",
                          color: c.muted,
                          marginBottom: "8px",
                          fontWeight: "600",
                        }}
                      >
                        <span style={{ color: c.green }}>
                          {toMoney(goal.current).toLocaleString()} ₸ ({percent}
                          %)
                        </span>
                        <span>
                          из {toMoney(goal.target).toLocaleString()} ₸
                        </span>
                      </div>

                      <div
                        style={{
                          height: "6px",
                          background: c.card,
                          borderRadius: "999px",
                          overflow: "hidden",
                          marginBottom: "12px",
                        }}
                      >
                        <div
                          style={{
                            width: `${percent}%`,
                            height: "100%",
                            background: c.green,
                            borderRadius: "999px",
                            transition: "width 0.3s",
                          }}
                        />
                      </div>

                      <div style={{ display: "flex", gap: "8px" }}>
                        <input
                          type="number"
                          placeholder="Сумма пополнения..."
                          inputMode="decimal"
                          min="0"
                          max={LIMITS.money}
                          value={depositAmount[goal.id] || ""}
                          onChange={(e) =>
                            setDepositAmount({
                              ...depositAmount,
                              [goal.id]: e.target.value,
                            })
                          }
                          style={{
                            ...inputStyle,
                            background: c.card,
                            flex: 1,
                            padding: "10px 12px",
                            fontSize: "13px",
                          }}
                        />
                        <button
                          onClick={() => {
                            if (cleanMoney(depositAmount[goal.id]) > 0) {
                              updateFinancialGoal(
                                goal.id,
                                depositAmount[goal.id],
                                depositAccount,
                              );
                              setDepositAmount({
                                ...depositAmount,
                                [goal.id]: "",
                              });
                            }
                          }}
                          style={{
                            background: c.card,
                            border: `1px solid ${c.border}`,
                            color: c.text,
                            borderRadius: "12px",
                            padding: "0 14px",
                            fontSize: "12px",
                            fontWeight: "700",
                            cursor: "pointer",
                            flexShrink: 0,
                          }}
                        >
                          Отложить
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </motion.div>
        )}

        {/* ВКЛАДКА 3: АНАЛИЗ, ГРАФИКИ И УМНЫЕ ИНСАЙТЫ */}
        {tab === "stats" && (
          <motion.div
            key="stats"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "14px",
              }}
            >
              <span
                style={{ fontSize: "13px", color: c.text, fontWeight: "700" }}
              >
                Период анализа
              </span>
              <div
                style={{
                  display: "flex",
                  gap: "4px",
                  background: c.card,
                  padding: "4px",
                  borderRadius: "12px",
                  border: `1px solid ${c.border}`,
                }}
              >
                <button
                  onClick={() => setPeriod("month")}
                  style={{
                    padding: "6px 12px",
                    borderRadius: "9px",
                    border: "none",
                    fontSize: "12px",
                    fontWeight: "600",
                    cursor: "pointer",
                    background: period === "month" ? c.softBg : "transparent",
                    color: period === "month" ? c.text : c.muted,
                  }}
                >
                  Этот месяц
                </button>
                <button
                  onClick={() => setPeriod("all")}
                  style={{
                    padding: "6px 12px",
                    borderRadius: "9px",
                    border: "none",
                    fontSize: "12px",
                    fontWeight: "600",
                    cursor: "pointer",
                    background: period === "all" ? c.softBg : "transparent",
                    color: period === "all" ? c.text : c.muted,
                  }}
                >
                  Всё время
                </button>
              </div>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                gap: "8px",
                marginBottom: "16px",
              }}
            >
              <div
                style={{
                  background: c.card,
                  padding: "14px 10px",
                  borderRadius: "16px",
                  border: `1px solid ${c.border}`,
                  minWidth: 0,
                }}
              >
                <div
                  style={{
                    fontSize: "11px",
                    color: c.muted,
                    marginBottom: "4px",
                  }}
                >
                  Доход
                </div>
                <div
                  style={{
                    color: c.green,
                    fontWeight: "800",
                    fontSize: "13px",
                    wordBreak: "break-word",
                  }}
                >
                  +{totalIncome.toLocaleString()} ₸
                </div>
              </div>
              <div
                style={{
                  background: c.card,
                  padding: "14px 10px",
                  borderRadius: "16px",
                  border: `1px solid ${c.border}`,
                  minWidth: 0,
                }}
              >
                <div
                  style={{
                    fontSize: "11px",
                    color: c.muted,
                    marginBottom: "4px",
                  }}
                >
                  Расход
                </div>
                <div
                  style={{
                    color: c.red,
                    fontWeight: "800",
                    fontSize: "13px",
                    wordBreak: "break-word",
                  }}
                >
                  −{totalExpense.toLocaleString()} ₸
                </div>
              </div>
              <div
                style={{
                  background: c.card,
                  padding: "14px 10px",
                  borderRadius: "16px",
                  border: `1px solid ${c.border}`,
                  minWidth: 0,
                }}
              >
                <div
                  style={{
                    fontSize: "11px",
                    color: c.muted,
                    marginBottom: "4px",
                  }}
                >
                  Остаток
                </div>
                <div
                  style={{
                    color: netFlow >= 0 ? c.text : c.red,
                    fontWeight: "800",
                    fontSize: "13px",
                    wordBreak: "break-word",
                  }}
                >
                  {netFlow.toLocaleString()} ₸
                </div>
              </div>
            </div>

            {/* АВТОМАТИЧЕСКИЕ ИНСАЙТЫ */}
            {insights.length > 0 && (
              <div
                style={{
                  background: c.card,
                  padding: "18px",
                  borderRadius: "20px",
                  border: `1px solid ${c.border}`,
                  marginBottom: "16px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "8px",
                }}
              >
                <div
                  style={{
                    fontSize: "12px",
                    color: c.muted,
                    fontWeight: "700",
                  }}
                >
                  Наблюдения по бюджету
                </div>
                {insights.map((ins, idx) => (
                  <div
                    key={idx}
                    style={{
                      background: c.softBg,
                      padding: "10px 14px",
                      borderRadius: "12px",
                      fontSize: "12px",
                      lineHeight: "1.45",
                    }}
                  >
                    <span
                      style={{
                        color: ins.color,
                        fontWeight: "700",
                        marginRight: "6px",
                      }}
                    >
                      {ins.tag}:
                    </span>
                    <span style={{ color: c.text }}>{ins.text}</span>
                  </div>
                ))}
              </div>
            )}

            <div
              style={{
                background: c.card,
                padding: "18px",
                borderRadius: "20px",
                border: `1px solid ${c.border}`,
                marginBottom: "16px",
              }}
            >
              <div
                style={{
                  margin: "0 0 12px 0",
                  color: c.text,
                  fontSize: "13px",
                  fontWeight: "700",
                }}
              >
                Баланс потоков
              </div>
              <div style={{ height: "140px" }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={barData}>
                    <XAxis
                      dataKey="name"
                      tick={{ fill: c.muted, fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: "transparent" }}
                      contentStyle={{
                        background: c.card,
                        border: `1px solid ${c.border}`,
                        borderRadius: "12px",
                        color: c.text,
                      }}
                    />
                    <Bar dataKey="value" radius={[8, 8, 8, 8]} barSize={36} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div
              style={{
                background: c.card,
                padding: "18px",
                borderRadius: "20px",
                border: `1px solid ${c.border}`,
                marginBottom: "20px",
              }}
            >
              <div
                style={{
                  margin: "0 0 12px 0",
                  color: c.text,
                  fontSize: "13px",
                  fontWeight: "700",
                }}
              >
                Категории расходов
              </div>
              {pieData.length === 0 ? (
                <p
                  style={{
                    color: c.muted,
                    fontSize: "13px",
                    textAlign: "center",
                    padding: "16px 0",
                  }}
                >
                  Нет расходов за выбранный период
                </p>
              ) : (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "12px",
                    flexWrap: "wrap",
                  }}
                >
                  <div
                    style={{
                      width: "115px",
                      height: "115px",
                      flexShrink: 0,
                      margin: "0 auto",
                    }}
                  >
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={pieData}
                          innerRadius={34}
                          outerRadius={52}
                          paddingAngle={3}
                          dataKey="value"
                          stroke="none"
                        >
                          {pieData.map((_, index) => (
                            <Cell
                              key={`cell-${index}`}
                              fill={PIE_COLORS[index % PIE_COLORS.length]}
                            />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{
                            background: c.card,
                            border: `1px solid ${c.border}`,
                            borderRadius: "12px",
                            color: c.text,
                            fontSize: "12px",
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div style={{ flex: "1 1 160px", minWidth: 0 }}>
                    {pieData.slice(0, 5).map((entry, index) => {
                      const pct =
                        totalExpense > 0
                          ? Math.round((entry.value / totalExpense) * 100)
                          : 0;
                      return (
                        <div
                          key={index}
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            fontSize: "12px",
                            marginBottom: "6px",
                            gap: "8px",
                          }}
                        >
                          <span
                            style={{
                              color: c.text,
                              display: "flex",
                              alignItems: "center",
                              gap: "6px",
                              minWidth: 0,
                            }}
                          >
                            <span
                              style={{
                                width: "8px",
                                height: "8px",
                                borderRadius: "50%",
                                background:
                                  PIE_COLORS[index % PIE_COLORS.length],
                                flexShrink: 0,
                              }}
                            />
                            <span
                              style={{
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap",
                              }}
                            >
                              {entry.name}
                            </span>
                            <span style={{ color: c.muted, flexShrink: 0 }}>
                              ({pct}%)
                            </span>
                          </span>
                          <strong style={{ color: c.text, flexShrink: 0 }}>
                            {entry.value.toLocaleString()} ₸
                          </strong>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div
              style={{
                margin: "0 0 10px 4px",
                color: c.muted,
                fontSize: "13px",
                fontWeight: "600",
              }}
            >
              История записей ({filteredTx.length})
            </div>
            <div
              style={{ display: "flex", flexDirection: "column", gap: "8px" }}
            >
              {filteredTx.slice(0, historyLimit).map((t) => (
                <div
                  key={t.id}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    background: c.card,
                    padding: "14px 16px",
                    borderRadius: "16px",
                    border: `1px solid ${c.border}`,
                    gap: "10px",
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        color: c.text,
                        fontWeight: "600",
                        fontSize: "14px",
                      }}
                    >
                      {t.category}
                    </div>
                    <div
                      style={{
                        color: c.muted,
                        fontSize: "12px",
                        marginTop: "2px",
                        wordBreak: "break-word",
                      }}
                    >
                      {t.account} •{" "}
                      {new Date(t.date).toLocaleDateString("ru-RU")}{" "}
                      {t.note && `• ${t.note}`}
                    </div>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "10px",
                      flexShrink: 0,
                    }}
                  >
                    <span
                      style={{
                        color:
                          t.type === "income" || t.type === "release"
                            ? c.green
                            : t.type === "reserve"
                              ? c.blue
                              : c.text,
                        fontWeight: "700",
                        fontSize: "14px",
                      }}
                    >
                      {t.type === "income" || t.type === "release" ? "+" : "−"}
                      {toMoney(t.amount).toLocaleString()} ₸
                    </span>
                    <button
                      aria-label="Удалить запись"
                      title="Удалить запись"
                      onClick={() => {
                        const label = `${t.category} • ${toMoney(t.amount).toLocaleString()} ₸`;
                        const extra =
                          t.goalId && t.type === "reserve"
                            ? " Сумма вернётся на счёт и спишется из копилки."
                            : "";
                        if (window.confirm(`Удалить запись «${label}»?${extra}`)) {
                          deleteTransaction(t.id);
                        }
                      }}
                      style={{
                        background: "none",
                        border: "none",
                        color: c.muted,
                        opacity: 0.5,
                        fontSize: "14px",
                        cursor: "pointer",
                      }}
                    >
                      ✕
                    </button>
                  </div>
                </div>
              ))}
              {filteredTx.length === 0 && (
                <div
                  style={{
                    color: c.muted,
                    fontSize: "13px",
                    textAlign: "center",
                    padding: "18px 12px",
                    background: c.card,
                    border: `1px dashed ${c.border}`,
                    borderRadius: "16px",
                  }}
                >
                  За этот период записей нет. Добавь доход или расход на вкладке «Запись».
                </div>
              )}
              {filteredTx.length > historyLimit && (
                <button
                  type="button"
                  onClick={() => setHistoryLimit((n) => n + 30)}
                  style={{
                    background: "transparent",
                    border: `1px solid ${c.border}`,
                    color: c.text,
                    borderRadius: "14px",
                    padding: "12px",
                    fontSize: "13px",
                    fontWeight: "700",
                    cursor: "pointer",
                  }}
                >
                  Показать ещё ({filteredTx.length - historyLimit})
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
