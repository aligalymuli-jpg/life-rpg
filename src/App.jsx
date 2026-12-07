import { useState, useContext, useEffect, lazy, Suspense } from "react";
import { GameProvider, GameContext } from "./context/GameContext";
import NewTasks from "./pages/NewTasks";

// Тяжёлые экраны (графики, календарь, вход) грузятся отдельными файлами по требованию:
// первый экран открывается быстрее. Service worker кэширует их для офлайна.
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Skills = lazy(() => import("./pages/Skills"));
const Finance = lazy(() => import("./pages/Finance"));
const Journal = lazy(() => import("./pages/Journal"));
const Login = lazy(() => import("./pages/Login"));

function PageFallback() {
  return (
    <div style={{ maxWidth: "580px", margin: "0 auto", padding: "8px 18px" }}>
      <div
        className="skeleton-box"
        style={{ height: "120px", borderRadius: "22px" }}
      />
    </div>
  );
}
import LevelUpModal from "./ui/LevelUpModal";
import WelcomeBack from "./ui/WelcomeBack";
import { NAVIGATE_EVENT } from "./utils/focus";
import { Icon } from "./ui/Icons";
import { motion, AnimatePresence } from "framer-motion";
import { auth } from "./firebase";
import { onAuthStateChanged, signOut } from "firebase/auth";

const NAV_ITEMS = [
  { id: "tasks", icon: "tasks", label: "Сегодня" },
  { id: "journal", icon: "journal", label: "Летопись" },
  { id: "finance", icon: "finance", label: "Казна" },
  { id: "skills", icon: "skills", label: "Цели" },
  { id: "dashboard", icon: "hero", label: "Профиль" },
];

function GameInterface() {
  const [activeTab, setActiveTab] = useState("tasks");
  const { user, showLevelModal, setShowLevelModal, theme, toggleTheme } =
    useContext(GameContext);

  // Переходы между разделами по событию (например, «Фокус» из задачи).
  useEffect(() => {
    const onNavigate = (e) => {
      if (NAV_ITEMS.some((n) => n.id === e.detail)) setActiveTab(e.detail);
    };
    window.addEventListener(NAVIGATE_EVENT, onNavigate);
    return () => window.removeEventListener(NAVIGATE_EVENT, onNavigate);
  }, []);

  const handleLogout = () => {
    if (window.confirm("Выйти из аккаунта на этом устройстве?")) signOut(auth);
  };

  // Экранная клавиатура: пока фокус в поле ввода, прячем нижнее меню.
  useEffect(() => {
    const isTextField = (el) =>
      el &&
      (el.tagName === "TEXTAREA" ||
        el.tagName === "SELECT" ||
        (el.tagName === "INPUT" &&
          !["checkbox", "radio", "button", "submit", "range"].includes(
            el.type,
          )));
    const onFocusIn = (e) => {
      if (isTextField(e.target)) document.body.classList.add("kb-open");
    };
    const onFocusOut = () => {
      // Ждём, куда перейдёт фокус: при переходе между полями меню не мигает.
      setTimeout(() => {
        if (!isTextField(document.activeElement)) {
          document.body.classList.remove("kb-open");
        }
      }, 50);
    };
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);
    return () => {
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
      document.body.classList.remove("kb-open");
    };
  }, []);
  const isLight = theme === "light";

  const c = {
    bg: isLight ? "#F6F8FB" : "#0E1116",
    surface: isLight ? "rgba(255, 255, 255, 0.9)" : "rgba(21, 25, 33, 0.9)",
    border: isLight ? "rgba(15, 23, 42, 0.07)" : "rgba(255, 255, 255, 0.07)",
    text: isLight ? "#1E293B" : "#F1F5F9",
    muted: isLight ? "#64748B" : "#8B95A5",
    pillBg: isLight ? "#EEF2F6" : "#1C212B",
    accent: "#10B981",
  };

  return (
    <div
      className={`app-container ${theme}-theme`}
      style={{ background: c.bg, color: c.text, minHeight: "100dvh" }}
    >
      <style>{`
        .desktop-nav {
          display: flex; align-items: center; justify-content: space-between;
          max-width: 960px; margin: 0 auto; padding: 14px 24px;
          position: sticky; top: 0; z-index: 100;
          background: ${c.surface}; backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px);
          border-bottom: 1px solid ${c.border};
        }
        .desktop-links { display: flex; align-items: center; gap: 8px; }
        .desktop-btn {
          display: flex; align-items: center; gap: 8px;
          padding: 9px 16px; font-size: 13px; border: 1px solid transparent;
          border-radius: 12px; cursor: pointer; font-weight: 600;
          background: transparent; color: ${c.muted}; transition: all 0.2s ease;
        }
        .desktop-btn:hover { color: ${c.text}; background: ${c.pillBg}; }
        .desktop-btn.active {
          color: ${c.text}; background: ${c.pillBg}; border-color: ${c.border}; font-weight: 700;
        }
        .mobile-header {
          display: none; justify-content: space-between; align-items: center;
          padding: 14px 18px; position: sticky; top: 0; z-index: 100;
          background: ${c.surface}; backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px);
          border-bottom: 1px solid ${c.border};
        }
        .mobile-nav {
          display: none; position: fixed; bottom: 0; left: 0; right: 0;
          background: ${c.surface}; backdrop-filter: blur(20px); -webkit-backdrop-filter: blur(20px);
          border-top: 1px solid ${c.border};
          padding: 8px 10px calc(10px + env(safe-area-inset-bottom, 12px)) 10px; z-index: 9999;
          justify-content: space-around; align-items: center; gap: 4px;
        }
        .mobile-btn {
          display: flex; flex-direction: column; align-items: center; justify-content: center;
          gap: 4px; background: transparent; border: none;
          color: ${c.muted}; font-size: 11px; font-weight: 600; cursor: pointer;
          padding: 6px 0; border-radius: 14px; flex: 1; transition: all 0.2s ease;
        }
        .mobile-btn.active { color: ${c.text}; font-weight: 700; }
        /* Меню для ПК занимает ~880px: до 960px показываем мобильную навигацию,
           иначе на планшетах и узких окнах страница уезжает вбок. */
        @media (max-width: 960px) {
          .desktop-nav { display: none; }
          .mobile-header { display: flex; }
          .mobile-nav { display: flex; }
          .app-container { padding-bottom: calc(80px + env(safe-area-inset-bottom, 12px)); }
          /* Открыта экранная клавиатура: нижнее меню не перекрывает поле ввода */
          body.kb-open .mobile-nav { display: none; }
        }
        .mobile-header { padding-top: calc(14px + env(safe-area-inset-top, 0px)); }
      `}</style>

      <LevelUpModal
        show={showLevelModal}
        level={user.level}
        onClose={() => setShowLevelModal(false)}
      />
      <WelcomeBack onStart={() => setActiveTab("tasks")} />

      {/* НАВИГАЦИЯ ДЛЯ ПК */}
      <nav className="desktop-nav">
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "10px",
            fontWeight: "800",
            fontSize: "17px",
            letterSpacing: "-0.02em",
          }}
        >
          <span
            style={{
              width: "10px",
              height: "10px",
              borderRadius: "50%",
              background: c.accent,
            }}
          />
          LIFE<span style={{ color: c.muted, fontWeight: "600" }}>RPG</span>
        </div>

        <div className="desktop-links">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                aria-current={isActive ? "page" : undefined}
                className={`desktop-btn ${isActive ? "active" : ""}`}
              >
                <Icon
                  name={item.icon}
                  size={16}
                  color={isActive ? c.accent : c.muted}
                />
                {item.label}
              </button>
            );
          })}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <div
            style={{
              background: c.pillBg,
              border: `1px solid ${c.border}`,
              padding: "6px 12px",
              borderRadius: "999px",
              fontSize: "13px",
              fontWeight: "700",
              color: "#F59E0B",
              display: "flex",
              alignItems: "center",
              gap: "6px",
            }}
          >
            <Icon name="coin" size={14} color="#F59E0B" /> {user.gold}
          </div>
          <button
            onClick={toggleTheme}
            title="Сменить тему"
            style={{
              background: c.pillBg,
              border: `1px solid ${c.border}`,
              color: c.text,
              width: "36px",
              height: "36px",
              borderRadius: "50%",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Icon
              name={theme === "dark" ? "sun" : "moon"}
              size={16}
              color={c.muted}
            />
          </button>
          <button
            onClick={handleLogout}
            style={{
              background: c.pillBg,
              border: `1px solid ${c.border}`,
              color: c.muted,
              padding: "8px 14px",
              borderRadius: "999px",
              fontSize: "12px",
              fontWeight: "600",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: "6px",
            }}
          >
            <Icon name="logout" size={14} /> Выход
          </button>
        </div>
      </nav>

      {/* ВЕРХНЯЯ ПАНЕЛЬ ДЛЯ СМАРТФОНА */}
      <div className="mobile-header">
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            fontWeight: "800",
            fontSize: "17px",
            letterSpacing: "-0.02em",
          }}
        >
          <span
            style={{
              width: "9px",
              height: "9px",
              borderRadius: "50%",
              background: c.accent,
            }}
          />
          LIFE<span style={{ color: c.muted, fontWeight: "600" }}>RPG</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <div
            style={{
              background: c.pillBg,
              border: `1px solid ${c.border}`,
              padding: "5px 12px",
              borderRadius: "999px",
              fontSize: "13px",
              fontWeight: "700",
              color: "#F59E0B",
              display: "flex",
              alignItems: "center",
              gap: "5px",
            }}
          >
            <Icon name="coin" size={14} color="#F59E0B" /> {user.gold}
          </div>
          <button
            onClick={toggleTheme}
            title="Сменить тему"
            aria-label="Сменить тему"
            style={{
              background: c.pillBg,
              border: `1px solid ${c.border}`,
              color: c.text,
              width: "34px",
              height: "34px",
              borderRadius: "50%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
            }}
          >
            <Icon
              name={theme === "dark" ? "sun" : "moon"}
              size={15}
              color={c.muted}
            />
          </button>
          <button
            onClick={handleLogout}
            title="Выйти"
            aria-label="Выйти"
            style={{
              background: c.pillBg,
              border: `1px solid ${c.border}`,
              color: c.muted,
              width: "34px",
              height: "34px",
              borderRadius: "50%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
            }}
          >
            <Icon name="logout" size={15} color={c.muted} />
          </button>
        </div>
      </div>

      {/* НИЖНЕЕ МЕНЮ ДЛЯ СМАРТФОНА */}
      <nav className="mobile-nav">
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              aria-current={isActive ? "page" : undefined}
              className={`mobile-btn ${isActive ? "active" : ""}`}
            >
              <div
                style={{
                  padding: "4px 14px",
                  borderRadius: "999px",
                  background: isActive
                    ? "rgba(16, 185, 129, 0.14)"
                    : "transparent",
                  transition: "background 0.2s ease",
                }}
              >
                <Icon
                  name={item.icon}
                  size={19}
                  color={isActive ? c.accent : c.muted}
                />
              </div>
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* ГЛАВНЫЙ КОНТЕНТ */}
      <div
        style={{
          paddingTop: "16px",
          overflowX: "hidden",
          minHeight: "calc(100vh - 64px)",
        }}
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
          >
            <Suspense fallback={<PageFallback />}>
              {activeTab === "dashboard" && <Dashboard />}
              {activeTab === "tasks" && <NewTasks />}
              {activeTab === "journal" && <Journal />}
              {activeTab === "finance" && <Finance />}
              {activeTab === "skills" && <Skills />}
            </Suspense>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

export default function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  if (loading) {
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
            style={{ height: "52px", borderRadius: "18px" }}
          />
          <div
            className="skeleton-box"
            style={{ height: "140px", borderRadius: "22px" }}
          />
          <div
            className="skeleton-box"
            style={{ height: "72px", borderRadius: "18px" }}
          />
        </div>
      </div>
    );
  }

  if (!currentUser)
    return (
      <Suspense
        fallback={
          <div style={{ background: "#0E1116", minHeight: "100dvh" }} />
        }
      >
        <Login />
      </Suspense>
    );

  return (
    <GameProvider uid={currentUser.uid}>
      <GameInterface />
    </GameProvider>
  );
}
