import { useContext, useState } from "react";
import { GameContext } from "../context/GameContext";
import { motion } from "framer-motion";

// Короткая подсказка раздела. Новичок видит её сразу; после «Понятно»
// она сворачивается в маленькую кнопку «?» и открывается только по запросу.
export default function TutorialBanner({ pageId, title, text }) {
  const { tutorials, dismissTutorial, theme } = useContext(GameContext);
  const [peek, setPeek] = useState(false);

  const isLight = theme === "light";
  const firstVisit = Boolean(tutorials?.[pageId]);
  const open = firstVisit || peek;

  const muted = isLight ? "#64748B" : "#8B95A5";
  const border = isLight
    ? "rgba(15, 23, 42, 0.1)"
    : "rgba(255, 255, 255, 0.08)";

  return (
    <div style={{ marginBottom: open ? "14px" : "4px" }}>
      {open ? (
        <motion.div
          key="tip"
          role="note"
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.15 }}
          style={{
            background: isLight ? "#EEF2F6" : "#14171D",
            padding: "10px 12px",
            borderRadius: "12px",
            border: `1px solid ${border}`,
            display: "flex",
            alignItems: "center",
            gap: "10px",
          }}
        >
          <span aria-hidden style={{ fontSize: "15px" }}>
            💡
          </span>
          <div
            style={{
              flex: 1,
              fontSize: "13px",
              lineHeight: 1.4,
              color: isLight ? "#334155" : "#CBD5E1",
            }}
          >
            {title && (
              <strong style={{ color: isLight ? "#0F172A" : "#F1F5F9" }}>
                {title}.{" "}
              </strong>
            )}
            {text}
          </div>
          <button
            type="button"
            onClick={() =>
              firstVisit ? dismissTutorial(pageId) : setPeek(false)
            }
            style={{
              background: "transparent",
              color: "#10B981",
              border: "none",
              padding: "4px 2px",
              fontSize: "13px",
              fontWeight: 700,
              cursor: "pointer",
              flexShrink: 0,
            }}
          >
            {firstVisit ? "Понятно" : "Скрыть"}
          </button>
        </motion.div>
      ) : (
        <div style={{ display: "flex", justifyContent: "flex-end" }}>
          <button
            type="button"
            onClick={() => setPeek(true)}
            aria-label="Подсказка по разделу"
            title="Подсказка"
            style={{
              width: "26px",
              height: "26px",
              borderRadius: "50%",
              border: `1px solid ${border}`,
              background: "transparent",
              color: muted,
              fontSize: "13px",
              fontWeight: 700,
              cursor: "pointer",
              lineHeight: 1,
            }}
          >
            ?
          </button>
        </div>
      )}
    </div>
  );
}
