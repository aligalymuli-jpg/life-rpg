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
  const {
    journal,
    addJournalEntry,
    updateJournalEntry,
    deleteJournalEntry,
    theme,
  } = useContext(GameContext);
  const [text, setText] = useState("");
  const [selectedState, setSelectedState] = useState(JOURNAL_STATES[1]);
  const [selectedTrigger, setSelectedTrigger] = useState(JOURNAL_TRIGGERS[0]);
  const [showPrompts, setShowPrompts] = useState(false);
  const [showTopics, setShowTopics] = useState(false);
  const [archiveLimit, setArchiveLimit] = useState(15);
  const [editingId, setEditingId] = useState(null);
  const [editText, setEditText] = useState("");

  const saveEdit = () => {
    if (updateJournalEntry(editingId, editText) !== false) setEditingId(null);
  };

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
        text="Пара строк о дне. От 60 символов — бонус к силам (раз в день)."
      />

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
          Как ты сегодня?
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

        {/* Тема дня и вопросы-подсказки — по запросу */}
        <div
          style={{
            display: "flex",
            gap: "8px",
            flexWrap: "wrap",
            marginBottom: "10px",
          }}
        >
          <button
            type="button"
            onClick={() => setShowTopics((v) => !v)}
            aria-expanded={showTopics}
            style={{
              background: c.softBg,
              border: "none",
              color: c.text,
              fontSize: "12px",
              fontWeight: "600",
              cursor: "pointer",
              padding: "6px 12px",
              borderRadius: "999px",
            }}
          >
            Тема: {selectedTrigger} {showTopics ? "▴" : "▾"}
          </button>
          <button
            type="button"
            onClick={() => setShowPrompts(!showPrompts)}
            aria-expanded={showPrompts}
            style={{
              background: c.softBg,
              border: "none",
              color: "#3B82F6",
              fontSize: "12px",
              fontWeight: "700",
              cursor: "pointer",
              padding: "6px 12px",
              borderRadius: "999px",
            }}
          >
            ✨ Вопросы {showPrompts ? "▴" : "▾"}
          </button>
        </div>
        {showTopics && (
          <div
            style={{
              display: "flex",
              gap: "6px",
              flexWrap: "wrap",
              marginBottom: "12px",
            }}
          >
            {JOURNAL_TRIGGERS.map((tr) => {
              const active = selectedTrigger === tr;
              return (
                <button
                  key={tr}
                  type="button"
                  onClick={() => {
                    setSelectedTrigger(tr);
                    setShowTopics(false);
                  }}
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
        )}

        {/* Вопросы-подсказки: тап вставляет вопрос в запись */}
        <div style={{ marginBottom: "12px" }}>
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
          placeholder="Что было за день?"
          value={text}
          maxLength={LIMITS.journal}
          onChange={(e) => setText(e.target.value)}
          style={{
            width: "100%",
            minHeight: "120px",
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
              ? "✓ Хватает на бонус"
              : `Бонус от 60 символов · ${charCount}/60`}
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
            Сохранить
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
        Архив · {journal.length}
        {mentalSummary && (
          <span style={{ fontWeight: 500 }}>
            {" "}
            · чаще всего «{mentalSummary.topTrigger}»
            {mentalSummary.tensionCount > 0 &&
              ` · тяжёлых дней ${mentalSummary.tensionCount}/${mentalSummary.total}`}
          </span>
        )}
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
        <AnimatePresence>
          {journal.slice(0, archiveLimit).map((entry) => {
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

                  <div style={{ display: "flex", flexShrink: 0 }}>
                    <button
                      aria-label="Изменить запись"
                      title="Изменить запись"
                      onClick={() => {
                        setEditingId(entry.id);
                        setEditText(entry.text || "");
                      }}
                      style={{
                        background: "transparent",
                        border: "none",
                        color: c.muted,
                        opacity: 0.6,
                        cursor: "pointer",
                        padding: "4px 6px",
                        fontSize: "14px",
                        lineHeight: 1,
                      }}
                    >
                      ✎
                    </button>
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
                </div>

                {editingId === entry.id ? (
                  <div>
                    <textarea
                      autoFocus
                      aria-label="Текст записи"
                      value={editText}
                      maxLength={LIMITS.journal}
                      onChange={(e) => setEditText(e.target.value)}
                      rows={4}
                      style={{
                        width: "100%",
                        padding: "12px 14px",
                        borderRadius: "14px",
                        background: c.softBg,
                        border: `1px solid ${c.border}`,
                        color: c.text,
                        fontSize: "14px",
                        lineHeight: "1.55",
                        resize: "vertical",
                        outline: "none",
                      }}
                    />
                    <div
                      style={{ display: "flex", gap: "8px", marginTop: "8px" }}
                    >
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        style={{
                          flex: 1,
                          background: c.softBg,
                          color: c.muted,
                          border: "none",
                          borderRadius: "12px",
                          padding: "10px",
                          fontWeight: 600,
                          fontSize: "13px",
                          cursor: "pointer",
                        }}
                      >
                        Отмена
                      </button>
                      <button
                        type="button"
                        onClick={saveEdit}
                        disabled={!editText.trim()}
                        style={{
                          flex: 2,
                          background: "#10B981",
                          color: "#0E1116",
                          border: "none",
                          borderRadius: "12px",
                          padding: "10px",
                          fontWeight: 700,
                          fontSize: "13px",
                          cursor: "pointer",
                          opacity: editText.trim() ? 1 : 0.5,
                        }}
                      >
                        Сохранить
                      </button>
                    </div>
                  </div>
                ) : (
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
                )}
              </motion.div>
            );
          })}
        </AnimatePresence>

        {journal.length > archiveLimit && (
          <button
            type="button"
            onClick={() => setArchiveLimit((n) => n + 20)}
            style={{
              background: "transparent",
              border: `1px solid ${c.border}`,
              color: c.text,
              borderRadius: "14px",
              padding: "12px",
              fontSize: "13px",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            Показать ещё ({journal.length - archiveLimit})
          </button>
        )}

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
            Здесь появятся твои записи
          </div>
        )}
      </div>
    </div>
  );
}
