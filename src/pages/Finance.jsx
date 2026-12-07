import { useState, useContext, useMemo, useEffect } from "react";
import { GameContext, toMoney } from "../context/GameContext";
import {
  ACCOUNT_NAME_MAX,
  budgetStatus,
  CURRENCIES,
  FALLBACK_ACCOUNT,
  MAX_ACCOUNTS,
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
    editFinancialGoal,
    updateTransaction,
    financeSettings,
    addAccount,
    removeAccount,
    setCurrency,
    setBudget,
    addTransfer,
    notify,
    theme,
  } = useContext(GameContext);
  const { accounts, currency: cur } = financeSettings;

  const [tab, setTab] = useState("add");
  const [type, setType] = useState("expense");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState(CATEGORIES.expense[0].id);
  const [accountChoice, setAccount] = useState(null);
  // Выбранный счёт; если его удалили — первый из списка.
  const account = accounts.includes(accountChoice)
    ? accountChoice
    : accounts[0];
  const [note, setNote] = useState("");
  const [toChoice, setToAccount] = useState(null);
  const toAccount =
    accounts.includes(toChoice) && toChoice !== account
      ? toChoice
      : accounts.find((a) => a !== account) || accounts[0];
  const [budgetCategory, setBudgetCategory] = useState(
    CATEGORIES.expense[0].id,
  );
  const [budgetLimit, setBudgetLimit] = useState("");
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
  const [depositChoice, setDepositAccount] = useState(null);
  const depositAccount =
    depositChoice === "Без списания" || accounts.includes(depositChoice)
      ? depositChoice
      : accounts[0];
  const [newAccountName, setNewAccountName] = useState("");
  const [editingGoalId, setEditingGoalId] = useState(null);
  const [goalDraft, setGoalDraft] = useState({ title: "", target: "" });
  const [editingTxId, setEditingTxId] = useState(null);
  const [txDraft, setTxDraft] = useState({});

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
    if (type === "transfer") {
      if (!addTransfer(account, toAccount, cleanAmt, note)) return;
      setAmount("");
      setNote("");
      setJustSaved(
        `↔ ${cleanAmt.toLocaleString()} ${cur} • ${account} → ${toAccount}`,
      );
      return;
    }
    const finalCat = chosenCategory || category;
    if (!addTransaction(type, cleanAmt, finalCat, note, account)) return;
    setAmount("");
    setNote("");
    // Предупреждение о бюджете категории.
    const limit = financeSettings.budgets?.[finalCat];
    if (type === "expense" && limit) {
      const before =
        budgetStatus(transactions, { [finalCat]: limit })[0]?.spent || 0;
      const spent = toMoney(before + cleanAmt);
      const percent = Math.round((spent / limit) * 100);
      if (percent >= 100) {
        notify(
          `Бюджет «${finalCat}» превышен: ${spent.toLocaleString()} из ${limit.toLocaleString()} ${cur}`,
          "warning",
        );
      } else if (percent >= 80) {
        notify(`Бюджет «${finalCat}»: уже ${percent}%`, "info");
      }
    }
    setJustSaved(
      `${type === "income" ? "+" : "−"}${cleanAmt.toLocaleString()} ${cur} • ${finalCat} (${account})`,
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
    () => computeBalances(transactions, accounts),
    [transactions, accounts],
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

  const totalIncome = useMemo(
    () => sumByType(filteredTx, "income"),
    [filteredTx],
  );
  const totalExpense = useMemo(
    () => sumByType(filteredTx, "expense"),
    [filteredTx],
  );
  // Чистый перевод в копилки за период: переводы минус возвраты из закрытых фондов.
  const totalReservedPeriod = useMemo(
    () => netReserved(filteredTx),
    [filteredTx],
  );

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
        text: `Средний расход: ${dailyBurn.toLocaleString()} ${cur}/день (~${(
          dailyBurn * 30
        ).toLocaleString()} ${cur} за месяц).`,
      });
    }

    if (pieData.length > 0 && totalExpense > 0) {
      const topCat = pieData[0];
      const share = Math.round((topCat.value / totalExpense) * 100);
      list.push({
        tag: share > 40 ? "Обрати внимание" : "Главная статья",
        color: share > 40 ? c.amber : c.green,
        text: `«${topCat.name}» занимает ${share}% расходов (${topCat.value.toLocaleString()} ${cur}).`,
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
              ).toLocaleString()} ${cur}).`
            : `Траты превысили доходы периода на ${Math.abs(
                toMoney(totalIncome - totalExpense),
              ).toLocaleString()} ${cur}.`,
      });
    }

    return list;
  }, [
    totalExpense,
    totalIncome,
    pieData,
    period,
    nowKey,
    cur,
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

  const budgets = budgetStatus(transactions, financeSettings.budgets);

  const handleAddAccount = (e) => {
    e.preventDefault();
    if (!newAccountName.trim()) return;
    if (addAccount(newAccountName)) setNewAccountName("");
  };

  const startGoalEdit = (goal) => {
    setEditingGoalId(goal.id);
    setGoalDraft({
      title: goal.title || "",
      target: String(toMoney(goal.target)),
    });
  };

  const saveGoalEdit = (e) => {
    e.preventDefault();
    if (editFinancialGoal(editingGoalId, goalDraft) !== false)
      setEditingGoalId(null);
  };

  const startTxEdit = (t) => {
    setEditingTxId(t.id);
    setTxDraft({
      type: t.type,
      amount: String(toMoney(t.amount)),
      category: t.category || "Другое",
      account: accounts.includes(t.account) ? t.account : FALLBACK_ACCOUNT,
      note: t.note || "",
    });
  };

  const saveTxEdit = (e) => {
    e.preventDefault();
    if (updateTransaction(editingTxId, txDraft) !== false) setEditingTxId(null);
  };

  const iconBtn = {
    background: "none",
    border: "none",
    color: c.muted,
    opacity: 0.6,
    fontSize: "14px",
    cursor: "pointer",
    padding: "2px 4px",
    lineHeight: 1,
  };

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
        text="Сумма → тап по категории. Готово."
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
            На счетах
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
            {totalLiquidCash.toLocaleString()} {cur}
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
            {totalReservedInGoals.toLocaleString()} {cur}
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
          { id: "add", label: "Запись" },
          { id: "accounts", label: "Счета" },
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
                <button
                  type="button"
                  onClick={() => setType("transfer")}
                  style={{
                    flex: 1,
                    padding: "10px",
                    borderRadius: "11px",
                    border: "none",
                    cursor: "pointer",
                    background:
                      type === "transfer"
                        ? "rgba(59, 130, 246, 0.16)"
                        : "transparent",
                    color: type === "transfer" ? c.blue : c.muted,
                    fontWeight: "700",
                    fontSize: "13px",
                  }}
                >
                  Перевод ↔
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
                placeholder={`0 ${cur}`}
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
                {accounts.map((acc) => {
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

              {type === "transfer" && (
                <>
                  <div
                    style={{
                      fontSize: "12px",
                      color: c.muted,
                      fontWeight: "600",
                      marginBottom: "8px",
                      textAlign: "center",
                    }}
                  >
                    ↓ Куда
                  </div>
                  <div
                    style={{
                      display: "flex",
                      gap: "6px",
                      flexWrap: "wrap",
                      justifyContent: "center",
                      marginBottom: "16px",
                    }}
                  >
                    {accounts
                      .filter((acc) => acc !== account)
                      .map((acc) => {
                        const active = toAccount === acc;
                        return (
                          <button
                            type="button"
                            key={acc}
                            onClick={() => setToAccount(acc)}
                            style={{
                              flex: "1 1 auto",
                              minWidth: "78px",
                              padding: "9px 10px",
                              borderRadius: "12px",
                              cursor: "pointer",
                              fontSize: "12px",
                              fontWeight: "600",
                              background: active
                                ? "rgba(59, 130, 246, 0.14)"
                                : c.softBg,
                              color: active ? c.blue : c.muted,
                              border: `1px solid ${active ? c.blue : "transparent"}`,
                            }}
                          >
                            {acc}
                          </button>
                        );
                      })}
                  </div>
                </>
              )}

              {type !== "transfer" && (
                <>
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
                    {toMoney(amount) > 0 ? "Тап — сохранить" : "Категория"}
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
                </>
              )}

              <input
                type="text"
                value={note}
                maxLength={LIMITS.note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Заметка"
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
                {type === "transfer"
                  ? `Перевести: ${account} → ${toAccount}`
                  : `Сохранить (${category})`}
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
                      display: "flex",
                      justifyContent: "space-between",
                      gap: "6px",
                    }}
                  >
                    <span
                      style={{
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {acc.name}
                    </span>
                    {acc.name !== FALLBACK_ACCOUNT && acc.sum === 0 && (
                      <button
                        type="button"
                        aria-label={`Удалить счёт ${acc.name}`}
                        title="Удалить пустой счёт"
                        onClick={() => {
                          if (window.confirm(`Удалить счёт «${acc.name}»?`)) {
                            removeAccount(acc.name);
                          }
                        }}
                        style={{ ...iconBtn, fontSize: "12px", padding: 0 }}
                      >
                        ✕
                      </button>
                    )}
                  </div>
                  <div
                    style={{
                      fontSize: "16px",
                      fontWeight: "800",
                      color: acc.sum >= 0 ? c.text : c.red,
                      wordBreak: "break-word",
                    }}
                  >
                    {acc.sum.toLocaleString()} {cur}
                  </div>
                </div>
              ))}
            </div>

            <div
              style={{
                display: "flex",
                gap: "8px",
                flexWrap: "wrap",
                alignItems: "center",
                marginBottom: "22px",
              }}
            >
              {accounts.length < MAX_ACCOUNTS && (
                <form
                  onSubmit={handleAddAccount}
                  style={{ display: "flex", gap: "8px", flex: "1 1 200px" }}
                >
                  <input
                    type="text"
                    aria-label="Название нового счёта"
                    placeholder="Новый счёт"
                    maxLength={ACCOUNT_NAME_MAX}
                    value={newAccountName}
                    onChange={(e) => setNewAccountName(e.target.value)}
                    style={{ ...inputStyle, padding: "10px 14px" }}
                  />
                  <button
                    type="submit"
                    style={{
                      background: c.softBg,
                      color: c.text,
                      border: "none",
                      borderRadius: "12px",
                      padding: "0 14px",
                      fontWeight: 700,
                      cursor: "pointer",
                      flexShrink: 0,
                    }}
                  >
                    + Счёт
                  </button>
                </form>
              )}
              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                  fontSize: "12px",
                  color: c.muted,
                }}
              >
                Валюта
                <select
                  value={cur}
                  onChange={(e) => setCurrency(e.target.value)}
                  style={{
                    background: c.softBg,
                    color: c.text,
                    border: "none",
                    borderRadius: "10px",
                    padding: "8px 10px",
                    fontSize: "13px",
                    fontWeight: 700,
                    outline: "none",
                  }}
                >
                  {CURRENCIES.map((cc) => (
                    <option key={cc} value={cc}>
                      {cc}
                    </option>
                  ))}
                </select>
              </label>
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
                Копилки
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
                  placeholder={`Цель ${cur}`}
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
                <span>Пополнять со счёта</span>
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
                  {accounts.map((a) => (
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
                        <div style={{ display: "flex", gap: "4px" }}>
                          <button
                            type="button"
                            aria-label={`Изменить копилку ${goal.title}`}
                            title="Изменить копилку"
                            onClick={() => startGoalEdit(goal)}
                            style={iconBtn}
                          >
                            ✎
                          </button>
                          <button
                            aria-label={`Удалить копилку ${goal.title}`}
                            title="Удалить копилку"
                            onClick={() => {
                              const saved = toMoney(goal.current);
                              const noReturn =
                                depositAccount === "Без списания";
                              const msg =
                                saved > 0
                                  ? noReturn
                                    ? `Удалить копилку «${goal.title}»?
Выбрано «Без списания»: ${saved.toLocaleString()} ${cur} не вернутся ни на один счёт.`
                                    : `Удалить копилку «${goal.title}»?
${saved.toLocaleString()} ${cur} вернутся на счёт «${depositAccount}».`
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
                      </div>

                      {editingGoalId === goal.id && (
                        <form
                          onSubmit={saveGoalEdit}
                          style={{
                            display: "flex",
                            gap: "8px",
                            flexWrap: "wrap",
                            marginBottom: "10px",
                          }}
                        >
                          <input
                            type="text"
                            aria-label="Название копилки"
                            value={goalDraft.title}
                            maxLength={LIMITS.title}
                            onChange={(e) =>
                              setGoalDraft({
                                ...goalDraft,
                                title: e.target.value,
                              })
                            }
                            style={{
                              ...inputStyle,
                              background: c.card,
                              flex: "2 1 140px",
                            }}
                            required
                          />
                          <input
                            type="number"
                            aria-label="Цель копилки"
                            inputMode="decimal"
                            min="1"
                            max={LIMITS.money}
                            value={goalDraft.target}
                            onChange={(e) =>
                              setGoalDraft({
                                ...goalDraft,
                                target: e.target.value,
                              })
                            }
                            style={{
                              ...inputStyle,
                              background: c.card,
                              flex: "1 1 90px",
                            }}
                            required
                          />
                          <div
                            style={{
                              display: "flex",
                              gap: "6px",
                              flex: "1 1 100%",
                            }}
                          >
                            <button
                              type="button"
                              onClick={() => setEditingGoalId(null)}
                              style={{
                                flex: 1,
                                background: c.card,
                                color: c.muted,
                                border: "none",
                                borderRadius: "12px",
                                padding: "10px",
                                fontWeight: 600,
                                cursor: "pointer",
                              }}
                            >
                              Отмена
                            </button>
                            <button
                              type="submit"
                              style={{
                                flex: 2,
                                background: c.green,
                                color: "#0E1116",
                                border: "none",
                                borderRadius: "12px",
                                padding: "10px",
                                fontWeight: 700,
                                cursor: "pointer",
                              }}
                            >
                              Сохранить
                            </button>
                          </div>
                        </form>
                      )}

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
                          {toMoney(goal.current).toLocaleString()} {cur} (
                          {percent}
                          %)
                        </span>
                        <span>
                          из {toMoney(goal.target).toLocaleString()} {cur}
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
                          placeholder="Сумма"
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
                Период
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
                  +{totalIncome.toLocaleString()} {cur}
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
                  −{totalExpense.toLocaleString()} {cur}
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
                  {netFlow.toLocaleString()} {cur}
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
                  Выводы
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
                Доходы и расходы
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
                            {entry.value.toLocaleString()} {cur}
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
                background: c.card,
                padding: "18px 16px",
                borderRadius: "22px",
                border: `1px solid ${c.border}`,
                marginBottom: "18px",
              }}
            >
              <div
                style={{
                  fontSize: "14px",
                  fontWeight: "700",
                  color: c.text,
                  marginBottom: "12px",
                }}
              >
                Бюджеты на месяц
              </div>
              {budgets.length === 0 && (
                <div
                  style={{
                    color: c.muted,
                    fontSize: "12px",
                    marginBottom: "12px",
                  }}
                >
                  Задай лимит на категорию — предупредим на 80% и при
                  превышении.
                </div>
              )}
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "12px",
                  marginBottom: "14px",
                }}
              >
                {budgets.map((b) => {
                  const color =
                    b.percent >= 100
                      ? c.red
                      : b.percent >= 80
                        ? c.amber
                        : c.green;
                  return (
                    <div key={b.category}>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          gap: "8px",
                          fontSize: "12px",
                          marginBottom: "6px",
                        }}
                      >
                        <span style={{ color: c.text, fontWeight: 600 }}>
                          {b.category}
                        </span>
                        <span
                          style={{
                            color,
                            fontWeight: 700,
                            whiteSpace: "nowrap",
                          }}
                        >
                          {b.spent.toLocaleString()} /{" "}
                          {b.limit.toLocaleString()} {cur}
                          <button
                            type="button"
                            aria-label={`Убрать бюджет ${b.category}`}
                            title="Убрать бюджет"
                            onClick={() => setBudget(b.category, 0)}
                            style={{
                              ...iconBtn,
                              fontSize: "11px",
                              marginLeft: "4px",
                            }}
                          >
                            ✕
                          </button>
                        </span>
                      </div>
                      <div
                        style={{
                          height: "6px",
                          background: c.softBg,
                          borderRadius: "999px",
                          overflow: "hidden",
                        }}
                      >
                        <div
                          style={{
                            width: `${Math.min(100, b.percent)}%`,
                            height: "100%",
                            background: color,
                            borderRadius: "999px",
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (cleanMoney(budgetLimit) <= 0) return;
                  if (setBudget(budgetCategory, budgetLimit))
                    setBudgetLimit("");
                }}
                style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}
              >
                <select
                  aria-label="Категория бюджета"
                  value={budgetCategory}
                  onChange={(e) => setBudgetCategory(e.target.value)}
                  style={{
                    ...inputStyle,
                    flex: "2 1 140px",
                    padding: "10px 12px",
                  }}
                >
                  {CATEGORIES.expense.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.icon} {cat.id}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  aria-label="Лимит в месяц"
                  inputMode="decimal"
                  min="1"
                  max={LIMITS.money}
                  placeholder={`Лимит ${cur}`}
                  value={budgetLimit}
                  onChange={(e) => setBudgetLimit(e.target.value)}
                  style={{
                    ...inputStyle,
                    flex: "1 1 90px",
                    padding: "10px 12px",
                  }}
                />
                <button
                  type="submit"
                  style={{
                    background: c.green,
                    color: "#0E1116",
                    border: "none",
                    borderRadius: "12px",
                    padding: "0 16px",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  Задать
                </button>
              </form>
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
              {filteredTx.slice(0, historyLimit).map((t) =>
                editingTxId === t.id ? (
                  <form
                    key={t.id}
                    onSubmit={saveTxEdit}
                    style={{
                      background: c.card,
                      padding: "14px",
                      borderRadius: "16px",
                      border: `1px solid ${c.green}`,
                      display: "flex",
                      flexDirection: "column",
                      gap: "8px",
                    }}
                  >
                    {["reserve", "release", "transfer"].includes(t.type) ? (
                      <div style={{ color: c.muted, fontSize: "12px" }}>
                        {t.category} · {toMoney(t.amount).toLocaleString()}{" "}
                        {cur}. У перевода меняется только заметка — чтобы не
                        разъехались счета.
                      </div>
                    ) : (
                      <>
                        <div style={{ display: "flex", gap: "6px" }}>
                          {["expense", "income"].map((ty) => (
                            <button
                              type="button"
                              key={ty}
                              aria-pressed={txDraft.type === ty}
                              onClick={() =>
                                setTxDraft({
                                  ...txDraft,
                                  type: ty,
                                  category: CATEGORIES[ty].some(
                                    (cat) => cat.id === txDraft.category,
                                  )
                                    ? txDraft.category
                                    : CATEGORIES[ty][0].id,
                                })
                              }
                              style={{
                                flex: 1,
                                padding: "8px",
                                borderRadius: "10px",
                                border: "none",
                                cursor: "pointer",
                                fontSize: "12px",
                                fontWeight: 700,
                                background:
                                  txDraft.type === ty
                                    ? ty === "income"
                                      ? "rgba(16, 185, 129, 0.16)"
                                      : "rgba(251, 113, 133, 0.16)"
                                    : c.softBg,
                                color:
                                  txDraft.type === ty
                                    ? ty === "income"
                                      ? c.green
                                      : c.red
                                    : c.muted,
                              }}
                            >
                              {ty === "income" ? "Доход" : "Расход"}
                            </button>
                          ))}
                        </div>
                        <input
                          type="number"
                          aria-label="Сумма"
                          inputMode="decimal"
                          min="0"
                          max={LIMITS.money}
                          value={txDraft.amount}
                          onChange={(e) =>
                            setTxDraft({ ...txDraft, amount: e.target.value })
                          }
                          style={inputStyle}
                          required
                        />
                        <div style={{ display: "flex", gap: "8px" }}>
                          <select
                            aria-label="Категория"
                            value={txDraft.category}
                            onChange={(e) =>
                              setTxDraft({
                                ...txDraft,
                                category: e.target.value,
                              })
                            }
                            style={{ ...inputStyle, padding: "10px 12px" }}
                          >
                            {[
                              ...CATEGORIES[
                                txDraft.type === "income" ? "income" : "expense"
                              ].map((cat) => cat.id),
                              ...(CATEGORIES[
                                txDraft.type === "income" ? "income" : "expense"
                              ].some((cat) => cat.id === txDraft.category)
                                ? []
                                : [txDraft.category]),
                            ].map((id) => (
                              <option key={id} value={id}>
                                {id}
                              </option>
                            ))}
                          </select>
                          <select
                            aria-label="Счёт"
                            value={txDraft.account}
                            onChange={(e) =>
                              setTxDraft({
                                ...txDraft,
                                account: e.target.value,
                              })
                            }
                            style={{ ...inputStyle, padding: "10px 12px" }}
                          >
                            {accounts.map((a) => (
                              <option key={a} value={a}>
                                {a}
                              </option>
                            ))}
                          </select>
                        </div>
                      </>
                    )}
                    <input
                      type="text"
                      aria-label="Заметка"
                      placeholder="Заметка"
                      maxLength={LIMITS.note}
                      value={txDraft.note}
                      onChange={(e) =>
                        setTxDraft({ ...txDraft, note: e.target.value })
                      }
                      style={inputStyle}
                    />
                    <div style={{ display: "flex", gap: "8px" }}>
                      <button
                        type="button"
                        onClick={() => setEditingTxId(null)}
                        style={{
                          flex: 1,
                          background: c.softBg,
                          color: c.muted,
                          border: "none",
                          borderRadius: "12px",
                          padding: "10px",
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        Отмена
                      </button>
                      <button
                        type="submit"
                        style={{
                          flex: 2,
                          background: c.green,
                          color: "#0E1116",
                          border: "none",
                          borderRadius: "12px",
                          padding: "10px",
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        Сохранить
                      </button>
                    </div>
                  </form>
                ) : (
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
                        {t.type === "transfer"
                          ? `${t.account} → ${t.toAccount}`
                          : t.account}{" "}
                        • {new Date(t.date).toLocaleDateString("ru-RU")}{" "}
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
                              : t.type === "reserve" || t.type === "transfer"
                                ? c.blue
                                : c.text,
                          fontWeight: "700",
                          fontSize: "14px",
                        }}
                      >
                        {t.type === "transfer"
                          ? "↔ "
                          : t.type === "income" || t.type === "release"
                            ? "+"
                            : "−"}
                        {toMoney(t.amount).toLocaleString()} {cur}
                      </span>
                      <button
                        type="button"
                        aria-label="Изменить запись"
                        title="Изменить запись"
                        onClick={() => startTxEdit(t)}
                        style={iconBtn}
                      >
                        ✎
                      </button>
                      <button
                        aria-label="Удалить запись"
                        title="Удалить запись"
                        onClick={() => {
                          const label = `${t.category} • ${toMoney(t.amount).toLocaleString()} ${cur}`;
                          const extra =
                            t.goalId && t.type === "reserve"
                              ? " Сумма вернётся на счёт и спишется из копилки."
                              : "";
                          if (
                            window.confirm(`Удалить запись «${label}»?${extra}`)
                          ) {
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
                ),
              )}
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
                  Пока пусто. Добавь запись на вкладке «Запись».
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
