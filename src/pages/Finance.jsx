import { useState, useContext } from "react";
import { GameContext } from "../context/GameContext";
import { motion, AnimatePresence } from "framer-motion";
import TutorialBanner from "../ui/TutorialBanner";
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
  income: ["Зарплата", "Бизнес", "Подарки", "Кэшбэк", "Другое"],
  expense: [
    "Продукты",
    "Кафе и развлечения",
    "Транспорт",
    "Жилье",
    "Одежда",
    "Подписки",
    "Здоровье",
    "Другое",
  ],
};

const ACCOUNTS = ["Каспи", "Фридом", "Халык", "Наличными", "Другое"];
const PIE_COLORS = [
  "#10b981",
  "#3b82f6",
  "#f59e0b",
  "#ef4444",
  "#8b5cf6",
  "#ec4899",
  "#14b8a6",
  "#64748b",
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

  // ИЗМЕНЕНИЕ: Теперь по умолчанию открывается вкладка добавления операции ('add')
  const [tab, setTab] = useState("add");

  // Стейты для новой транзакции
  const [type, setType] = useState("expense");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState(CATEGORIES.expense[0]);
  const [account, setAccount] = useState("Каспи");
  const [note, setNote] = useState("");

  // Стейты для новой цели
  const [goalTitle, setGoalTitle] = useState("");
  const [goalTarget, setGoalTarget] = useState("");
  const [depositAmount, setDepositAmount] = useState({});

  const isLight = theme === "light";
  const c = {
    bg: isLight ? "#f8fafc" : "#080a0f",
    card: isLight ? "#ffffff" : "#12151c",
    text: isLight ? "#0f172a" : "#fff",
    muted: isLight ? "#64748b" : "#888",
    border: isLight ? "#e2e8f0" : "#1f232b",
    green: "#10b981",
    red: "#ef4444",
    input: isLight ? "#f1f5f9" : "#1a1d24",
  };

  const handleAdd = (e) => {
    e.preventDefault();
    if (!amount || amount <= 0) return;
    addTransaction(type, amount, category, note, account);
    setAmount("");
    setNote("");
    // После добавления можно оставить юзера здесь же, либо перекинуть в статистику.
    // Оставляем здесь, вдруг он хочет добавить еще одну трату.
  };

  const handleAddGoal = (e) => {
    e.preventDefault();
    if (!goalTitle || !goalTarget) return;
    addFinancialGoal(goalTitle, goalTarget);
    setGoalTitle("");
    setGoalTarget("");
  };

  // ВЫЧИСЛЕНИЯ СТАТИСТИКИ
  const totalIncome = transactions
    .filter((t) => t.type === "income")
    .reduce((acc, t) => acc + t.amount, 0);
  const totalExpense = transactions
    .filter((t) => t.type === "expense")
    .reduce((acc, t) => acc + t.amount, 0);
  const balance = totalIncome - totalExpense;

  // ВЫЧИСЛЕНИЯ ОСТАТКОВ ПО СЧЕТАМ
  const accountBalances = ACCOUNTS.map((accName) => {
    const sum = transactions
      .filter((t) => (t.account || "Другое") === accName)
      .reduce(
        (acc, t) => acc + (t.type === "income" ? t.amount : -t.amount),
        0,
      );
    return { name: accName, sum };
  });

  // ДАННЫЕ ДЛЯ ГРАФИКОВ
  const barData = [
    { name: "Доход", value: totalIncome, fill: c.green },
    { name: "Расход", value: totalExpense, fill: c.red },
  ];

  const expensesByCategory = transactions
    .filter((t) => t.type === "expense")
    .reduce((acc, t) => {
      acc[t.category] = (acc[t.category] || 0) + t.amount;
      return acc;
    }, {});

  const pieData = Object.keys(expensesByCategory)
    .map((key) => ({ name: key, value: expensesByCategory[key] }))
    .sort((a, b) => b.value - a.value);

  const inputStyle = {
    width: "100%",
    padding: "10px",
    borderRadius: "8px",
    border: `1px solid ${c.border}`,
    background: c.input,
    color: c.text,
    fontSize: "14px",
    marginBottom: "10px",
    boxSizing: "border-box",
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      style={{
        padding: "10px",
        maxWidth: "600px",
        margin: "0 auto",
        fontFamily: "sans-serif",
      }}
    >
      <TutorialBanner
        pageId="finance"
        icon="🏦"
        title="Королевская Казна"
        text="Управляй реальными деньгами. Выбирай банк при оплате, копи на квартиру и следи за красивой статистикой!"
      />

      {/* ИЗМЕНЕНИЕ: Поменяли порядок кнопок (Операция -> Счета -> Статистика) */}
      <div
        style={{
          display: "flex",
          background: c.card,
          borderRadius: "12px",
          padding: "4px",
          marginBottom: "15px",
          border: `1px solid ${c.border}`,
        }}
      >
        <button
          onClick={() => setTab("add")}
          style={{
            flex: 1,
            padding: "8px",
            borderRadius: "8px",
            border: "none",
            background: tab === "add" ? "#8b5cf6" : "transparent",
            color: tab === "add" ? "#fff" : c.muted,
            fontWeight: "bold",
            fontSize: "13px",
            transition: "0.2s",
          }}
        >
          + Операция
        </button>
        <button
          onClick={() => setTab("accounts")}
          style={{
            flex: 1,
            padding: "8px",
            borderRadius: "8px",
            border: "none",
            background: tab === "accounts" ? "#3b82f6" : "transparent",
            color: tab === "accounts" ? "#fff" : c.muted,
            fontWeight: "bold",
            fontSize: "13px",
            transition: "0.2s",
          }}
        >
          Счета и Цели
        </button>
        <button
          onClick={() => setTab("stats")}
          style={{
            flex: 1,
            padding: "8px",
            borderRadius: "8px",
            border: "none",
            background: tab === "stats" ? c.green : "transparent",
            color: tab === "stats" ? "#fff" : c.muted,
            fontWeight: "bold",
            fontSize: "13px",
            transition: "0.2s",
          }}
        >
          Статистика
        </button>
      </div>

      <AnimatePresence mode="wait">
        {/* ВКЛАДКА: ДОБАВЛЕНИЕ ОПЕРАЦИИ */}
        {tab === "add" && (
          <motion.div
            key="add"
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0 }}
          >
            <form
              onSubmit={handleAdd}
              style={{
                background: c.card,
                padding: "20px",
                borderRadius: "16px",
                border: `1px solid ${c.border}`,
              }}
            >
              <div
                style={{
                  display: "flex",
                  background: c.input,
                  borderRadius: "8px",
                  padding: "4px",
                  marginBottom: "15px",
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    setType("expense");
                    setCategory(CATEGORIES.expense[0]);
                  }}
                  style={{
                    flex: 1,
                    padding: "8px",
                    borderRadius: "6px",
                    border: "none",
                    background: type === "expense" ? c.red : "transparent",
                    color: type === "expense" ? "#fff" : c.muted,
                    fontWeight: "bold",
                    fontSize: "13px",
                  }}
                >
                  Расход
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setType("income");
                    setCategory(CATEGORIES.income[0]);
                  }}
                  style={{
                    flex: 1,
                    padding: "8px",
                    borderRadius: "6px",
                    border: "none",
                    background: type === "income" ? c.green : "transparent",
                    color: type === "income" ? "#fff" : c.muted,
                    fontWeight: "bold",
                    fontSize: "13px",
                  }}
                >
                  Доход
                </button>
              </div>

              <label
                style={{
                  fontSize: "12px",
                  color: c.muted,
                  display: "block",
                  marginBottom: "4px",
                }}
              >
                Откуда / Куда (Банк)
              </label>
              <select
                value={account}
                onChange={(e) => setAccount(e.target.value)}
                style={inputStyle}
              >
                {ACCOUNTS.map((acc) => (
                  <option key={acc} value={acc}>
                    {acc}
                  </option>
                ))}
              </select>

              <label
                style={{
                  fontSize: "12px",
                  color: c.muted,
                  display: "block",
                  marginBottom: "4px",
                }}
              >
                Сумма (₸)
              </label>
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0"
                style={{ ...inputStyle, fontSize: "18px", fontWeight: "bold" }}
                required
              />

              <label
                style={{
                  fontSize: "12px",
                  color: c.muted,
                  display: "block",
                  marginBottom: "4px",
                }}
              >
                Категория
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                style={inputStyle}
              >
                {CATEGORIES[type].map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              <label
                style={{
                  fontSize: "12px",
                  color: c.muted,
                  display: "block",
                  marginBottom: "4px",
                }}
              >
                Комментарий (необязательно)
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="За что именно..."
                style={inputStyle}
              />

              <button
                type="submit"
                style={{
                  width: "100%",
                  padding: "12px",
                  borderRadius: "8px",
                  border: "none",
                  background: "#8b5cf6",
                  color: "#fff",
                  fontWeight: "bold",
                  fontSize: "15px",
                  marginTop: "10px",
                  cursor: "pointer",
                }}
              >
                Добавить запись
              </button>
            </form>
          </motion.div>
        )}

        {/* ВКЛАДКА: СЧЕТА И ЦЕЛИ */}
        {tab === "accounts" && (
          <motion.div
            key="accounts"
            initial={{ opacity: 0, x: 0 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0 }}
          >
            <h4
              style={{
                margin: "0 0 10px 5px",
                color: c.text,
                fontSize: "14px",
              }}
            >
              Мои Счета
            </h4>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(100px, 1fr))",
                gap: "8px",
                marginBottom: "20px",
              }}
            >
              {accountBalances.map((acc) => (
                <div
                  key={acc.name}
                  style={{
                    background: c.card,
                    padding: "12px",
                    borderRadius: "12px",
                    border: `1px solid ${c.border}`,
                    textAlign: "center",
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
                      fontSize: "14px",
                      fontWeight: "bold",
                      color: acc.sum >= 0 ? c.text : c.red,
                    }}
                  >
                    {acc.sum.toLocaleString()} ₸
                  </div>
                </div>
              ))}
            </div>

            <h4
              style={{
                margin: "0 0 10px 5px",
                color: c.text,
                fontSize: "14px",
              }}
            >
              Копилка (Квартира, Машина)
            </h4>

            <form
              onSubmit={handleAddGoal}
              style={{ display: "flex", gap: "8px", marginBottom: "15px" }}
            >
              <input
                type="text"
                placeholder="Название (Квартира)"
                value={goalTitle}
                onChange={(e) => setGoalTitle(e.target.value)}
                style={{ ...inputStyle, marginBottom: 0, flex: 2 }}
                required
              />
              <input
                type="number"
                placeholder="Сумма"
                value={goalTarget}
                onChange={(e) => setGoalTarget(e.target.value)}
                style={{ ...inputStyle, marginBottom: 0, flex: 1 }}
                required
              />
              <button
                type="submit"
                style={{
                  background: "#3b82f6",
                  color: "#fff",
                  border: "none",
                  borderRadius: "8px",
                  padding: "0 15px",
                  fontWeight: "bold",
                  cursor: "pointer",
                }}
              >
                +
              </button>
            </form>

            <div
              style={{ display: "flex", flexDirection: "column", gap: "10px" }}
            >
              {financialGoals.map((goal) => {
                const percent = Math.min(
                  100,
                  Math.round((goal.current / goal.target) * 100),
                );
                return (
                  <div
                    key={goal.id}
                    style={{
                      background: c.card,
                      padding: "15px",
                      borderRadius: "16px",
                      border: `1px solid ${c.border}`,
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        marginBottom: "8px",
                      }}
                    >
                      <strong style={{ color: c.text, fontSize: "14px" }}>
                        {goal.title}
                      </strong>
                      <button
                        onClick={() => deleteFinancialGoal(goal.id)}
                        style={{
                          background: "none",
                          border: "none",
                          color: c.muted,
                          padding: 0,
                          cursor: "pointer",
                        }}
                      >
                        ✖
                      </button>
                    </div>

                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        fontSize: "12px",
                        color: c.muted,
                        marginBottom: "5px",
                      }}
                    >
                      <span>{goal.current.toLocaleString()} ₸</span>
                      <span>{goal.target.toLocaleString()} ₸</span>
                    </div>

                    <div
                      style={{
                        height: "8px",
                        background: c.input,
                        borderRadius: "4px",
                        overflow: "hidden",
                        marginBottom: "10px",
                      }}
                    >
                      <div
                        style={{
                          width: `${percent}%`,
                          height: "100%",
                          background: "#3b82f6",
                          transition: "width 0.3s",
                        }}
                      ></div>
                    </div>

                    <div style={{ display: "flex", gap: "8px" }}>
                      <input
                        type="number"
                        placeholder="Пополнить..."
                        value={depositAmount[goal.id] || ""}
                        onChange={(e) =>
                          setDepositAmount({
                            ...depositAmount,
                            [goal.id]: e.target.value,
                          })
                        }
                        style={{
                          ...inputStyle,
                          marginBottom: 0,
                          flex: 1,
                          padding: "6px 10px",
                        }}
                      />
                      <button
                        onClick={() => {
                          if (depositAmount[goal.id]) {
                            updateFinancialGoal(
                              goal.id,
                              depositAmount[goal.id],
                            );
                            setDepositAmount({
                              ...depositAmount,
                              [goal.id]: "",
                            });
                          }
                        }}
                        style={{
                          background: c.input,
                          border: `1px solid ${c.border}`,
                          color: c.text,
                          borderRadius: "8px",
                          padding: "0 15px",
                          fontSize: "12px",
                          fontWeight: "bold",
                          cursor: "pointer",
                        }}
                      >
                        Внести
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}

        {/* ВКЛАДКА: СТАТИСТИКА (КАК НА СКРИНЕ) */}
        {tab === "stats" && (
          <motion.div
            key="stats"
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0 }}
          >
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr 1fr",
                gap: "10px",
                marginBottom: "15px",
              }}
            >
              <div
                style={{
                  background: c.card,
                  padding: "15px 10px",
                  borderRadius: "12px",
                  textAlign: "center",
                  border: `1px solid ${c.border}`,
                }}
              >
                <div
                  style={{
                    fontSize: "12px",
                    color: c.muted,
                    marginBottom: "5px",
                  }}
                >
                  📈 Доход
                </div>
                <div
                  style={{
                    color: c.green,
                    fontWeight: "bold",
                    fontSize: "14px",
                  }}
                >
                  {totalIncome.toLocaleString()} ₸
                </div>
              </div>
              <div
                style={{
                  background: c.card,
                  padding: "15px 10px",
                  borderRadius: "12px",
                  textAlign: "center",
                  border: `1px solid ${c.border}`,
                }}
              >
                <div
                  style={{
                    fontSize: "12px",
                    color: c.muted,
                    marginBottom: "5px",
                  }}
                >
                  📉 Расход
                </div>
                <div
                  style={{ color: c.red, fontWeight: "bold", fontSize: "14px" }}
                >
                  {totalExpense.toLocaleString()} ₸
                </div>
              </div>
              <div
                style={{
                  background: c.card,
                  padding: "15px 10px",
                  borderRadius: "12px",
                  textAlign: "center",
                  border: `1px solid ${c.border}`,
                }}
              >
                <div
                  style={{
                    fontSize: "12px",
                    color: c.muted,
                    marginBottom: "5px",
                  }}
                >
                  ⚖️ Итог
                </div>
                <div
                  style={{
                    color: balance >= 0 ? c.green : c.red,
                    fontWeight: "bold",
                    fontSize: "14px",
                  }}
                >
                  {balance.toLocaleString()} ₸
                </div>
              </div>
            </div>

            <div
              style={{
                background: c.card,
                padding: "15px",
                borderRadius: "16px",
                border: `1px solid ${c.border}`,
                marginBottom: "15px",
              }}
            >
              <h4
                style={{
                  margin: "0 0 15px 0",
                  color: c.text,
                  fontSize: "14px",
                }}
              >
                Доход / Расход
              </h4>
              <div style={{ height: "150px" }}>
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
                        borderRadius: "8px",
                        color: c.text,
                      }}
                    />
                    <Bar dataKey="value" radius={[4, 4, 0, 0]} barSize={40} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div
              style={{
                background: c.card,
                padding: "15px",
                borderRadius: "16px",
                border: `1px solid ${c.border}`,
                marginBottom: "15px",
              }}
            >
              <h4
                style={{
                  margin: "0 0 15px 0",
                  color: c.text,
                  fontSize: "14px",
                }}
              >
                Категории расходов
              </h4>
              {pieData.length === 0 ? (
                <p
                  style={{
                    color: c.muted,
                    fontSize: "12px",
                    textAlign: "center",
                  }}
                >
                  Нет расходов
                </p>
              ) : (
                <div style={{ display: "flex", alignItems: "center" }}>
                  <div style={{ width: "120px", height: "120px" }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={pieData}
                          innerRadius={35}
                          outerRadius={55}
                          paddingAngle={2}
                          dataKey="value"
                          stroke="none"
                        >
                          {pieData.map((entry, index) => (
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
                            borderRadius: "8px",
                            color: c.text,
                            fontSize: "12px",
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div style={{ flex: 1, paddingLeft: "10px" }}>
                    {pieData.slice(0, 4).map((entry, index) => (
                      <div
                        key={index}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          fontSize: "12px",
                          marginBottom: "6px",
                        }}
                      >
                        <span
                          style={{
                            color: c.text,
                            display: "flex",
                            alignItems: "center",
                            gap: "5px",
                          }}
                        >
                          <span
                            style={{
                              width: "8px",
                              height: "8px",
                              borderRadius: "50%",
                              background: PIE_COLORS[index % PIE_COLORS.length],
                            }}
                          ></span>
                          {entry.name}
                        </span>
                        <strong style={{ color: c.text }}>
                          {entry.value.toLocaleString()} ₸
                        </strong>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <h4
              style={{
                margin: "0 0 10px 5px",
                color: c.text,
                fontSize: "14px",
              }}
            >
              История операций
            </h4>
            <div
              style={{ display: "flex", flexDirection: "column", gap: "8px" }}
            >
              {transactions.slice(0, 10).map((t) => (
                <div
                  key={t.id}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    background: c.card,
                    padding: "12px",
                    borderRadius: "12px",
                    border: `1px solid ${c.border}`,
                  }}
                >
                  <div>
                    <div
                      style={{
                        color: c.text,
                        fontWeight: "bold",
                        fontSize: "14px",
                      }}
                    >
                      {t.category}
                    </div>
                    <div
                      style={{
                        color: c.muted,
                        fontSize: "11px",
                        marginTop: "2px",
                      }}
                    >
                      {t.account} • {new Date(t.date).toLocaleDateString()}{" "}
                      {t.note && `• ${t.note}`}
                    </div>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "10px",
                    }}
                  >
                    <span
                      style={{
                        color: t.type === "income" ? c.green : c.red,
                        fontWeight: "bold",
                        fontSize: "14px",
                      }}
                    >
                      {t.type === "income" ? "+" : "-"}
                      {t.amount.toLocaleString()} ₸
                    </span>
                    <button
                      onClick={() => deleteTransaction(t.id)}
                      style={{
                        background: "none",
                        border: "none",
                        color: c.muted,
                        fontSize: "16px",
                        padding: 0,
                        cursor: "pointer",
                      }}
                    >
                      ✖
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
