import { useState, useContext } from "react";
import { GameContext, DAILY_REWARD_CAP } from "../context/GameContext";
import { LIMITS } from "../utils/validation";
import { BAD_HABITS, PILLARS, TASK_DIFFICULTIES } from "../data/constants";
import { motion, AnimatePresence } from "framer-motion";
import TutorialBanner from "../ui/TutorialBanner";
import { Icon } from "../ui/Icons";
import { startFocusOnTask } from "../utils/focus";
import {
  WEEKDAYS,
  cleanDays,
  isScheduledOn,
  repeatOf,
  scheduleLabel,
} from "../utils/schedule";

const REPEAT_OPTIONS = [
  { id: "daily", label: "Каждый день" },
  { id: "weekdays", label: "По дням" },
  { id: "once", label: "Разово" },
];

export default function NewTasks() {
  const {
    user,
    habits,
    addHabit,
    updateHabit,
    completeHabit,
    deleteHabit,
    applyPenalty,
    theme,
    boss: rawBoss,
    prefs,
  } = useContext(GameContext);
  // Спокойный режим: без «Рубежа» и блока «Что забрало силы?».
  const simpleMode = Boolean(prefs?.simpleMode);
  const boss = simpleMode ? null : rawBoss;

  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskPillar, setNewTaskPillar] = useState("physical");
  const [newTaskDiff, setNewTaskDiff] = useState("focus");
  const [newTaskRepeat, setNewTaskRepeat] = useState("daily");
  const [newTaskDays, setNewTaskDays] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [showOtherDays, setShowOtherDays] = useState(false);
  const [showDrainSection, setShowDrainSection] = useState(false);

  const isLight = theme === "light";
  const c = {
    bg: isLight ? "#F6F8FB" : "#0E1116",
    card: isLight ? "#FFFFFF" : "#151921",
    softBg: isLight ? "#F1F5F9" : "#1E2430",
    text: isLight ? "#0F172A" : "#F1F5F9",
    muted: isLight ? "#64748B" : "#8B95A5",
    border: isLight ? "rgba(15, 23, 42, 0.07)" : "rgba(255, 255, 255, 0.07)",
    success: "#10B981",
    amber: "#F59E0B",
    coral: "#FB7185",
  };

  // Сегодня показываем только задачи, запланированные на этот день недели.
  const today = new Date();
  const todayTasks = habits.filter((h) => isScheduledOn(h, today));
  const otherDayTasks = habits.filter((h) => !isScheduledOn(h, today));
  const activeTasks = todayTasks.filter((h) => !h.isCompleted);
  const completedTasks = todayTasks.filter((h) => h.isCompleted);
  const totalTasks = todayTasks.length;
  const progressPercent =
    totalTasks === 0
      ? 0
      : Math.round((completedTasks.length / totalTasks) * 100);
  const rewardedToday = user?.dailyRewardedCount || 0;

  // Определение столпа для новых и старых задач
  const resolvePillar = (task) => {
    const pillarId =
      task.pillar ||
      (task.stat === "int"
        ? "mental"
        : task.stat === "end"
          ? "energy"
          : "physical");
    return PILLARS.find((p) => p.id === pillarId) || PILLARS[0];
  };

  const resolveDiff = (task) => {
    return (
      TASK_DIFFICULTIES.find((d) => d.id === task.difficulty) ||
      TASK_DIFFICULTIES[1]
    );
  };

  const openAddForm = () => {
    setEditingId(null);
    setNewTaskTitle("");
    setNewTaskPillar("physical");
    setNewTaskDiff("focus");
    setNewTaskRepeat("daily");
    setNewTaskDays([]);
    setShowAddForm(true);
  };

  const openEditForm = (task) => {
    setEditingId(task.id);
    setNewTaskTitle(task.title || "");
    setNewTaskPillar(resolvePillar(task).id);
    setNewTaskDiff(resolveDiff(task).id);
    setNewTaskRepeat(repeatOf(task));
    setNewTaskDays(cleanDays(task.days));
    setShowAddForm(true);
  };

  const closeForm = () => {
    setShowAddForm(false);
    setEditingId(null);
  };

  const toggleDay = (dayId) => {
    setNewTaskDays((prev) =>
      prev.includes(dayId) ? prev.filter((d) => d !== dayId) : [...prev, dayId],
    );
  };

  const handleAddTask = (e) => {
    e.preventDefault();
    if (newTaskTitle.trim() === "") return;
    const schedule = { repeat: newTaskRepeat, days: newTaskDays };
    const ok = editingId
      ? updateHabit(editingId, {
          title: newTaskTitle,
          pillar: newTaskPillar,
          difficulty: newTaskDiff,
          ...schedule,
        })
      : addHabit(newTaskTitle, newTaskPillar, newTaskDiff, schedule);
    if (ok === false) return;
    setNewTaskTitle("");
    closeForm();
  };

  const smallBtn = {
    background: "transparent",
    border: "none",
    padding: "6px",
    cursor: "pointer",
    color: c.muted,
    opacity: 0.6,
    display: "flex",
    alignItems: "center",
    fontSize: "15px",
    lineHeight: 1,
  };

  return (
    <div
      style={{
        padding: "4px 16px 120px 16px",
        maxWidth: "580px",
        margin: "0 auto",
        position: "relative",
      }}
    >
      <TutorialBanner
        pageId="tasks"
        text="Тап по задаче — готово, ещё тап — отмена. Награды — за первые 6 задач в день."
      />

      {/* 1. ВЕРХНИЙ БЛОК: ДНЕВНАЯ НОРМА + ИНДЕКС СОПРОТИВЛЕНИЯ (БОСС) */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: boss ? "repeat(2, minmax(0, 1fr))" : "1fr",
          gap: "12px",
          marginBottom: "22px",
        }}
      >
        <div
          style={{
            background: c.card,
            borderRadius: "20px",
            padding: "18px",
            border: `1px solid ${c.border}`,
            boxShadow: isLight ? "0 8px 24px rgba(15, 23, 42, 0.025)" : "none",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              marginBottom: "12px",
            }}
          >
            <div>
              <div
                style={{
                  color: c.muted,
                  fontSize: "11px",
                  fontWeight: "600",
                }}
              >
                План
              </div>
              <div
                style={{
                  color: c.text,
                  fontWeight: "800",
                  fontSize: "20px",
                  marginTop: "2px",
                }}
              >
                {completedTasks.length}{" "}
                <span style={{ color: c.muted, fontSize: "14px" }}>
                  из {totalTasks}
                </span>
              </div>
            </div>
            <div style={{ textAlign: "right" }}>
              <div
                style={{
                  color: progressPercent === 100 ? c.success : c.text,
                  fontWeight: "800",
                  fontSize: "16px",
                }}
              >
                {progressPercent}%
              </div>
              <div
                style={{
                  fontSize: "11px",
                  color: rewardedToday >= DAILY_REWARD_CAP ? c.amber : c.muted,
                  fontWeight: "600",
                }}
              >
                Награды {rewardedToday}/{DAILY_REWARD_CAP}
              </div>
            </div>
          </div>

          <div
            style={{
              width: "100%",
              height: "6px",
              background: c.softBg,
              borderRadius: "999px",
              overflow: "hidden",
            }}
          >
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${progressPercent}%` }}
              transition={{ duration: 0.4, ease: "easeOut" }}
              style={{
                height: "100%",
                background: c.success,
                borderRadius: "999px",
              }}
            />
          </div>
        </div>

        {boss && (
          <div
            style={{
              background: c.card,
              borderRadius: "20px",
              padding: "18px",
              border: `1px solid ${c.border}`,
              boxShadow: isLight
                ? "0 8px 24px rgba(15, 23, 42, 0.025)"
                : "none",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start",
                marginBottom: "12px",
              }}
            >
              <div style={{ minWidth: 0, flex: 1 }}>
                <div
                  style={{
                    color: c.amber,
                    fontSize: "11px",
                    fontWeight: "600",
                    display: "flex",
                    alignItems: "center",
                    gap: "4px",
                  }}
                >
                  <Icon name="sword" size={13} color={c.amber} /> Рубеж Ур.
                  {boss.level}
                </div>
                <div
                  style={{
                    color: c.text,
                    fontWeight: "700",
                    fontSize: "14px",
                    marginTop: "3px",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    maxWidth: "100%",
                  }}
                >
                  {boss.name}
                </div>
              </div>
              <div
                style={{
                  fontSize: "12px",
                  fontWeight: "700",
                  color: c.amber,
                  whiteSpace: "nowrap",
                  flexShrink: 0,
                }}
              >
                {boss.hp} ед.
              </div>
            </div>

            <div
              style={{
                width: "100%",
                height: "6px",
                background: c.softBg,
                borderRadius: "999px",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  height: "100%",
                  width: `${Math.min(100, (boss.hp / boss.maxHp) * 100)}%`,
                  background: c.amber,
                  borderRadius: "999px",
                  transition: "width 0.3s",
                }}
              />
            </div>
          </div>
        )}
      </div>

      {/* 2. ЗАГОЛОВОК АКТИВНЫХ ЗАДАЧ + КНОПКА СОЗДАНИЯ */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "12px",
          padding: "0 4px",
        }}
      >
        <span
          style={{
            color: c.text,
            fontSize: "15px",
            fontWeight: "700",
          }}
        >
          Задачи{activeTasks.length > 0 ? ` · ${activeTasks.length}` : ""}
        </span>
        <button
          onClick={openAddForm}
          style={{
            background: c.success,
            color: "#0E1116",
            border: "none",
            borderRadius: "14px",
            padding: "9px 16px",
            fontSize: "13px",
            fontWeight: "700",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            gap: "6px",
          }}
        >
          <Icon name="plus" size={15} color="#0E1116" /> Задача
        </button>
      </div>

      {/* 3. СПИСОК АКТИВНЫХ ЗАДАЧ (ВОЗДУШНЫЕ КАРТОЧКИ) */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "10px",
          marginBottom: "28px",
        }}
      >
        <AnimatePresence>
          {activeTasks.length === 0 && totalTasks > 0 && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              style={{
                textAlign: "center",
                padding: "26px 20px",
                background: c.card,
                borderRadius: "20px",
                border: "1px solid rgba(16, 185, 129, 0.3)",
                color: c.success,
                fontSize: "14px",
                fontWeight: "600",
              }}
            >
              ✨ Всё сделано. Отличный день!
            </motion.div>
          )}
          {activeTasks.length === 0 &&
            totalTasks === 0 &&
            habits.length > 0 && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                style={{
                  textAlign: "center",
                  color: c.muted,
                  padding: "26px 20px",
                  background: c.card,
                  borderRadius: "20px",
                  border: `1px dashed ${c.border}`,
                  fontSize: "13px",
                }}
              >
                На сегодня задач нет — можно отдохнуть
              </motion.div>
            )}
          {activeTasks.length === 0 && habits.length === 0 && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              style={{
                textAlign: "center",
                color: c.muted,
                padding: "36px 20px",
                background: c.card,
                borderRadius: "20px",
                border: `1px dashed ${c.border}`,
                fontSize: "13px",
                lineHeight: "1.5",
              }}
            >
              Начни с одного маленького шага
              <div style={{ marginTop: "12px" }}>
                <button
                  type="button"
                  onClick={openAddForm}
                  style={{
                    background: "rgba(16, 185, 129, 0.14)",
                    color: c.success,
                    border: "none",
                    borderRadius: "12px",
                    padding: "9px 16px",
                    fontSize: "13px",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  + Добавить задачу
                </button>
              </div>
            </motion.div>
          )}

          {activeTasks.map((task) => {
            const pillarData = resolvePillar(task);
            const diffData = resolveDiff(task);
            return (
              <motion.div
                key={task.id}
                layout
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.18 }}
                style={{
                  display: "flex",
                  alignItems: "center",
                  background: c.card,
                  padding: "16px 18px",
                  borderRadius: "18px",
                  border: `1px solid ${c.border}`,
                  boxShadow: isLight
                    ? "0 4px 16px rgba(15, 23, 42, 0.025)"
                    : "none",
                  gap: "14px",
                }}
              >
                <button
                  onClick={() => completeHabit(task.id)}
                  title="Отметить выполненным"
                  aria-label={`Выполнить: ${task.title}`}
                  style={{
                    width: "26px",
                    height: "26px",
                    borderRadius: "9px",
                    border: `2px solid ${pillarData.color}`,
                    background: "transparent",
                    cursor: "pointer",
                    flexShrink: 0,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    padding: 0,
                    transition: "all 0.2s ease",
                  }}
                />

                <div
                  onClick={() => completeHabit(task.id)}
                  style={{ flex: 1, minWidth: 0, cursor: "pointer" }}
                >
                  <div
                    style={{
                      color: c.text,
                      fontSize: "15px",
                      fontWeight: "600",
                      lineHeight: "1.35",
                      marginBottom: "4px",
                    }}
                  >
                    {task.title}
                  </div>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                      fontSize: "11px",
                      color: c.muted,
                      flexWrap: "wrap",
                    }}
                  >
                    <span
                      style={{ color: pillarData.color, fontWeight: "700" }}
                    >
                      {pillarData.short}
                    </span>
                    <span>·</span>
                    <span>
                      +{diffData.xp} XP · +{diffData.gold} 🪙
                    </span>
                    {scheduleLabel(task) && (
                      <span
                        style={{
                          background: c.softBg,
                          padding: "2px 7px",
                          borderRadius: "999px",
                          fontWeight: "600",
                        }}
                      >
                        {scheduleLabel(task)}
                      </span>
                    )}
                  </div>
                </div>

                <button
                  onClick={() => startFocusOnTask(task.id)}
                  title="25 минут фокуса на задаче"
                  aria-label={`Фокус: ${task.title}`}
                  style={smallBtn}
                >
                  ⏱
                </button>
                <button
                  onClick={() => openEditForm(task)}
                  title="Изменить задачу"
                  aria-label={`Изменить: ${task.title}`}
                  style={smallBtn}
                >
                  ✎
                </button>
                <button
                  onClick={() => {
                    if (window.confirm(`Удалить задачу «${task.title}»?`)) {
                      deleteHabit(task.id);
                    }
                  }}
                  title="Удалить задачу"
                  aria-label="Удалить задачу"
                  style={{
                    background: "transparent",
                    border: "none",
                    padding: "6px",
                    cursor: "pointer",
                    color: c.muted,
                    opacity: 0.5,
                    display: "flex",
                    alignItems: "center",
                  }}
                >
                  <Icon name="trash" size={15} color={c.muted} />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>

      {/* 4. ВЫПОЛНЕННЫЕ ЗАДАЧИ С КНОПКОЙ ОТМЕНЫ (UNDO) */}
      {completedTasks.length > 0 && (
        <div style={{ marginBottom: "28px" }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: "10px",
              padding: "0 4px",
            }}
          >
            <span
              style={{
                color: c.muted,
                fontSize: "13px",
                fontWeight: "600",
              }}
            >
              Готово · {completedTasks.length}
            </span>
            <span style={{ color: c.muted, fontSize: "11px" }}>
              Тап — отменить
            </span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            {completedTasks.map((task) => {
              const pillarData = resolvePillar(task);
              return (
                <div
                  key={task.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    background: c.card,
                    padding: "14px 16px",
                    borderRadius: "16px",
                    border: `1px solid ${c.border}`,
                    opacity: 0.68,
                    gap: "12px",
                  }}
                >
                  <button
                    onClick={() => completeHabit(task.id)}
                    title="Отменить выполнение и вернуть очки"
                    aria-label={`Отменить: ${task.title}`}
                    style={{
                      width: "24px",
                      height: "24px",
                      borderRadius: "8px",
                      background: "rgba(16, 185, 129, 0.2)",
                      border: `1px solid ${c.success}`,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                      cursor: "pointer",
                      padding: 0,
                    }}
                  >
                    <Icon name="check" size={14} color={c.success} />
                  </button>
                  <div
                    style={{
                      flex: 1,
                      color: c.muted,
                      fontSize: "14px",
                      textDecoration: "line-through",
                    }}
                  >
                    {task.title}
                  </div>
                  <button
                    onClick={() => completeHabit(task.id)}
                    style={{
                      background: c.softBg,
                      border: "none",
                      color: c.muted,
                      fontSize: "11px",
                      fontWeight: "700",
                      padding: "5px 10px",
                      borderRadius: "999px",
                      cursor: "pointer",
                    }}
                  >
                    Отменить
                  </button>
                  <span
                    style={{
                      fontSize: "11px",
                      fontWeight: "700",
                      color: pillarData.color,
                    }}
                  >
                    <span
                      title={pillarData.short}
                      aria-label={pillarData.short}
                    >
                      ●
                    </span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 4б. ЗАДАЧИ НА ДРУГИЕ ДНИ (СВЁРНУТО) */}
      {otherDayTasks.length > 0 && (
        <div style={{ marginBottom: "28px" }}>
          <button
            type="button"
            onClick={() => setShowOtherDays((v) => !v)}
            aria-expanded={showOtherDays}
            style={{
              background: "transparent",
              border: "none",
              color: c.muted,
              fontSize: "13px",
              fontWeight: "600",
              cursor: "pointer",
              padding: "0 4px",
              marginBottom: "10px",
            }}
          >
            {showOtherDays ? "▾" : "▸"} Другие дни · {otherDayTasks.length}
          </button>
          {showOtherDays && (
            <div
              style={{ display: "flex", flexDirection: "column", gap: "8px" }}
            >
              {otherDayTasks.map((task) => {
                const pillarData = resolvePillar(task);
                return (
                  <div
                    key={task.id}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      background: c.card,
                      padding: "12px 14px",
                      borderRadius: "16px",
                      border: `1px solid ${c.border}`,
                      gap: "10px",
                    }}
                  >
                    <span
                      aria-hidden
                      style={{ color: pillarData.color, fontSize: "11px" }}
                    >
                      ●
                    </span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ color: c.text, fontSize: "14px" }}>
                        {task.title}
                      </div>
                      <div style={{ color: c.muted, fontSize: "11px" }}>
                        {scheduleLabel(task)}
                      </div>
                    </div>
                    <button
                      onClick={() => openEditForm(task)}
                      title="Изменить задачу"
                      aria-label={`Изменить: ${task.title}`}
                      style={smallBtn}
                    >
                      ✎
                    </button>
                    <button
                      onClick={() => {
                        if (window.confirm(`Удалить задачу «${task.title}»?`)) {
                          deleteHabit(task.id);
                        }
                      }}
                      title="Удалить задачу"
                      aria-label="Удалить задачу"
                      style={smallBtn}
                    >
                      <Icon name="trash" size={15} color={c.muted} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 5. ОТТОК ЭНЕРГИИ (МЯГКИЙ РАСКРЫВАЮЩИЙСЯ БЛОК БЕЗ ВИЗУАЛЬНОГО ДАВЛЕНИЯ) */}
      {!simpleMode && (
        <div
          style={{
            background: c.card,
            borderRadius: "20px",
            padding: "16px 18px",
            border: `1px solid ${c.border}`,
          }}
        >
          <div
            onClick={() => setShowDrainSection(!showDrainSection)}
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              cursor: "pointer",
            }}
          >
            <div>
              <div
                style={{
                  color: c.text,
                  fontSize: "13px",
                  fontWeight: "700",
                }}
              >
                Что забрало силы?
              </div>
              <div
                style={{ fontSize: "12px", color: c.muted, marginTop: "2px" }}
              >
                Энергия{" "}
                <strong
                  style={{
                    color:
                      (user?.pillars?.energy ?? 80) < 30 ? c.coral : c.amber,
                  }}
                >
                  {user?.pillars?.energy ?? user?.hp ?? 80}%
                </strong>
              </div>
            </div>
            <span
              style={{
                fontSize: "12px",
                color: c.muted,
                fontWeight: "600",
                background: c.softBg,
                padding: "6px 12px",
                borderRadius: "999px",
              }}
            >
              {showDrainSection ? "Скрыть" : "Отметить"}
            </span>
          </div>

          <AnimatePresence>
            {showDrainSection && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                style={{ overflow: "hidden" }}
              >
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: "8px",
                    marginTop: "14px",
                  }}
                >
                  {BAD_HABITS.map((bad) => (
                    <button
                      key={bad.id}
                      onClick={() => applyPenalty(bad.damage, bad)}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        background: c.softBg,
                        border: "none",
                        borderRadius: "14px",
                        padding: "12px",
                        cursor: "pointer",
                        textAlign: "left",
                        color: c.text,
                        gap: "8px",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "8px",
                          minWidth: 0,
                        }}
                      >
                        <span style={{ fontSize: "16px", flexShrink: 0 }}>
                          {bad.icon}
                        </span>
                        <span
                          style={{
                            fontSize: "12px",
                            fontWeight: "600",
                            color: c.text,
                            lineHeight: "1.25",
                          }}
                        >
                          {bad.title}
                        </span>
                      </div>
                      <span
                        style={{
                          fontSize: "11px",
                          color: c.coral,
                          fontWeight: "700",
                          background: "rgba(251, 113, 133, 0.14)",
                          padding: "3px 8px",
                          borderRadius: "999px",
                          flexShrink: 0,
                        }}
                      >
                        −{bad.damage}%
                      </span>
                    </button>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* 6. МОДАЛЬНОЕ ОКНО СОЗДАНИЯ ЗАДАЧИ (СТОЛП + ВЕС СЛОЖНОСТИ) */}
      <AnimatePresence>
        {showAddForm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeForm}
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(10, 12, 16, 0.75)",
              backdropFilter: "blur(6px)",
              WebkitBackdropFilter: "blur(6px)",
              zIndex: 1000,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "16px",
            }}
          >
            <motion.form
              initial={{ scale: 0.95, y: 10, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.95, y: 10, opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleAddTask}
              style={{
                background: c.card,
                width: "100%",
                maxWidth: "460px",
                padding: "24px 20px",
                borderRadius: "24px",
                border: `1px solid ${c.border}`,
              }}
            >
              <h4
                style={{
                  margin: "0 0 16px 0",
                  color: c.text,
                  fontSize: "18px",
                  fontWeight: "800",
                }}
              >
                {editingId ? "Изменить задачу" : "Новая задача"}
              </h4>

              <input
                autoFocus
                type="text"
                placeholder="Например: 10 минут прогулки"
                maxLength={LIMITS.title}
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                required
                style={{
                  width: "100%",
                  background: c.softBg,
                  border: `1px solid ${c.border}`,
                  color: c.text,
                  fontSize: "15px",
                  padding: "14px 16px",
                  borderRadius: "14px",
                  outline: "none",
                  marginBottom: "18px",
                }}
              />

              {/* Выбор Столпа */}
              <div style={{ marginBottom: "16px" }}>
                <div
                  style={{
                    color: c.muted,
                    fontSize: "12px",
                    marginBottom: "8px",
                    fontWeight: "600",
                  }}
                >
                  Сфера
                </div>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(3, 1fr)",
                    gap: "8px",
                  }}
                >
                  {PILLARS.map((p) => {
                    const selected = newTaskPillar === p.id;
                    return (
                      <button
                        type="button"
                        key={p.id}
                        onClick={() => setNewTaskPillar(p.id)}
                        style={{
                          padding: "12px 6px",
                          textAlign: "center",
                          borderRadius: "14px",
                          cursor: "pointer",
                          border: `1px solid ${
                            selected ? p.color : "transparent"
                          }`,
                          background: selected ? p.bg : c.softBg,
                        }}
                      >
                        <div
                          style={{
                            fontSize: "12px",
                            fontWeight: "800",
                            color: p.color,
                            marginBottom: "2px",
                          }}
                        >
                          {p.code}
                        </div>
                        <div
                          style={{
                            fontSize: "11px",
                            color: selected ? c.text : c.muted,
                            fontWeight: "600",
                          }}
                        >
                          {p.short}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Повтор */}
              <div style={{ marginBottom: "16px" }}>
                <div
                  style={{
                    color: c.muted,
                    fontSize: "12px",
                    marginBottom: "8px",
                    fontWeight: "600",
                  }}
                >
                  Повтор
                </div>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(3, 1fr)",
                    gap: "8px",
                  }}
                >
                  {REPEAT_OPTIONS.map((r) => {
                    const selected = newTaskRepeat === r.id;
                    return (
                      <button
                        type="button"
                        key={r.id}
                        aria-pressed={selected}
                        onClick={() => setNewTaskRepeat(r.id)}
                        style={{
                          padding: "10px 6px",
                          borderRadius: "14px",
                          cursor: "pointer",
                          fontSize: "12px",
                          fontWeight: "700",
                          color: selected ? c.text : c.muted,
                          border: `1px solid ${
                            selected ? c.success : "transparent"
                          }`,
                          background: selected
                            ? "rgba(16, 185, 129, 0.14)"
                            : c.softBg,
                        }}
                      >
                        {r.label}
                      </button>
                    );
                  })}
                </div>
                {newTaskRepeat === "weekdays" && (
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(7, 1fr)",
                      gap: "4px",
                      marginTop: "8px",
                    }}
                  >
                    {WEEKDAYS.map((w) => {
                      const selected = newTaskDays.includes(w.id);
                      return (
                        <button
                          type="button"
                          key={w.id}
                          aria-pressed={selected}
                          onClick={() => toggleDay(w.id)}
                          style={{
                            padding: "8px 0",
                            borderRadius: "10px",
                            cursor: "pointer",
                            fontSize: "12px",
                            fontWeight: "700",
                            color: selected ? "#0E1116" : c.muted,
                            border: "none",
                            background: selected ? c.success : c.softBg,
                          }}
                        >
                          {w.short}
                        </button>
                      );
                    })}
                  </div>
                )}
                {newTaskRepeat === "once" && (
                  <div
                    style={{
                      color: c.muted,
                      fontSize: "11px",
                      marginTop: "6px",
                    }}
                  >
                    Исчезнет на следующий день после выполнения
                  </div>
                )}
              </div>

              {/* Выбор веса сложности */}
              <div style={{ marginBottom: "22px" }}>
                <div
                  style={{
                    color: c.muted,
                    fontSize: "12px",
                    marginBottom: "8px",
                    fontWeight: "600",
                  }}
                >
                  Сложность
                </div>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(3, 1fr)",
                    gap: "8px",
                  }}
                >
                  {TASK_DIFFICULTIES.map((d) => {
                    const selected = newTaskDiff === d.id;
                    return (
                      <button
                        type="button"
                        key={d.id}
                        onClick={() => setNewTaskDiff(d.id)}
                        style={{
                          padding: "12px 6px",
                          textAlign: "center",
                          borderRadius: "14px",
                          cursor: "pointer",
                          border: `1px solid ${
                            selected ? c.success : "transparent"
                          }`,
                          background: selected
                            ? "rgba(16, 185, 129, 0.14)"
                            : c.softBg,
                        }}
                      >
                        <div
                          style={{
                            fontSize: "12px",
                            fontWeight: "700",
                            color: selected ? c.text : c.muted,
                            marginBottom: "2px",
                          }}
                        >
                          {d.label}
                        </div>
                        <div
                          style={{
                            fontSize: "10px",
                            color: c.success,
                            fontWeight: "700",
                          }}
                        >
                          +{d.xp} XP
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div style={{ display: "flex", gap: "10px" }}>
                <button
                  type="button"
                  onClick={closeForm}
                  style={{
                    flex: 1,
                    background: c.softBg,
                    color: c.muted,
                    border: "none",
                    borderRadius: "14px",
                    padding: "14px",
                    fontWeight: "600",
                    fontSize: "14px",
                    cursor: "pointer",
                  }}
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  style={{
                    flex: 2,
                    background: c.success,
                    color: "#0E1116",
                    border: "none",
                    borderRadius: "14px",
                    padding: "14px",
                    fontWeight: "700",
                    fontSize: "14px",
                    cursor: "pointer",
                  }}
                >
                  {editingId ? "Сохранить" : "Добавить"}
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
