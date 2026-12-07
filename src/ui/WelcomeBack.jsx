import { useContext } from "react";
import { GameContext } from "../context/GameContext";

const dayWord = (n) => {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return "день";
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return "дня";
  return "дней";
};

// Мягкое возвращение после перерыва: без упрёков, один понятный шаг.
export default function WelcomeBack({ onStart }) {
  const { welcomeBack, dismissWelcomeBack, theme, habits } =
    useContext(GameContext);
  if (!welcomeBack) return null;
  const isLight = theme === "light";
  const days = welcomeBack.days;

  const close = () => dismissWelcomeBack();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-back-title"
      onClick={close}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 10000,
        background: "rgba(10, 12, 16, 0.7)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: isLight ? "#FFFFFF" : "#151921",
          color: isLight ? "#0F172A" : "#F1F5F9",
          width: "100%",
          maxWidth: "400px",
          borderRadius: "24px",
          padding: "26px 22px 20px",
          textAlign: "center",
        }}
      >
        <div aria-hidden style={{ fontSize: "36px", marginBottom: "8px" }}>
          🌿
        </div>
        <h2
          id="welcome-back-title"
          style={{ margin: "0 0 8px", fontSize: "20px", fontWeight: 800 }}
        >
          С возвращением!
        </h2>
        <p
          style={{
            margin: "0 0 18px",
            fontSize: "14px",
            lineHeight: 1.5,
            color: isLight ? "#475569" : "#A8B3C2",
          }}
        >
          Тебя не было {days} {dayWord(days)}. Ничего не сгорело — задачи и цели
          на месте. Начни с одной маленькой задачи сегодня.
        </p>
        <button
          type="button"
          autoFocus
          onClick={() => {
            close();
            onStart?.();
          }}
          style={{
            width: "100%",
            background: "#10B981",
            color: "#0E1116",
            border: "none",
            borderRadius: "14px",
            padding: "14px",
            fontWeight: 700,
            fontSize: "14px",
            cursor: "pointer",
            marginBottom: "8px",
          }}
        >
          {habits.length > 0
            ? "К задачам на сегодня"
            : "Добавить первую задачу"}
        </button>
        <button
          type="button"
          onClick={close}
          style={{
            width: "100%",
            background: "transparent",
            color: isLight ? "#64748B" : "#8B95A5",
            border: "none",
            padding: "8px",
            fontSize: "13px",
            cursor: "pointer",
          }}
        >
          Закрыть
        </button>
      </div>
    </div>
  );
}
