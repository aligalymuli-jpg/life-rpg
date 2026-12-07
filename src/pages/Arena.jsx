import { useState, useEffect, useContext, useRef } from "react";
import { GameContext } from "../context/GameContext";
import { isScheduledOn } from "../utils/schedule";

const DURATION = { work: 25 * 60, rest: 5 * 60 };
const STORAGE_KEY = "rpg_arena_timer";

// Таймер считает от времени окончания, а не тиками setInterval: в фоне
// и на заблокированном телефоне браузер замедляет таймеры, и отсчёт отставал.
// Состояние хранится в localStorage, поэтому переход на другую вкладку его не сбрасывает.
function loadTimer() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (saved && (saved.mode === "work" || saved.mode === "rest")) return saved;
  } catch {
    /* повреждённое значение — начинаем заново */
  }
  return { mode: "work", endAt: null, pausedLeft: DURATION.work };
}

export default function Arena() {
  const { giveReward, notify, theme, habits, completeHabit } =
    useContext(GameContext);

  const [timer, setTimer] = useState(loadTimer);
  const [now, setNow] = useState(() => Date.now());
  const { mode, endAt, pausedLeft, taskId, doneTaskId } = timer;
  const todayTasks = (habits || []).filter(
    (h) => !h.isCompleted && isScheduledOn(h),
  );
  const focusTask = (habits || []).find((h) => String(h.id) === taskId);
  const doneTask = (habits || []).find(
    (h) => String(h.id) === doneTaskId && !h.isCompleted,
  );
  const isActive = endAt != null;
  const timeLeft = isActive
    ? Math.max(0, Math.ceil((endAt - now) / 1000))
    : pausedLeft;

  const rewardRef = useRef({ giveReward, notify });
  rewardRef.current = { giveReward, notify };
  const finishedRef = useRef(null);

  const isLight = theme === "light";
  const c = {
    card: isLight ? "#FFFFFF" : "#14171D",
    elevated: isLight ? "#F8FAFC" : "#1A1E26",
    text: isLight ? "#0F172A" : "#F1F5F9",
    muted: isLight ? "#64748B" : "#8B95A5",
    border: isLight ? "#E2E8F0" : "#222631",
    accent: mode === "work" ? "#F59E0B" : "#10B981",
  };

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(timer));
  }, [timer]);

  useEffect(() => {
    if (!isActive) return;
    const tick = () => setNow(Date.now());
    tick();
    const interval = setInterval(tick, 500);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [isActive]);

  // Сессия закончилась: награда начисляется ровно один раз.
  useEffect(() => {
    if (!isActive || timeLeft > 0) return;
    if (finishedRef.current === endAt) return;
    finishedRef.current = endAt;
    const { giveReward: reward, notify: say } = rewardRef.current;
    if (mode === "work") {
      reward(50, 20);
      say(
        "Сессия фокуса завершена! Награда: +50 XP и +20 золота. Время 5-минутного отдыха.",
        "success",
      );
      setTimer((prev) => ({
        mode: "rest",
        endAt: null,
        pausedLeft: DURATION.rest,
        taskId: prev.taskId,
        doneTaskId: prev.taskId,
      }));
    } else {
      say("Перерыв окончен. Готов к новому циклу фокуса!", "info");
      setTimer((prev) => ({
        mode: "work",
        endAt: null,
        pausedLeft: DURATION.work,
        taskId: prev.taskId,
        doneTaskId: prev.doneTaskId,
      }));
    }
  }, [isActive, timeLeft, mode, endAt]);

  const toggleTimer = () => {
    const t = Date.now();
    setNow(t);
    setTimer((prev) =>
      prev.endAt != null
        ? {
            ...prev,
            endAt: null,
            pausedLeft: Math.max(0, Math.ceil((prev.endAt - t) / 1000)),
          }
        : { ...prev, endAt: t + prev.pausedLeft * 1000 },
    );
  };

  const resetTimer = () =>
    setTimer({ mode: "work", endAt: null, pausedLeft: DURATION.work });

  const switchMode = (newMode) =>
    setTimer((prev) => ({
      mode: newMode,
      endAt: null,
      pausedLeft: DURATION[newMode],
      taskId: prev.taskId,
    }));

  const minutes = Math.floor(timeLeft / 60)
    .toString()
    .padStart(2, "0");
  const seconds = (timeLeft % 60).toString().padStart(2, "0");

  const totalSeconds = DURATION[mode];
  const progress = ((totalSeconds - timeLeft) / totalSeconds) * 100;
  const circumference = 2 * Math.PI * 96;

  return (
    <div style={{ padding: "16px", maxWidth: "640px", margin: "0 auto" }}>
      <div
        style={{
          background: c.card,
          padding: "24px 20px",
          borderRadius: "12px",
          border: `1px solid ${c.border}`,
          textAlign: "center",
        }}
      >
        <div
          style={{
            fontSize: "11px",
            color: c.muted,
            fontWeight: "700",
            textTransform: "uppercase",
            letterSpacing: "0.08em",
            marginBottom: "4px",
          }}
        >
          25 минут фокуса → награда
        </div>
        <h3
          style={{
            margin: "0 0 16px 0",
            fontSize: "18px",
            color: c.text,
            fontWeight: "800",
          }}
        >
          Фокус-таймер
        </h3>

        {/* Переключатель режима: Фокус 25м / Отдых 5м */}
        <div
          style={{
            display: "inline-flex",
            background: c.elevated,
            padding: "4px",
            borderRadius: "8px",
            border: `1px solid ${c.border}`,
            marginBottom: "24px",
            gap: "4px",
          }}
        >
          <button
            onClick={() => switchMode("work")}
            style={{
              padding: "6px 14px",
              borderRadius: "6px",
              border: "none",
              fontSize: "12px",
              fontWeight: "700",
              cursor: "pointer",
              background: mode === "work" ? c.card : "transparent",
              color: mode === "work" ? "#F59E0B" : c.muted,
            }}
          >
            Фокус 25
          </button>
          <button
            onClick={() => switchMode("rest")}
            style={{
              padding: "6px 14px",
              borderRadius: "6px",
              border: "none",
              fontSize: "12px",
              fontWeight: "700",
              cursor: "pointer",
              background: mode === "rest" ? c.card : "transparent",
              color: mode === "rest" ? "#10B981" : c.muted,
            }}
          >
            Отдых 5
          </button>
        </div>

        {doneTask && (
          <button
            type="button"
            onClick={() => {
              completeHabit(doneTask.id);
              setTimer((prev) => ({ ...prev, doneTaskId: null, taskId: null }));
            }}
            style={{
              display: "block",
              width: "100%",
              maxWidth: "320px",
              margin: "0 auto 16px",
              padding: "12px",
              borderRadius: "8px",
              border: "none",
              background: "#10B981",
              color: "#0D0F12",
              fontWeight: 800,
              fontSize: "13px",
              cursor: "pointer",
            }}
          >
            ✓ Отметить «{doneTask.title}» выполненной
          </button>
        )}

        {isActive
          ? focusTask && (
              <div
                style={{
                  color: c.text,
                  fontSize: "14px",
                  fontWeight: 700,
                  marginBottom: "16px",
                }}
              >
                Фокус на: {focusTask.title}
              </div>
            )
          : todayTasks.length > 0 && (
              <select
                aria-label="Задача для фокуса"
                value={taskId && focusTask ? taskId : ""}
                onChange={(e) =>
                  setTimer((prev) => ({
                    ...prev,
                    taskId: e.target.value || null,
                  }))
                }
                style={{
                  display: "block",
                  width: "100%",
                  maxWidth: "320px",
                  margin: "0 auto 16px",
                  background: c.elevated,
                  color: c.text,
                  border: `1px solid ${c.border}`,
                  borderRadius: "8px",
                  padding: "9px 10px",
                  fontSize: "13px",
                }}
              >
                <option value="">Без задачи</option>
                {todayTasks.map((t) => (
                  <option key={t.id} value={String(t.id)}>
                    {t.title}
                  </option>
                ))}
              </select>
            )}

        {/* Кольцо таймера */}
        <div
          style={{
            position: "relative",
            width: "220px",
            height: "220px",
            margin: "0 auto 24px auto",
          }}
        >
          <svg
            width="220"
            height="220"
            viewBox="0 0 220 220"
            style={{ transform: "rotate(-90deg)" }}
          >
            <circle
              cx="110"
              cy="110"
              r="96"
              fill="none"
              stroke={c.border}
              strokeWidth="10"
            />
            <circle
              cx="110"
              cy="110"
              r="96"
              fill="none"
              stroke={c.accent}
              strokeWidth="10"
              strokeDasharray={circumference}
              strokeDashoffset={
                circumference - (circumference * progress) / 100
              }
              style={{ transition: "stroke-dashoffset 0.8s linear" }}
              strokeLinecap="round"
            />
          </svg>
          <div
            style={{
              position: "absolute",
              top: "50%",
              left: "50%",
              transform: "translate(-50%, -50%)",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
            }}
          >
            <div
              style={{
                fontSize: "44px",
                fontWeight: "800",
                color: c.text,
                fontFamily: "var(--font-mono)",
                letterSpacing: "-0.03em",
                whiteSpace: "nowrap",
              }}
            >
              {minutes}:{seconds}
            </div>
            <div
              style={{
                fontSize: "11px",
                color: c.muted,
                fontWeight: "700",
                textTransform: "uppercase",
                marginTop: "4px",
              }}
            >
              {mode === "work" ? "+50 XP • +20 золота" : "Восстановление"}
            </div>
          </div>
        </div>

        {/* Кнопки управления */}
        <div
          style={{
            display: "flex",
            justifyContent: "center",
            gap: "10px",
            maxWidth: "320px",
            margin: "0 auto",
          }}
        >
          <button
            onClick={toggleTimer}
            style={{
              flex: 2,
              padding: "12px 20px",
              fontSize: "14px",
              fontWeight: "800",
              borderRadius: "8px",
              cursor: "pointer",
              transition: "0.15s",
              background: isActive ? c.elevated : c.accent,
              color: isActive ? c.text : "#0D0F12",
              border: isActive ? `1px solid ${c.border}` : "none",
            }}
          >
            {isActive ? "Пауза" : "Запустить таймер"}
          </button>

          <button
            onClick={resetTimer}
            style={{
              flex: 1,
              padding: "12px 16px",
              fontSize: "13px",
              fontWeight: "700",
              borderRadius: "8px",
              border: `1px solid ${c.border}`,
              background: c.elevated,
              color: c.muted,
              cursor: "pointer",
            }}
          >
            Сброс
          </button>
        </div>
      </div>
    </div>
  );
}
