import { motion, AnimatePresence } from "framer-motion";
import { Icon } from "./Icons";

export default function LevelUpModal({ show, level, onClose }) {
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(9, 11, 15, 0.88)",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            zIndex: 9999,
            padding: "20px",
          }}
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.92, y: 20, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.95, opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={(e) => e.stopPropagation()}
            style={{
              background: "#14171D",
              border: "1px solid #F59E0B",
              borderRadius: "14px",
              padding: "32px 28px",
              textAlign: "center",
              maxWidth: "360px",
              width: "100%",
            }}
          >
            <div
              style={{
                width: "56px",
                height: "56px",
                borderRadius: "12px",
                background: "rgba(245, 158, 11, 0.12)",
                border: "1px solid rgba(245, 158, 11, 0.35)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                margin: "0 auto 18px auto",
              }}
            >
              <Icon name="tavern" size={28} color="#F59E0B" />
            </div>
            <div
              style={{
                color: "#F59E0B",
                fontSize: "11px",
                fontWeight: "700",
                textTransform: "uppercase",
                letterSpacing: "0.14em",
                marginBottom: "6px",
              }}
            >
              Новый ранг достигнут
            </div>
            <h2
              style={{
                fontSize: "28px",
                color: "#F1F5F9",
                margin: "0 0 8px 0",
                fontWeight: "800",
              }}
            >
              Уровень {level}
            </h2>
            <p
              style={{
                color: "#8B95A5",
                fontSize: "13px",
                margin: "0 0 24px 0",
                lineHeight: "1.5",
              }}
            >
              Дисциплина приносит плоды. Твои базовые характеристики и статус
              выросли.
            </p>
            <button
              onClick={onClose}
              style={{
                width: "100%",
                padding: "13px 24px",
                fontSize: "14px",
                fontWeight: "700",
                background: "#F59E0B",
                color: "#0D0F12",
                border: "none",
                borderRadius: "8px",
                cursor: "pointer",
              }}
            >
              Продолжить
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
