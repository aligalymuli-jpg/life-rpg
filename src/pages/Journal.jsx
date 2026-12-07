import { useState, useContext, useMemo } from "react";
import { GameContext } from "../context/GameContext";
import { LIMITS } from "../utils/validation";
import {
  JOURNAL_STATES,
  JOURNAL_TRIGGERS,
  SMART_PROMPTS,
} from "../data/constants";
import { motion, AnimatePresence } from "framer-motion";
import TutorialBanner from "../ui/TutorialBanner";
import { Icon } from "../ui/Icons";

export default function Journal() {
  const { journal, addJournalEntry, deleteJournalEntry, theme } =
    useContext(GameContext);
  const [text, setText] = useState("");
  const [selectedState, setSelectedState] = useState(JOURNAL_STATES[1]);
  const [selectedTrigger, setSelectedTrigger] = useState(JOURNAL_TRIGGERS[0]);
  const [showPrompts, setShowPrompts] = useState(false);

  const isLight = theme === "light";
  const c = {
    card: isLight ? "#FFFFFF" : "#151921",
    softBg: isLight ? "#F1F5F9" : "#1E2430",
    border: isLight ? "rgba(15, 23, 42, 0.07)" : "rgba(255, 255, 255, 0.07)",
    text: isLight ? "#0F172A" : "#F1F5F9",
    muted: isLight ? "#64748B" : "#8B95A5",
    accent: "#10B981",
  };

  const currentPrompts = SMART_PROMPTS[selectedState.id] || SMART_PROMPTS.calm;
  const charCount = text.trim().length;
  const isDeepEnough = charCount >= 60;

  const handleInsertPrompt = (promptText) => {
    setText((prev) =>
      prev ? `${prev}\n\n— ${promptText}\n` : `— ${promptText}\n`,
    );
  };

  const handleSubmit = () => {
    if (!text.trim()) return;
    addJournalEntry(text, selectedState, selectedTrigger);
    setText("");
  };

  const mentalSummary = useMemo(() => {
    if (journal.length === 0) return null;
    const recent = journal.slice(0, 14);
    const triggerCounts = {};
    let tensionCount = 0;

    recent.forEach((e) => {
      const tr = e.trigger || "Общее";
      triggerCounts[tr] = (triggerCounts[tr] || 0) + 1;
      if (e.mood?.id === "anxiety" || e.mood?.id === "burnout")
        tensionCount += 1;
    });

    const topTrigger =
      Object.entries(triggerCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ||
      "Учеба и Проекты";
    return { topTrigger, tensionCount, total: recent.length };
  }, [journal]);

  return (
    <div
      style={{
        padding: "4px 16px 100px 16px",
        maxWidth: "580px",
        margin: "0 auto",
      }}
    >
      <TutorialBanner
        pageId="journal"
        title="Вечерняя летопись и разгрузка ума"
        text="Запись от 60 символов помогает разложить мысли по полочкам и восстанавливает +10% Ментальной ясности и +8% Энергии."
      />

      {/* МЯГКАЯ СВОДКА ЗА 14 ЗАПИСЕЙ */}
      {mentalSummary && (
        <div
          style={{
            background: c.card,
            padding: "16px 18px",
            borderRadius: "20px",
            border: `1px solid ${c.border}`,
            marginBottom: "16px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "8px",
          }}
        >
          <div>
            <div
              style={{ fontSize: "11px", color: c.muted, fontWeight: "600" }}
            >
              Наблюдение за последние {mentalSummary.total} зап.
            </div>
            <div
              style={{
                fontSize: "14px",
                fontWeight: "700",
                color: c.text,
                marginTop: "2px",
              }}
            >
              Частая тема:{" "}
              <span style={{ color: "#3B82F6" }}>
                {mentalSummary.topTrigger}
              </span>
            </div>
          </div>
          <div
            style={{
              fontSize: "12px",
              color: mentalSummary.tensionCount > 4 ? "#F59E0B" : c.accent,
              fontWeight: "600",
              background: c.softBg,
              padding: "6px 12px",
              borderRadius: "999px",
            }}
          >
            Дней усталости: {mentalSummary.tensionCount} из{" "}
            {mentalSummary.total}
          </div>
        </div>
      )}

      {/* УЮТНАЯ КАРТОЧКА РЕФЛЕКСИИ */}
      <div
        style={{
          background: c.card,
          padding: "22px 20px",
          borderRadius: "24px",
          border: `1px solid ${c.border}`,
          boxShadow: isLight ? "0 10px 30px rgba(15, 23, 42, 0.03)" : "none",
          marginBottom: "26px",
        }}
      >
        <div
          style={{
            fontSize: "13px",
            color: c.text,
            fontWeight: "700",
            marginBottom: "10px",
          }}
        >
          Как ощущается сегодняшний день?
        </div>

        {/* 5 состояний */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(5, 1fr)",
            gap: "8px",
            marginBottom: "16px",
          }}
        >
          {JOURNAL_STATES.map((st) => {
            const isSelected = selectedState.id === st.id;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => setSelectedState(st)}
                style={{
                  padding: "10px 4px",
                  borderRadius: "14px",
                  cursor: "pointer",
                  textAlign: "center",
                  border: `1px solid ${isSelected ? st.color : "transparent"}`,
                  background: isSelected ? `${st.color}18` : c.softBg,
                  transition: "all 0.2s ease",
                }}
              >
                <div style={{ fontSize: "18px", marginBottom: "4px" }}>
                  {st.icon}
                </div>
                <div
                  style={{
                    fontSize: "10px",
                    fontWeight: isSelected ? "700" : "500",
                    color: isSelected ? c.text : c.muted,
                  }}
                >
                  {st.label}
                </div>
              </button>
            );
          })}
        </div>

        {/* Чипсы сферы внимания (Триггер) */}
        <div
          style={{
            fontSize: "12px",
            color: c.muted,
            fontWeight: "600",
            marginBottom: "8px",
          }}
        >
          Главная сфера дня:
        </div>
        <div
          style={{
            display: "flex",
            gap: "6px",
            flexWrap: "wrap",
            marginBottom: "16px",
          }}
        >
          {JOURNAL_TRIGGERS.map((tr) => {
            const active = selectedTrigger === tr;
            return (
              <button
                key={tr}
                type="button"
                onClick={() => setSelectedTrigger(tr)}
                style={{
                  padding: "6px 12px",
                  borderRadius: "999px",
                  fontSize: "12px",
                  fontWeight: active ? "700" : "500",
                  cursor: "pointer",
                  background: active ? "rgba(59, 130, 246, 0.14)" : c.softBg,
                  color: active ? "#3B82F6" : c.muted,
                  border: `1px solid ${active ? "#3B82F6" : "transparent"}`,
                }}
              >
                {tr}
              </button>
            );
          })}
        </div>

        {/* Раскрывающиеся умные вопросы (не загромождают экран, но доступны в 1 тап) */}
        <div style={{ marginBottom: "12px" }}>
          <button
            type="button"
            onClick={() => setShowPrompts(!showPrompts)}
            style={{
              background: "transparent",
              border: "none",
              color: "#3B82F6",
              fontSize: "12px",
              fontWeight: "700",
              cursor: "pointer",
              padding: "4px 0",
            }}
          >
            {showPrompts
              ? "Скрыть вопросы-подсказки ▲"
              : "✨ Показать направляющие вопросы для размышления ▼"}
          </button>

          <AnimatePresence>
            {showPrompts && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "6px",
                  marginTop: "8px",
                  overflow: "hidden",
                }}
              >
                {currentPrompts.map((q, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => handleInsertPrompt(q)}
                    style={{
                      textAlign: "left",
                      background: c.softBg,
                      border: "none",
                      color: c.text,
                      padding: "10px 14px",
                      borderRadius: "12px",
                      fontSize: "12px",
                      cursor: "pointer",
                      lineHeight: "1.4",
                    }}
                  >
                    <span
                      style={{
                        color: selectedState.color,
                        fontWeight: "800",
                        marginRight: "6px",
                      }}
                    >
                      →
                    </span>
                    {q}
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <textarea
          placeholder="Выгрузи мысли, чтобы освободить голову перед сном..."
          value={text}
          maxLength={LIMITS.journal}
          onChange={(e) => setText(e.target.value)}
          style={{
            width: "100%",
            minHeight: "140px",
            padding: "16px",
            borderRadius: "18px",
            background: c.softBg,
            border: `1px solid ${c.border}`,
            color: c.text,
            fontSize: "15px",
            lineHeight: "1.6",
            resize: "vertical",
            marginBottom: "14px",
            outline: "none",
          }}
        />

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "12px",
            flexWrap: "wrap",
          }}
        >
          <div
            style={{
              fontSize: "12px",
              color: isDeepEnough ? c.accent : c.muted,
              fontWeight: "600",
            }}
          >
            {isDeepEnough
              ? `✓ Глубокая запись (+${selectedState.mentalDelta}% Менталки и +${selectedState.energyDelta}% Энергии)`
              : `Для бонуса восстановления: ${charCount} из 60 симв.`}
          </div>

          <button
            type="button"
            onClick={handleSubmit}
            disabled={!text.trim()}
            style={{
              background: text.trim() ? c.accent : c.softBg,
              color: text.trim() ? "#0E1116" : c.muted,
              border: "none",
              padding: "12px 24px",
              borderRadius: "14px",
              cursor: text.trim() ? "pointer" : "default",
              fontWeight: "700",
              fontSize: "14px",
            }}
          >
            Сохранить запись
          </button>
        </div>
      </div>

      {/* АРХИВ ЗАПИСЕЙ */}
      <div
        style={{
          fontSize: "13px",
          color: c.muted,
          fontWeight: "600",
          marginBottom: "12px",
          paddingLeft: "4px",
        }}
      >
        Твой архив ({journal.length})
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
        <AnimatePresence>
          {journal.map((entry) => {
            const moodData = entry.mood || JOURNAL_STATES[1];
            return (
              <motion.div
                key={entry.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                style={{
                  background: c.card,
                  padding: "18px 20px",
                  borderRadius: "20px",
                  border: `1px solid ${c.border}`,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: "10px",
                    flexWrap: "wrap",
                    gap: "6px",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                      flexWrap: "wrap",
                    }}
                  >
                    <span
                      style={{
                        background: `${moodData.color}18`,
                        color: moodData.color,
                        padding: "4px 10px",
                        borderRadius: "999px",
                        fontSize: "12px",
                        fontWeight: "700",
                      }}
                    >
                      {moodData.icon} {moodData.label}
                    </span>
                    {entry.trigger && (
                      <span
                        style={{
                          background: c.softBg,
                          color: c.muted,
                          padding: "4px 10px",
                          borderRadius: "999px",
                          fontSize: "11px",
                          fontWeight: "600",
                        }}
                      >
                        {entry.trigger}
                      </span>
                    )}
                    <span style={{ color: c.muted, fontSize: "12px" }}>
                      {new Date(entry.date).toLocaleDateString("ru-RU", {
                        day: "numeric",
                        month: "long",
                      })}
                    </span>
                  </div>

                  <button
                    aria-label="Удалить запись"
                    onClick={() => {
                      if (window.confirm("Удалить эту запись из Летописи?")) {
                        deleteJournalEntry(entry.id);
                      }
                    }}
                    title="Удалить запись"
                    style={{
                      background: "transparent",
                      border: "none",
                      color: c.muted,
                      opacity: 0.5,
                      cursor: "pointer",
                      padding: "4px",
                    }}
                  >
                    <Icon name="trash" size={14} color={c.muted} />
                  </button>
                </div>

                <div
                  style={{
                    color: c.text,
                    fontSize: "14px",
                    lineHeight: "1.65",
                    whiteSpace: "pre-wrap",
                  }}
                >
                  {entry.text}
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>

        {journal.length === 0 && (
          <div
            style={{
              textAlign: "center",
              padding: "36px 20px",
              color: c.muted,
              background: c.card,
              border: `1px dashed ${c.border}`,
              borderRadius: "20px",
              fontSize: "13px",
            }}
          >
            Записей пока нет. Сделай первую заметку выше, чтобы разгрузить
            голову.
          </div>
        )}
      </div>
    </div>
  );
}
