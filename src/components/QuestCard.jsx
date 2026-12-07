import { motion } from "framer-motion";
import { PILLARS, TASK_DIFFICULTIES } from "../data/constants";
import { Icon } from "../ui/Icons";

export default function QuestCard({ task, onToggle, onDelete, theme }) {
  const isLight = theme === "light";
  const c = {
    card: isLight ? "#FFFFFF" : "#151921",
    softBg: isLight ? "#F1F5F9" : "#1E2430",
    border: isLight ? "rgba(15, 23, 42, 0.07)" : "rgba(255, 255, 255, 0.07)",
    text: isLight ? "#0F172A" : "#F1F5F9",
    muted: isLight ? "#64748B" : "#8B95A5",
  };

  const pillarId =
    task.pillar ||
    (task.stat === "int"
      ? "mental"
      : task.stat === "end"
        ? "energy"
        : "physical");
  const pillarData = PILLARS.find((p) => p.id === pillarId) || PILLARS[0];
  const diffData =
    TASK_DIFFICULTIES.find((d) => d.id === task.difficulty) ||
    TASK_DIFFICULTIES[1];

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: task.isCompleted ? 0.65 : 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.18 }}
      style={{
        display: "flex",
        alignItems: "center",
        background: c.card,
        padding: "16px 18px",
        borderRadius: "18px",
        border: `1px solid ${c.border}`,
        boxShadow:
          isLight && !task.isCompleted
            ? "0 4px 16px rgba(15, 23, 42, 0.025)"
            : "none",
        gap: "14px",
      }}
    >
      {/* Крупный чекбокс (работает и на выполнение, и на Undo) */}
      <button
        onClick={() => onToggle(task.id)}
        title={
          task.isCompleted ? "Отменить выполнение (Undo)" : "Выполнить задачу"
        }
        style={{
          width: "26px",
          height: "26px",
          borderRadius: "9px",
          border: task.isCompleted ? "none" : `2px solid ${pillarData.color}`,
          background: task.isCompleted ? "#10B981" : "transparent",
          cursor: "pointer",
          flexShrink: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: 0,
          transition: "all 0.2s ease",
        }}
      >
        {task.isCompleted && <Icon name="check" size={15} color="#0E1116" />}
      </button>

      {/* Название и параметры сложности */}
      <div
        onClick={() => onToggle(task.id)}
        style={{ flex: 1, minWidth: 0, cursor: "pointer" }}
      >
        <div
          style={{
            color: task.isCompleted ? c.muted : c.text,
            fontSize: "15px",
            fontWeight: "600",
            lineHeight: "1.35",
            marginBottom: "4px",
            textDecoration: task.isCompleted ? "line-through" : "none",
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
          <span style={{ color: pillarData.color, fontWeight: "700" }}>
            {pillarData.label}
          </span>
          <span>•</span>
          <span>
            {diffData.label} (+{diffData.xp} XP, +{diffData.gold} зол.)
          </span>
        </div>
      </div>

      {/* Кнопка возврата (Undo) для выполненных ИЛИ бейдж столпа для активных */}
      {task.isCompleted ? (
        <button
          onClick={() => onToggle(task.id)}
          style={{
            background: c.softBg,
            border: "none",
            color: c.muted,
            fontSize: "11px",
            fontWeight: "700",
            padding: "6px 10px",
            borderRadius: "999px",
            cursor: "pointer",
            flexShrink: 0,
          }}
        >
          Вернуть
        </button>
      ) : (
        <span
          style={{
            background: pillarData.bg,
            color: pillarData.color,
            fontSize: "11px",
            fontWeight: "700",
            padding: "5px 10px",
            borderRadius: "999px",
            flexShrink: 0,
          }}
        >
          +{diffData.pillarDelta}%
        </span>
      )}

      {/* Удаление */}
      <button
        onClick={() => onDelete(task.id)}
        title="Удалить задачу"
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
}
