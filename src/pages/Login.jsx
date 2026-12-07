import { useState } from "react";
import { auth, googleProvider, popupResolver } from "../firebase";
import {
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  sendPasswordResetEmail,
} from "firebase/auth";
import { motion, AnimatePresence } from "framer-motion";
import { Icon } from "../ui/Icons";

const INITIAL_DEMO_TASKS = [
  {
    id: "d1",
    title: "Силовая тренировка и разминка (45 мин)",
    pillar: "physical",
    code: "PHY",
    color: "#10B981",
    delta: 8,
    xp: 30,
    done: false,
  },
  {
    id: "d2",
    title: "Глубокая работа над проектом без телефона",
    pillar: "mental",
    code: "MNT",
    color: "#3B82F6",
    delta: 9,
    xp: 50,
    done: true,
  },
  {
    id: "d3",
    title: "Вечерняя выгрузка мыслей и сон до 23:30",
    pillar: "energy",
    code: "NRG",
    color: "#F59E0B",
    delta: 10,
    xp: 25,
    done: false,
  },
];

export default function Login() {
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [infoMsg, setInfoMsg] = useState("");
  const [isRegistering, setIsRegistering] = useState(false);

  // Поля для универсального входа по любому Email (Mail.ru, Yandex, Gmail, iCloud)
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // Стейты интерактивного демо-стенда
  // Демо свёрнуто: на первом экране только суть и форма входа.
  const [showDemo, setShowDemo] = useState(false);
  const [demoTab, setDemoTab] = useState("pillars");
  const [demoTasks, setDemoTasks] = useState(INITIAL_DEMO_TASKS);
  const [demoAmount, setDemoAmount] = useState(1500);
  const [demoAccount, setDemoAccount] = useState("Каспи");
  const [demoExpenses, setDemoExpenses] = useState([
    { id: 1, cat: "Продукты", acc: "Каспи", sum: 4200 },
    { id: 2, cat: "Транспорт", acc: "Фридом", sum: 1200 },
  ]);

  const [legalModal, setLegalModal] = useState(null);

  // Проверка, открыт ли сайт внутри встроенного браузера Telegram / Instagram / WhatsApp
  const isInAppBrowser =
    typeof navigator !== "undefined" &&
    /Instagram|FBAN|FBAV|Telegram|WhatsApp|TikTok|Line|VKClient/i.test(
      navigator.userAgent,
    );

  // 1. ВХОД ЧЕРЕЗ GOOGLE (Прямой вызов с явным popupResolver без проблемного редиректа)
  const handleGoogleLogin = async () => {
    setErrorMsg("");
    setInfoMsg("");
    setIsLoading(true);

    try {
      await signInWithPopup(auth, googleProvider, popupResolver);
    } catch (error) {
      console.error("Детали ошибки Google Auth:", error.code, error.message);
      setIsLoading(false);

      if (
        error.code === "auth/popup-closed-by-user" ||
        error.code === "auth/cancelled-popup-request"
      ) {
        return; // Пользователь просто закрыл окно сам
      }

      if (error.code === "auth/unauthorized-domain") {
        setErrorMsg(
          "Вход через Google на этом адресе пока не настроен. Войдите по почте ниже.",
        );
      } else if (error.code === "auth/popup-blocked") {
        setErrorMsg(
          "Браузер заблокировал окно Google. Разрешите всплывающие окна или войдите по почте.",
        );
      } else {
        setErrorMsg(
          `Google не открылся (${error.code || "ошибка браузера"}). Войдите по почте ниже.`,
        );
      }
    }
  };

  // Сброс пароля: Firebase отправляет письмо со ссылкой. Ответ одинаковый
  // для любой почты, чтобы по нему нельзя было узнать, есть ли такой аккаунт.
  const handlePasswordReset = async () => {
    setErrorMsg("");
    setInfoMsg("");
    const cleanEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg("Введите почту выше — пришлём ссылку для нового пароля.");
      return;
    }
    setIsLoading(true);
    try {
      auth.languageCode = "ru";
      await sendPasswordResetEmail(auth, cleanEmail);
      setInfoMsg(
        "Если такой аккаунт есть, письмо уже в пути. Проверьте почту и папку «Спам».",
      );
    } catch (error) {
      console.error("Сброс пароля:", error.code);
      if (error.code === "auth/invalid-email") {
        setErrorMsg("Проверьте адрес почты.");
      } else if (error.code === "auth/too-many-requests") {
        setErrorMsg("Слишком много попыток. Попробуйте через пару минут.");
      } else if (error.code === "auth/user-not-found") {
        setInfoMsg(
          "Если такой аккаунт есть, письмо уже в пути. Проверьте почту и папку «Спам».",
        );
      } else {
        setErrorMsg("Не получилось отправить письмо. Проверьте интернет.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  // 2. УНИВЕРСАЛЬНЫЙ ВХОД И РЕГИСТРАЦИЯ ПО ЛЮБОМУ EMAIL (Mail.ru, Yandex, Gmail, iCloud и др.)
  const handleEmailAuth = async (e) => {
    e.preventDefault();
    const cleanEmail = email.trim();

    if (!cleanEmail || password.length < 6) {
      setErrorMsg("Введите почту и пароль от 6 символов.");
      return;
    }

    setIsLoading(true);
    setErrorMsg("");
    setInfoMsg("");

    try {
      if (isRegistering) {
        // Имя видно друзьям в рейтинге: не больше 40 символов и без почты.
        const displayNick = name.trim().slice(0, 40) || "Герой";
        localStorage.setItem("rpg_custom_name", displayNick);

        const cred = await createUserWithEmailAndPassword(
          auth,
          cleanEmail,
          password,
        );
        await updateProfile(cred.user, { displayName: displayNick });
      } else {
        await signInWithEmailAndPassword(auth, cleanEmail, password);
      }
    } catch (error) {
      console.error("Детали ошибки Email Auth:", error.code, error.message);
      setIsLoading(false);

      if (
        error.code === "auth/invalid-credential" ||
        error.code === "auth/user-not-found" ||
        error.code === "auth/wrong-password"
      ) {
        setErrorMsg(
          "Неверная почта или пароль. Впервые здесь? Нажмите «Создать аккаунт».",
        );
      } else if (error.code === "auth/email-already-in-use") {
        setIsRegistering(false);
        setErrorMsg(
          "Эта почта уже есть. Мы открыли «Войти» — нажмите кнопку ещё раз.",
        );
      } else if (error.code === "auth/operation-not-allowed") {
        setErrorMsg("Вход по почте временно недоступен. Попробуйте Google.");
      } else if (error.code === "auth/invalid-email") {
        setErrorMsg("Проверьте адрес почты.");
      } else {
        setErrorMsg(`Не получилось войти (${error.code}). Проверьте интернет.`);
      }
    }
  };

  // Интерактивное демо
  const toggleDemoTask = (id) => {
    setDemoTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)),
    );
  };

  const phyVal =
    68 +
    demoTasks
      .filter((t) => t.pillar === "physical" && t.done)
      .reduce((a, b) => a + b.delta, 0);
  const mntVal =
    72 +
    demoTasks
      .filter((t) => t.pillar === "mental" && t.done)
      .reduce((a, b) => a + b.delta, 0);
  const nrgVal =
    76 +
    demoTasks
      .filter((t) => t.pillar === "energy" && t.done)
      .reduce((a, b) => a + b.delta, 0);
  const demoReadiness = Math.round(
    phyVal * 0.35 + mntVal * 0.35 + nrgVal * 0.3,
  );

  const addDemoExpense = (catName) => {
    if (demoAmount <= 0) return;
    setDemoExpenses((prev) => [
      { id: Date.now(), cat: catName, acc: demoAccount, sum: demoAmount },
      ...prev.slice(0, 3),
    ]);
  };

  return (
    <div
      style={{
        background: "#0E1116",
        minHeight: "100vh",
        color: "#F1F5F9",
        padding: "20px 16px 60px 16px",
      }}
    >
      <style>{`
        .login-layout {
          max-width: 1020px;
          margin: 0 auto;
          display: grid;
          grid-template-columns: 1.15fr 0.85fr;
          gap: 28px;
          align-items: start;
        }
        @media (max-width: 860px) {
          .login-layout {
            grid-template-columns: 1fr;
          }
          .auth-card-wrapper {
            order: -1;
          }
        }
      `}</style>

      {/* ВЕРХНЯЯ СТРОКА СТАТУСА */}
      <div
        style={{
          maxWidth: "1020px",
          margin: "0 auto 24px auto",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          paddingBottom: "14px",
          borderBottom: "1px solid rgba(255, 255, 255, 0.07)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <span
            style={{
              width: "10px",
              height: "10px",
              borderRadius: "50%",
              background: "#10B981",
            }}
          />
          <span
            style={{
              fontWeight: "800",
              fontSize: "17px",
              letterSpacing: "-0.02em",
            }}
          >
            LIFE<span style={{ color: "#8B95A5", fontWeight: "600" }}>RPG</span>
          </span>
          <span
            style={{
              fontSize: "11px",
              color: "#8B95A5",
              background: "#151921",
              border: "1px solid rgba(255,255,255,0.07)",
              padding: "2px 8px",
              borderRadius: "999px",
              fontWeight: "600",
            }}
          >
            v2.1
          </span>
        </div>

        <div style={{ fontSize: "12px", color: "#8B95A5", fontWeight: "500" }}>
          Синхронизация: Облако защищено
        </div>
      </div>

      <div className="login-layout">
        {/* ЛЕВАЯ КОЛОНКА: ЖИВАЯ ДЕМОНСТРАЦИЯ СИСТЕМЫ */}
        <div>
          <div style={{ marginBottom: "22px" }}>
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                background: "rgba(16, 185, 129, 0.12)",
                color: "#10B981",
                padding: "5px 12px",
                borderRadius: "999px",
                fontSize: "11px",
                fontWeight: "700",
                marginBottom: "12px",
              }}
            >
              Привычки, деньги и мысли
            </div>
            <h1
              style={{
                margin: "0 0 10px 0",
                fontSize: "30px",
                fontWeight: "800",
                lineHeight: "1.2",
                letterSpacing: "-0.03em",
                color: "#F1F5F9",
              }}
            >
              Прокачивай себя как героя игры
            </h1>
            <p
              style={{
                margin: 0,
                color: "#8B95A5",
                fontSize: "14px",
                lineHeight: "1.6",
              }}
            >
              Задачи с наградами, учёт денег в 2 касания и личный дневник.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowDemo((v) => !v)}
            aria-expanded={showDemo}
            style={{
              background: "transparent",
              border: "1px solid rgba(255, 255, 255, 0.1)",
              color: "#CBD5E1",
              borderRadius: "12px",
              padding: "9px 14px",
              fontSize: "13px",
              fontWeight: 600,
              cursor: "pointer",
              marginBottom: "14px",
            }}
          >
            {showDemo ? "▾ Скрыть пример" : "▸ Как это выглядит?"}
          </button>
          {showDemo && (
            <div
              style={{
                background: "#151921",
                borderRadius: "24px",
                padding: "22px 20px",
                border: "1px solid rgba(255, 255, 255, 0.08)",
                marginBottom: "18px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: "14px",
                  flexWrap: "wrap",
                  gap: "8px",
                }}
              >
                <span
                  style={{
                    fontSize: "12px",
                    fontWeight: "700",
                    color: "#F1F5F9",
                  }}
                >
                  Попробуй — нажимай:
                </span>
                <div
                  style={{
                    display: "flex",
                    gap: "4px",
                    background: "#0E1116",
                    padding: "4px",
                    borderRadius: "12px",
                  }}
                >
                  {[
                    { id: "pillars", label: "Задачи" },
                    { id: "finance", label: "Деньги" },
                    { id: "journal", label: "Отдых" },
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setDemoTab(t.id)}
                      style={{
                        padding: "6px 10px",
                        borderRadius: "9px",
                        border: "none",
                        fontSize: "11px",
                        fontWeight: "700",
                        cursor: "pointer",
                        background:
                          demoTab === t.id ? "#1E2430" : "transparent",
                        color: demoTab === t.id ? "#10B981" : "#8B95A5",
                      }}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              {demoTab === "pillars" && (
                <div>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(4, 1fr)",
                      gap: "8px",
                      marginBottom: "14px",
                    }}
                  >
                    <div
                      style={{
                        background: "#1E2430",
                        padding: "10px",
                        borderRadius: "14px",
                      }}
                    >
                      <div style={{ fontSize: "10px", color: "#8B95A5" }}>
                        Готовность
                      </div>
                      <div
                        style={{
                          fontSize: "18px",
                          fontWeight: "800",
                          color: "#F1F5F9",
                          marginTop: "2px",
                        }}
                      >
                        {demoReadiness}%
                      </div>
                    </div>
                    <div
                      style={{
                        background: "#1E2430",
                        padding: "10px",
                        borderRadius: "14px",
                      }}
                    >
                      <div style={{ fontSize: "10px", color: "#10B981" }}>
                        Физика
                      </div>
                      <div
                        style={{
                          fontSize: "18px",
                          fontWeight: "800",
                          color: "#10B981",
                          marginTop: "2px",
                        }}
                      >
                        {phyVal}%
                      </div>
                    </div>
                    <div
                      style={{
                        background: "#1E2430",
                        padding: "10px",
                        borderRadius: "14px",
                      }}
                    >
                      <div style={{ fontSize: "10px", color: "#3B82F6" }}>
                        Менталка
                      </div>
                      <div
                        style={{
                          fontSize: "18px",
                          fontWeight: "800",
                          color: "#3B82F6",
                          marginTop: "2px",
                        }}
                      >
                        {mntVal}%
                      </div>
                    </div>
                    <div
                      style={{
                        background: "#1E2430",
                        padding: "10px",
                        borderRadius: "14px",
                      }}
                    >
                      <div style={{ fontSize: "10px", color: "#F59E0B" }}>
                        Энергия
                      </div>
                      <div
                        style={{
                          fontSize: "18px",
                          fontWeight: "800",
                          color: "#F59E0B",
                          marginTop: "2px",
                        }}
                      >
                        {nrgVal}%
                      </div>
                    </div>
                  </div>

                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: "8px",
                    }}
                  >
                    {demoTasks.map((task) => (
                      <div
                        key={task.id}
                        onClick={() => toggleDemoTask(task.id)}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "12px",
                          background: "#1E2430",
                          padding: "12px 14px",
                          borderRadius: "14px",
                          cursor: "pointer",
                          opacity: task.done ? 0.65 : 1,
                          border: task.done
                            ? "1px solid rgba(16, 185, 129, 0.35)"
                            : "1px solid transparent",
                        }}
                      >
                        <div
                          style={{
                            width: "22px",
                            height: "22px",
                            borderRadius: "7px",
                            border: task.done
                              ? "none"
                              : `2px solid ${task.color}`,
                            background: task.done ? "#10B981" : "transparent",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            flexShrink: 0,
                          }}
                        >
                          {task.done && (
                            <Icon name="check" size={13} color="#0E1116" />
                          )}
                        </div>
                        <span
                          style={{
                            flex: 1,
                            fontSize: "13px",
                            fontWeight: "600",
                            color: "#F1F5F9",
                            textDecoration: task.done ? "line-through" : "none",
                          }}
                        >
                          {task.title}
                        </span>
                        <span
                          style={{
                            fontSize: "11px",
                            fontWeight: "700",
                            color: task.color,
                          }}
                        >
                          {task.done
                            ? "Вернуть (Undo)"
                            : `+${task.delta}% ${task.code}`}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {demoTab === "finance" && (
                <div>
                  <div
                    style={{
                      display: "flex",
                      gap: "6px",
                      marginBottom: "10px",
                      alignItems: "center",
                    }}
                  >
                    {[500, 1500, 3000, 5000].map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => setDemoAmount(v)}
                        style={{
                          flex: 1,
                          padding: "8px",
                          borderRadius: "10px",
                          border: "none",
                          background:
                            demoAmount === v
                              ? "rgba(16, 185, 129, 0.16)"
                              : "#1E2430",
                          color: demoAmount === v ? "#10B981" : "#F1F5F9",
                          fontSize: "12px",
                          fontWeight: "700",
                          cursor: "pointer",
                        }}
                      >
                        {v.toLocaleString()} ₸
                      </button>
                    ))}
                    {["Каспи", "Фридом"].map((acc) => (
                      <button
                        key={acc}
                        type="button"
                        onClick={() => setDemoAccount(acc)}
                        style={{
                          padding: "8px 12px",
                          borderRadius: "10px",
                          border: "none",
                          background:
                            demoAccount === acc ? "#F1F5F9" : "#1E2430",
                          color: demoAccount === acc ? "#0E1116" : "#8B95A5",
                          fontSize: "12px",
                          fontWeight: "700",
                          cursor: "pointer",
                        }}
                      >
                        {acc}
                      </button>
                    ))}
                  </div>

                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "1fr 1fr",
                      gap: "8px",
                      marginBottom: "12px",
                    }}
                  >
                    {[
                      "🛒 Продукты",
                      "☕ Кафе и кофе",
                      "🚕 Транспорт",
                      "💻 Подписки",
                    ].map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => addDemoExpense(cat)}
                        style={{
                          padding: "10px 12px",
                          borderRadius: "12px",
                          border: "1px solid rgba(255,255,255,0.06)",
                          background: "#1E2430",
                          color: "#F1F5F9",
                          fontSize: "12px",
                          fontWeight: "600",
                          cursor: "pointer",
                          textAlign: "left",
                        }}
                      >
                        {cat} → Записать
                      </button>
                    ))}
                  </div>

                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: "6px",
                    }}
                  >
                    {demoExpenses.map((ex) => (
                      <div
                        key={ex.id}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          fontSize: "12px",
                          background: "#0E1116",
                          padding: "8px 12px",
                          borderRadius: "10px",
                        }}
                      >
                        <span style={{ color: "#F1F5F9" }}>
                          {ex.cat}{" "}
                          <span style={{ color: "#8B95A5" }}>({ex.acc})</span>
                        </span>
                        <strong style={{ color: "#FB7185" }}>
                          −{ex.sum.toLocaleString()} ₸
                        </strong>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {demoTab === "journal" && (
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "10px",
                    fontSize: "13px",
                    color: "#8B95A5",
                    lineHeight: "1.5",
                  }}
                >
                  <div
                    style={{
                      background: "#1E2430",
                      padding: "12px 14px",
                      borderRadius: "14px",
                      color: "#F1F5F9",
                    }}
                  >
                    <strong
                      style={{
                        color: "#10B981",
                        display: "block",
                        marginBottom: "4px",
                      }}
                    >
                      Пропуск не сжигает серию
                    </strong>
                    Заболел или устал — бери паузу без чувства вины.
                  </div>
                  <div
                    style={{
                      background: "#1E2430",
                      padding: "12px 14px",
                      borderRadius: "14px",
                      color: "#F1F5F9",
                    }}
                  >
                    <strong
                      style={{
                        color: "#3B82F6",
                        display: "block",
                        marginBottom: "4px",
                      }}
                    >
                      Записи и деньги видишь только ты
                    </strong>
                    Данные защищены правилами доступа Firebase.
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* ПРАВАЯ КОЛОНКА: ТЕРМИНАЛ АВТОРИЗАЦИИ */}
        <div className="auth-card-wrapper">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            style={{
              background: "#151921",
              padding: "28px 24px",
              borderRadius: "24px",
              border: "1px solid rgba(255, 255, 255, 0.08)",
              boxShadow: "0 20px 50px rgba(0, 0, 0, 0.35)",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "12px",
                marginBottom: "16px",
              }}
            >
              <div
                style={{
                  width: "42px",
                  height: "42px",
                  borderRadius: "14px",
                  background: "rgba(16, 185, 129, 0.14)",
                  border: "1px solid rgba(16, 185, 129, 0.35)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                <Icon name="hero" size={20} color="#10B981" />
              </div>
              <div>
                <div
                  style={{
                    fontSize: "11px",
                    color: "#10B981",
                    fontWeight: "700",
                    textTransform: "uppercase",
                    letterSpacing: "0.06em",
                  }}
                >
                  Вход в систему
                </div>
                <h2
                  style={{
                    margin: 0,
                    fontSize: "20px",
                    fontWeight: "800",
                    color: "#F1F5F9",
                  }}
                >
                  Личный профиль
                </h2>
              </div>
            </div>

            <p
              style={{
                color: "#8B95A5",
                marginBottom: "16px",
                fontSize: "13px",
                lineHeight: "1.5",
              }}
            >
              Google или любая почта.
            </p>

            {isInAppBrowser && (
              <div
                style={{
                  background: "rgba(245, 158, 11, 0.12)",
                  border: "1px solid rgba(245, 158, 11, 0.3)",
                  color: "#FBBF24",
                  padding: "10px 12px",
                  borderRadius: "12px",
                  fontSize: "12px",
                  lineHeight: "1.45",
                  marginBottom: "14px",
                }}
              >
                💡 Для Google откройте ссылку в браузере:{" "}
                <strong>«⋯» → «Открыть в браузере»</strong>. Или войдите по
                почте.
              </div>
            )}

            {infoMsg && (
              <div
                role="status"
                style={{
                  color: "#10B981",
                  marginBottom: "14px",
                  fontSize: "12px",
                  lineHeight: "1.45",
                  background: "rgba(16, 185, 129, 0.12)",
                  border: "1px solid rgba(16, 185, 129, 0.3)",
                  padding: "11px 14px",
                  borderRadius: "12px",
                }}
              >
                {infoMsg}
              </div>
            )}
            {errorMsg && (
              <div
                style={{
                  color: "#FB7185",
                  marginBottom: "14px",
                  fontSize: "12px",
                  lineHeight: "1.45",
                  background: "rgba(251, 113, 133, 0.12)",
                  border: "1px solid rgba(251, 113, 133, 0.3)",
                  padding: "11px 14px",
                  borderRadius: "12px",
                }}
              >
                {errorMsg}
              </div>
            )}

            {/* КНОПКА ВХОДА ЧЕРЕЗ GOOGLE */}
            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={isLoading}
              style={{
                width: "100%",
                padding: "14px 16px",
                borderRadius: "14px",
                border: "none",
                background: isLoading ? "#1E2430" : "#F1F5F9",
                color: isLoading ? "#8B95A5" : "#0E1116",
                fontSize: "14px",
                fontWeight: "700",
                cursor: isLoading ? "default" : "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "10px",
                transition: "all 0.2s ease",
                marginBottom: "16px",
              }}
            >
              {isLoading ? (
                "Подключение..."
              ) : (
                <>
                  <img
                    src="https://www.svgrepo.com/show/475656/google-color.svg"
                    alt="Google"
                    style={{ width: "18px", height: "18px" }}
                  />
                  Продолжить через Google
                </>
              )}
            </button>

            {/* РАЗДЕЛИТЕЛЬ */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "10px",
                marginBottom: "14px",
              }}
            >
              <div
                style={{
                  flex: 1,
                  height: "1px",
                  background: "rgba(255,255,255,0.07)",
                }}
              />
              <span
                style={{
                  fontSize: "11px",
                  color: "#64748B",
                  fontWeight: "600",
                  textTransform: "uppercase",
                }}
              >
                или через любую почту
              </span>
              <div
                style={{
                  flex: 1,
                  height: "1px",
                  background: "rgba(255,255,255,0.07)",
                }}
              />
            </div>

            {/* ФОРМА УНИВЕРСАЛЬНОГО ВХОДА ПО EMAIL (ОТКРЫТА СРАЗУ ДЛЯ УДОБСТВА) */}
            <form onSubmit={handleEmailAuth}>
              <div
                style={{
                  background: "#1E2430",
                  padding: "16px",
                  borderRadius: "16px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "10px",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    gap: "6px",
                    background: "#151921",
                    padding: "4px",
                    borderRadius: "10px",
                  }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setIsRegistering(false);
                      setErrorMsg("");
                      setInfoMsg("");
                    }}
                    style={{
                      flex: 1,
                      padding: "8px",
                      borderRadius: "8px",
                      border: "none",
                      fontSize: "12px",
                      fontWeight: "700",
                      cursor: "pointer",
                      background: !isRegistering ? "#1E2430" : "transparent",
                      color: !isRegistering ? "#F1F5F9" : "#8B95A5",
                    }}
                  >
                    Войти
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsRegistering(true);
                      setErrorMsg("");
                      setInfoMsg("");
                    }}
                    style={{
                      flex: 1,
                      padding: "8px",
                      borderRadius: "8px",
                      border: "none",
                      fontSize: "12px",
                      fontWeight: "700",
                      cursor: "pointer",
                      background: isRegistering ? "#1E2430" : "transparent",
                      color: isRegistering ? "#10B981" : "#8B95A5",
                    }}
                  >
                    Создать аккаунт
                  </button>
                </div>

                {isRegistering && (
                  <input
                    type="text"
                    placeholder="Имя (видно в рейтинге)"
                    maxLength={40}
                    autoComplete="nickname"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    style={{
                      width: "100%",
                      padding: "11px 14px",
                      borderRadius: "10px",
                      border: "1px solid rgba(255,255,255,0.08)",
                      background: "#151921",
                      color: "#F1F5F9",
                      fontSize: "13px",
                      outline: "none",
                    }}
                  />
                )}

                <input
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  placeholder="Почта"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  style={{
                    width: "100%",
                    padding: "11px 14px",
                    borderRadius: "10px",
                    border: "1px solid rgba(255,255,255,0.08)",
                    background: "#151921",
                    color: "#F1F5F9",
                    fontSize: "13px",
                    outline: "none",
                  }}
                />

                <input
                  type="password"
                  autoComplete={
                    isRegistering ? "new-password" : "current-password"
                  }
                  placeholder="Пароль (от 6 символов)"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  style={{
                    width: "100%",
                    padding: "11px 14px",
                    borderRadius: "10px",
                    border: "1px solid rgba(255,255,255,0.08)",
                    background: "#151921",
                    color: "#F1F5F9",
                    fontSize: "13px",
                    outline: "none",
                  }}
                />

                <button
                  type="submit"
                  disabled={isLoading}
                  style={{
                    width: "100%",
                    padding: "12px",
                    borderRadius: "10px",
                    border: "none",
                    background: "#10B981",
                    color: "#0E1116",
                    fontWeight: "700",
                    fontSize: "13px",
                    cursor: "pointer",
                  }}
                >
                  {isRegistering ? "Создать профиль и войти" : "Войти по Email"}
                </button>
                {!isRegistering && (
                  <button
                    type="button"
                    onClick={handlePasswordReset}
                    disabled={isLoading}
                    style={{
                      background: "transparent",
                      border: "none",
                      color: "#8B95A5",
                      fontSize: "12px",
                      fontWeight: 600,
                      cursor: "pointer",
                      padding: "4px 0",
                      alignSelf: "center",
                    }}
                  >
                    Забыли пароль?
                  </button>
                )}
              </div>
            </form>

            {/* ЮРИДИЧЕСКИЙ БЛОК */}
            <div
              style={{
                borderTop: "1px solid rgba(255, 255, 255, 0.06)",
                marginTop: "18px",
                paddingTop: "14px",
              }}
            >
              <p
                style={{
                  color: "#64748B",
                  fontSize: "11px",
                  lineHeight: "1.5",
                  margin: "0 0 8px 0",
                }}
              >
                Входя, вы принимаете правила сервиса. Ваши записи видите только
                вы.
              </p>
              <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
                <button
                  type="button"
                  onClick={() => setLegalModal("privacy")}
                  style={{
                    background: "none",
                    border: "none",
                    padding: 0,
                    color: "#8B95A5",
                    fontSize: "11px",
                    fontWeight: "600",
                    textDecoration: "underline",
                    cursor: "pointer",
                  }}
                >
                  Политика конфиденциальности
                </button>
                <button
                  type="button"
                  onClick={() => setLegalModal("terms")}
                  style={{
                    background: "none",
                    border: "none",
                    padding: 0,
                    color: "#8B95A5",
                    fontSize: "11px",
                    fontWeight: "600",
                    textDecoration: "underline",
                    cursor: "pointer",
                  }}
                >
                  Условия использования
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      </div>

      {/* МОДАЛКА ЮРИДИЧЕСКОЙ ИНФОРМАЦИИ */}
      <AnimatePresence>
        {legalModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLegalModal(null)}
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(9, 11, 15, 0.82)",
              backdropFilter: "blur(6px)",
              WebkitBackdropFilter: "blur(6px)",
              zIndex: 2000,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "18px",
            }}
          >
            <motion.div
              initial={{ scale: 0.95, y: 10 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 10 }}
              onClick={(e) => e.stopPropagation()}
              style={{
                background: "#151921",
                border: "1px solid rgba(255,255,255,0.1)",
                borderRadius: "22px",
                padding: "24px 20px",
                maxWidth: "520px",
                width: "100%",
                maxHeight: "80vh",
                overflowY: "auto",
                color: "#F1F5F9",
              }}
            >
              <h3 style={{ margin: "0 0 12px 0", fontSize: "18px" }}>
                {legalModal === "privacy"
                  ? "Политика конфиденциальности LifeRPG"
                  : "Условия использования сервиса"}
              </h3>

              {legalModal === "privacy" ? (
                <div
                  style={{
                    fontSize: "13px",
                    color: "#8B95A5",
                    lineHeight: "1.6",
                    display: "flex",
                    flexDirection: "column",
                    gap: "10px",
                  }}
                >
                  <p style={{ margin: 0 }}>
                    <strong>1. Изоляция персональных данных:</strong> Ваши
                    задачи, финансовые записи и заметки в разделе «Летопись»
                    хранятся в закрытом документе{" "}
                    <code>users/&#123;uid&#125;</code> в облаке Google Firebase
                    Firestore. Доступ к нему имеет только ваш аккаунт.
                  </p>
                  <p style={{ margin: 0 }}>
                    <strong>2. Публичный рейтинг:</strong> В таблице лидеров
                    отображаются только ваше имя, уровень, опыт (XP) и золото.
                  </p>
                </div>
              ) : (
                <div
                  style={{
                    fontSize: "13px",
                    color: "#8B95A5",
                    lineHeight: "1.6",
                    display: "flex",
                    flexDirection: "column",
                    gap: "10px",
                  }}
                >
                  <p style={{ margin: 0 }}>
                    <strong>1. Назначение системы:</strong> LifeRPG — это
                    инструмент для личной продуктивности, саморефлексии и учета
                    бюджета.
                  </p>
                  <p style={{ margin: 0 }}>
                    <strong>2. Управление данными:</strong> Вы можете в любой
                    момент удалять свои задачи, транзакции, цели и записи
                    дневника внутри приложения.
                  </p>
                </div>
              )}

              <button
                type="button"
                onClick={() => setLegalModal(null)}
                style={{
                  marginTop: "18px",
                  width: "100%",
                  padding: "12px",
                  borderRadius: "12px",
                  border: "none",
                  background: "#10B981",
                  color: "#0E1116",
                  fontWeight: "700",
                  fontSize: "13px",
                  cursor: "pointer",
                }}
              >
                Понятно
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
