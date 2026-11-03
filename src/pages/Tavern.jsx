import { useState, useEffect, useContext, useCallback } from "react";
import { collection, getDocs, query, limit } from "firebase/firestore";
import { db } from "../firebase";
import { GameContext } from "../context/GameContext";
import { motion } from "framer-motion";
import TutorialBanner from "../ui/TutorialBanner";

export default function Tavern() {
  const [players, setPlayers] = useState([]);
  const [loading, setLoading] = useState(true);
  const { theme } = useContext(GameContext);

  const isLight = theme === "light";
  const c = {
    card: isLight ? "#ffffff" : "#12151c",
    text: isLight ? "#0f172a" : "#fff",
    muted: isLight ? "#64748b" : "#888",
    border: isLight ? "#e2e8f0" : "#1f232b",
  };

  const fetchPlayers = useCallback(async () => {
    setLoading(true);
    try {
      // Читаем только безопасную публичную коллекцию leaderboard (без чужих дневников и финансов!)
      const leaderboardRef = collection(db, "leaderboard");
      const q = query(leaderboardRef, limit(50));
      const querySnapshot = await getDocs(q);

      let fetchedPlayers = [];
      querySnapshot.forEach((docSnap) => {
        const data = docSnap.data();
        if (data.name) {
          fetchedPlayers.push({
            id: docSnap.id,
            name: data.name,
            level: data.level || 1,
            xp: data.xp || 0,
            gold: data.gold || 0,
          });
        }
      });

      fetchedPlayers.sort((a, b) => {
        if (b.level === a.level) return b.xp - a.xp;
        return b.level - a.level;
      });

      setPlayers(fetchedPlayers);
    } catch (error) {
      console.error("Ошибка загрузки рейтинга:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPlayers();
  }, [fetchPlayers]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      style={{
        padding: "10px",
        maxWidth: "600px",
        margin: "0 auto",
        fontFamily: "sans-serif",
      }}
    >
      <TutorialBanner
        pageId="tavern"
        icon="🍻"
        title="Городская Таверна"
        text="Здесь собираются лучшие герои. Смотри рейтинг, соревнуйся с друзьями и докажи, что у тебя самая сильная дисциплина!"
      />

      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: "20px",
          padding: "0 5px",
        }}
      >
        <h2 style={{ margin: 0, color: c.text, fontSize: "20px" }}>
          🏆 Рейтинг Героев
        </h2>
        <button
          onClick={fetchPlayers}
          title="Обновить рейтинг"
          style={{
            background: "none",
            border: "none",
            fontSize: "20px",
            cursor: "pointer",
          }}
        >
          🔄
        </button>
      </div>

      {loading ? (
        <div style={{ textAlign: "center", color: c.muted, padding: "40px" }}>
          Загрузка героев... ⏳
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          {players.map((player, index) => {
            let medal = "";
            if (index === 0) medal = "🥇";
            else if (index === 1) medal = "🥈";
            else if (index === 2) medal = "🥉";
            else
              medal = (
                <span
                  style={{
                    color: c.muted,
                    fontSize: "14px",
                    width: "20px",
                    display: "inline-block",
                    textAlign: "center",
                  }}
                >
                  {index + 1}
                </span>
              );

            return (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
                key={player.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  background: c.card,
                  padding: "15px",
                  borderRadius: "16px",
                  border: `1px solid ${c.border}`,
                  boxShadow:
                    index === 0 ? "0 4px 15px rgba(230,168,34,0.1)" : "none",
                }}
              >
                <div
                  style={{
                    fontSize: "24px",
                    marginRight: "15px",
                    minWidth: "30px",
                  }}
                >
                  {medal}
                </div>

                <div style={{ flex: 1 }}>
                  <div
                    style={{
                      color: c.text,
                      fontWeight: "bold",
                      fontSize: "16px",
                      marginBottom: "4px",
                    }}
                  >
                    {player.name}
                  </div>
                  <div style={{ fontSize: "12px", color: c.muted }}>
                    Золото: {player.gold} 🪙
                  </div>
                </div>

                <div style={{ textAlign: "right" }}>
                  <div
                    style={{
                      color: "#4c8bf5",
                      fontWeight: "900",
                      fontSize: "18px",
                    }}
                  >
                    Lvl {player.level}
                  </div>
                  <div
                    style={{
                      fontSize: "11px",
                      color: c.muted,
                      marginTop: "2px",
                    }}
                  >
                    {player.xp} XP
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </motion.div>
  );
}
