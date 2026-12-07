import { useContext, useState } from "react";
import { GameContext } from "../context/GameContext";
import { dayKey } from "../utils/dates";
import { LIMITS } from "../utils/validation";
import { PILLARS } from "../data/constants";
import { motion, AnimatePresence } from "framer-motion";
import TutorialBanner from "../ui/TutorialBanner";
import { Icon } from "../ui/Icons";

const FREEZE_REASONS = [
  "Восстановление / Болезнь",
  "Высокая загрузка по учебе/работе",
  "Плановый день отдыха",
];

export default function Skills() {
  const {
    skills,
    progressSkill,
    freezeSkillToday,
    addSkill,
    deleteSkill,
    theme,
  } = useContext(GameContext);
  const [activeFilter, setActiveFilter] = useState("active");
  const [isAdding, setIsAdding] = useState(false);
  const [freezeMenuId, setFreezeMenuId] = useState(null);

  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newDays, setNewDays] = useState(30);
  const [newIcon, setNewIcon] = useState("🌱");
  const [newPillar, setNewPillar] = useState("mental");

  const todayRu = dayKey();

  const isLight = theme === "light";
  const c = {
    card: isLight ? "#FFFFFF" : "#151921",
    softBg: isLight ? "#F1F5F9" : "#1E2430",
    border: isLight ? "rgba(15, 23, 42, 0.07)" : "rgba(255, 255, 255, 0.07)",
    text: isLight ? "#0F172A" : "#F1F5F9",
    muted: isLight ? "#64748B" : "#8B95A5",
    accent: "#10B981",
    amber: "#F59E0B",
  };

  const activeCount = skills.filter((s) => !s.isCompleted).length;
  const completedCount = skills.filter((s) => s.isCompleted).length;

  const filteredMarathons = skills.filter((skill) => {
    if (activeFilter === "completed") return skill.isCompleted;
    return !skill.isCompleted;
  });

  const handleCreate = (e) => {
    e.preventDefault();
    const days = Number(newDays);
    if (!newTitle.trim() || !Number.isFinite(days) || days < 1) return;
    addSkill(newTitle, newDesc, newDays, newIcon, newPillar);
    setNewTitle("");
    setNewDesc("");
    setNewDays(30);
    setNewIcon("🌱");
    setNewPillar("mental");
    setIsAdding(false);
  };

  const handleDelete = (id, title) => {
    const isSure = window.confirm(`Удалить долгосрочную цель "${title}"?`);
    if (isSure) deleteSkill(id);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      style={{
        padding: "4px 16px 100px 16px",
        maxWidth: "580px",
        margin: "0 auto",
      }}
    >
      <TutorialBanner
        pageId="skills"
        title="Долгие цели без выгорания"
        text="Отмечай шаг каждый день. Если нужно восстановиться — нажми «Пауза дня» и выбери причину, чтобы бережно сохранить марафон."
      />

      {/* ШАПКА И КНОПКА СОЗДАНИЯ */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "16px",
          padding: "0 4px",
        }}
      >
        <div>
          <h2
            style={{
              margin: 0,
              fontSize: "20px",
              fontWeight: "800",
              color: c.text,
            }}
          >
            Цели и Марафоны
          </h2>
          <p style={{ margin: "3px 0 0 0", fontSize: "13px", color: c.muted }}>
            Устойчивые привычки в комфортном темпе
          </p>
        </div>

        <button
          onClick={() => setIsAdding(!isAdding)}
          style={{
            background: isAdding ? c.softBg : c.accent,
            color: isAdding ? c.text : "#0E1116",
            border: "none",
            borderRadius: "14px",
            padding: "10px 16px",
            fontWeight: "700",
            fontSize: "13px",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            gap: "6px",
          }}
        >
          {isAdding ? (
            "Закрыть"
          ) : (
            <>
              <Icon name="plus" size={15} color="#0E1116" /> Новая цель
            </>
          )}
        </button>
      </div>

      {/* ПЕРЕКЛЮЧАТЕЛЬ АКТИВНЫЕ / ЗАВЕРШЕННЫЕ */}
      <div
        style={{
          display: "flex",
          gap: "6px",
          background: c.card,
          padding: "6px",
          borderRadius: "18px",
          border: `1px solid ${c.border}`,
          marginBottom: "18px",
        }}
      >
        <button
          onClick={() => setActiveFilter("active")}
          style={{
            flex: 1,
            padding: "10px",
            borderRadius: "13px",
            border: "none",
            background: activeFilter === "active" ? c.softBg : "transparent",
            color: activeFilter === "active" ? c.text : c.muted,
            fontWeight: activeFilter === "active" ? "700" : "500",
            fontSize: "13px",
            cursor: "pointer",
          }}
        >
          В процессе ({activeCount})
        </button>
        <button
          onClick={() => setActiveFilter("completed")}
          style={{
            flex: 1,
            padding: "10px",
            borderRadius: "13px",
            border: "none",
            background: activeFilter === "completed" ? c.softBg : "transparent",
            color: activeFilter === "completed" ? c.accent : c.muted,
            fontWeight: activeFilter === "completed" ? "700" : "500",
            fontSize: "13px",
            cursor: "pointer",
          }}
        >
          Завершенные ({completedCount})
        </button>
      </div>

      {/* ФОРМА СОЗДАНИЯ ЦЕЛИ */}
      <AnimatePresence>
        {isAdding && (
          <motion.form
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            onSubmit={handleCreate}
            style={{
              background: c.card,
              padding: "22px 20px",
              borderRadius: "24px",
              border: `1px solid ${c.border}`,
              marginBottom: "20px",
            }}
          >
            <div style={{ display: "flex", gap: "10px", marginBottom: "12px" }}>
              <input
                type="text"
                value={newIcon}
                onChange={(e) => setNewIcon(e.target.value)}
                maxLength={2}
                style={{
                  width: "52px",
                  padding: "12px",
                  borderRadius: "14px",
                  background: c.softBg,
                  border: "none",
                  color: c.text,
                  fontSize: "18px",
                  textAlign: "center",
                  outline: "none",
                }}
              />
              <input
                type="text"
                placeholder="Название цели (например: 45 дней тренировок)"
                maxLength={LIMITS.title}
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                required
                style={{
                  flex: 1,
                  padding: "12px 16px",
                  borderRadius: "14px",
                  background: c.softBg,
                  border: "none",
                  color: c.text,
                  fontSize: "14px",
                  outline: "none",
                }}
              />
            </div>

            <textarea
              placeholder="Короткое описание ежедневного шага..."
              maxLength={LIMITS.desc}
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              rows={2}
              style={{
                width: "100%",
                padding: "12px 16px",
                borderRadius: "14px",
                background: c.softBg,
                border: "none",
                color: c.text,
                fontSize: "13px",
                marginBottom: "14px",
                resize: "vertical",
                outline: "none",
              }}
            />

            <div style={{ marginBottom: "14px" }}>
              <div
                style={{
                  fontSize: "12px",
                  color: c.muted,
                  fontWeight: "600",
                  marginBottom: "8px",
                }}
              >
                Сфера развития:
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(3, 1fr)",
                  gap: "8px",
                }}
              >
                {PILLARS.map((p) => {
                  const sel = newPillar === p.id;
                  return (
                    <button
                      type="button"
                      key={p.id}
                      onClick={() => setNewPillar(p.id)}
                      style={{
                        padding: "10px 6px",
                        borderRadius: "12px",
                        cursor: "pointer",
                        fontSize: "12px",
                        fontWeight: "700",
                        border: `1px solid ${sel ? p.color : "transparent"}`,
                        background: sel ? p.bg : c.softBg,
                        color: sel ? c.text : c.muted,
                      }}
                    >
                      {p.code} • {p.label.split(" ")[0]}
                    </button>
                  );
                })}
              </div>
            </div>

            <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  background: c.softBg,
                  padding: "10px 14px",
                  borderRadius: "14px",
                }}
              >
                <span
                  style={{
                    color: c.muted,
                    fontSize: "13px",
                    fontWeight: "600",
                  }}
                >
                  Дней:
                </span>
                <input
                  type="number"
                  min="1"
                  max="365"
                  value={newDays}
                  onChange={(e) => setNewDays(e.target.value)}
                  style={{
                    width: "52px",
                    background: "transparent",
                    border: "none",
                    color: c.text,
                    fontSize: "15px",
                    fontWeight: "800",
                    outline: "none",
                  }}
                />
              </div>

              <button
                type="submit"
                style={{
                  flex: 1,
                  padding: "13px",
                  background: c.accent,
                  color: "#0E1116",
                  border: "none",
                  borderRadius: "14px",
                  fontWeight: "700",
                  fontSize: "14px",
                  cursor: "pointer",
                }}
              >
                Начать марафон
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* СПИСОК МАРАФОНОВ */}
      <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
        {filteredMarathons.map((marathon) => {
          const progressPercent = Math.min(
            (marathon.progress / Math.max(1, marathon.maxProgress)) * 100,
            100,
          );
          const isAlreadyDoneToday = marathon.lastStepDate === todayRu;
          const isFrozenToday = marathon.lastFreezeDate === todayRu;
          const pillarInfo =
            PILLARS.find((p) => p.id === (marathon.pillar || "mental")) ||
            PILLARS[1];

          return (
            <div
              key={marathon.id}
              style={{
                background: c.card,
                border: marathon.isCompleted
                  ? "1px solid rgba(16, 185, 129, 0.4)"
                  : `1px solid ${c.border}`,
                padding: "22px 20px",
                borderRadius: "24px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  gap: "12px",
                  marginBottom: "16px",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    gap: "14px",
                    alignItems: "flex-start",
                  }}
                >
                  <div
                    style={{
                      width: "48px",
                      height: "48px",
                      borderRadius: "16px",
                      background: c.softBg,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "22px",
                      flexShrink: 0,
                    }}
                  >
                    {marathon.icon}
                  </div>
                  <div>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                        marginBottom: "4px",
                        flexWrap: "wrap",
                      }}
                    >
                      <span
                        style={{
                          fontSize: "10px",
                          fontWeight: "800",
                          color: pillarInfo.color,
                          background: pillarInfo.bg,
                          padding: "3px 8px",
                          borderRadius: "999px",
                        }}
                      >
                        {pillarInfo.code}
                      </span>
                      <h3
                        style={{
                          margin: 0,
                          color: c.text,
                          fontSize: "16px",
                          fontWeight: "700",
                        }}
                      >
                        {marathon.title}
                      </h3>
                    </div>
                    {marathon.desc && (
                      <p
                        style={{
                          margin: 0,
                          color: c.muted,
                          fontSize: "13px",
                          lineHeight: "1.45",
                        }}
                      >
                        {marathon.desc}
                      </p>
                    )}
                  </div>
                </div>

                <button
                  onClick={() => handleDelete(marathon.id, marathon.title)}
                  title="Удалить цель"
                  style={{
                    background: "transparent",
                    border: "none",
                    color: c.muted,
                    opacity: 0.45,
                    padding: "4px",
                    cursor: "pointer",
                  }}
                >
                  <Icon name="trash" size={15} color={c.muted} />
                </button>
              </div>

              <div
                style={{ marginBottom: marathon.isCompleted ? "0" : "16px" }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    fontSize: "12px",
                    marginBottom: "8px",
                    flexWrap: "wrap",
                    gap: "4px",
                  }}
                >
                  <span style={{ color: c.muted }}>
                    Финал:{" "}
                    <strong style={{ color: c.amber }}>
                      +{marathon.finalGold} зол.
                    </strong>{" "}
                    •{" "}
                    <strong style={{ color: "#3B82F6" }}>
                      +{marathon.finalXp} XP
                    </strong>
                    {(marathon.freezeCount || 0) > 0 && (
                      <span style={{ marginLeft: "8px", color: c.muted }}>
                        • Дней отдыха: {marathon.freezeCount}
                      </span>
                    )}
                  </span>
                  <span style={{ color: c.text, fontWeight: "700" }}>
                    {marathon.progress} из {marathon.maxProgress} дн. (
                    {Math.round(progressPercent)}%)
                  </span>
                </div>

                <div
                  style={{
                    background: c.softBg,
                    height: "8px",
                    borderRadius: "999px",
                    overflow: "hidden",
                  }}
                >
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${progressPercent}%` }}
                    transition={{ duration: 0.4 }}
                    style={{
                      background: marathon.isCompleted
                        ? c.accent
                        : pillarInfo.color,
                      height: "100%",
                      borderRadius: "999px",
                    }}
                  />
                </div>
              </div>

              {!marathon.isCompleted && (
                <div>
                  {isAlreadyDoneToday ? (
                    <div
                      style={{
                        width: "100%",
                        padding: "12px",
                        borderRadius: "14px",
                        background: c.softBg,
                        color: c.accent,
                        fontWeight: "700",
                        fontSize: "13px",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: "6px",
                      }}
                    >
                      <Icon name="check" size={15} color={c.accent} /> Шаг на
                      сегодня засчитан (+{marathon.xpPerStep} XP)
                    </div>
                  ) : isFrozenToday ? (
                    <div
                      style={{
                        width: "100%",
                        padding: "12px",
                        borderRadius: "14px",
                        background: "rgba(245, 158, 11, 0.12)",
                        color: c.amber,
                        fontWeight: "600",
                        fontSize: "13px",
                        textAlign: "center",
                      }}
                    >
                      🌿 Осознанная пауза:{" "}
                      {marathon.lastFreezeReason || "Восстановление"}
                    </div>
                  ) : (
                    <div style={{ display: "flex", gap: "8px" }}>
                      <button
                        onClick={() => progressSkill(marathon.id)}
                        style={{
                          flex: 2,
                          padding: "13px",
                          borderRadius: "14px",
                          border: "none",
                          background: c.accent,
                          color: "#0E1116",
                          fontWeight: "700",
                          fontSize: "13px",
                          cursor: "pointer",
                        }}
                      >
                        Отметить шаг (+{marathon.xpPerStep} XP)
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setFreezeMenuId(
                            freezeMenuId === marathon.id ? null : marathon.id,
                          )
                        }
                        style={{
                          flex: 1,
                          padding: "13px 10px",
                          borderRadius: "14px",
                          border: "none",
                          background: c.softBg,
                          color: c.muted,
                          fontWeight: "600",
                          fontSize: "12px",
                          cursor: "pointer",
                        }}
                      >
                        Пауза дня
                      </button>
                    </div>
                  )}

                  {freezeMenuId === marathon.id &&
                    !isAlreadyDoneToday &&
                    !isFrozenToday && (
                      <div
                        style={{
                          marginTop: "10px",
                          padding: "14px",
                          background: c.softBg,
                          borderRadius: "16px",
                        }}
                      >
                        <div
                          style={{
                            fontSize: "12px",
                            color: c.muted,
                            fontWeight: "600",
                            marginBottom: "8px",
                          }}
                        >
                          Выбери причину передышки (марафон сохранится):
                        </div>
                        <div
                          style={{
                            display: "flex",
                            flexDirection: "column",
                            gap: "6px",
                          }}
                        >
                          {FREEZE_REASONS.map((reason) => (
                            <button
                              key={reason}
                              type="button"
                              onClick={() => {
                                freezeSkillToday(marathon.id, reason);
                                setFreezeMenuId(null);
                              }}
                              style={{
                                textAlign: "left",
                                padding: "10px 12px",
                                borderRadius: "12px",
                                border: `1px solid ${c.border}`,
                                background: c.card,
                                color: c.text,
                                fontSize: "12px",
                                fontWeight: "600",
                                cursor: "pointer",
                              }}
                            >
                              • {reason}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                </div>
              )}
            </div>
          );
        })}

        {filteredMarathons.length === 0 && !isAdding && (
          <div
            style={{
              background: c.card,
              padding: "36px 20px",
              borderRadius: "22px",
              textAlign: "center",
              border: `1px dashed ${c.border}`,
              color: c.muted,
              fontSize: "13px",
            }}
          >
            В этом разделе пока нет целей. Нажми «Новая цель», чтобы запустить
            марафон.
          </div>
        )}
      </div>
    </motion.div>
  );
}
