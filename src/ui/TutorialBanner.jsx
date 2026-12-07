import { useContext } from "react";
import { GameContext } from "../context/GameContext";
import { motion, AnimatePresence } from "framer-motion";

export default function TutorialBanner({ pageId, title, text }) {
  const { tutorials, dismissTutorial, theme } = useContext(GameContext);

  if (!tutorials || !tutorials[pageId]) return null;

  const isLight = theme === "light";

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, height: 0 }}
        style={{
          background: isLight ? "#EEF2F6" : "#14171D",
          padding: "12px 14px",
          borderRadius: "10px",
          marginBottom: "16px",
          border: `1px solid ${isLight ? "#CBD5E1" : "#222631"}`,
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "space-between",
          gap: "12px",
        }}
      >
        <div style={{ flex: 1 }}>
          <div
            style={{
              color: isLight ? "#0F172A" : "#F1F5F9",
              fontSize: "12px",
              fontWeight: "700",
              marginBottom: "2px",
            }}
          >
            {title}
          </div>
          <div
            style={{
              color: isLight ? "#475569" : "#8B95A5",
              fontSize: "12px",
              lineHeight: "1.4",
            }}
          >
            {text}
          </div>
        </div>
        <button
          onClick={() => dismissTutorial(pageId)}
          title="Скрыть подсказку"
          style={{
            background: isLight ? "#E2E8F0" : "#1C2029",
            color: isLight ? "#0F172A" : "#94A3B8",
            border: `1px solid ${isLight ? "#CBD5E1" : "#2A303C"}`,
            padding: "4px 10px",
            borderRadius: "6px",
            fontSize: "11px",
            fontWeight: "700",
            cursor: "pointer",
            flexShrink: 0,
          }}
        >
          Понятно
        </button>
      </motion.div>
    </AnimatePresence>
  );
}
