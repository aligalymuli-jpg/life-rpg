import { useState, useEffect, useContext, useCallback } from "react";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
} from "firebase/firestore";
import { db } from "../firebase";
import { GameContext } from "../context/GameContext";
import { motion } from "framer-motion";
import TutorialBanner from "../ui/TutorialBanner";
import { Icon } from "../ui/Icons";

export default function Tavern() {
  const [players, setPlayers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const { theme, prefs, addFriend, removeFriend, myFriendCode, notify } =
    useContext(GameContext);
  // «Друзья» — по умолчанию: соревноваться интереснее со знакомыми.
  const [scope, setScope] = useState("friends");
  const [friendCode, setFriendCode] = useState("");
  const friendsKey = (prefs?.friends || []).join(",");

  const isLight = theme === "light";
  const c = {
    card: isLight ? "#FFFFFF" : "#14171D",
    elevated: isLight ? "#F8FAFC" : "#1A1E26",
    text: isLight ? "#0F172A" : "#F1F5F9",
    muted: isLight ? "#64748B" : "#8B95A5",
    border: isLight ? "#E2E8F0" : "#222631",
  };

  const fetchPlayers = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      let docs;
      if (scope === "friends") {
        // Свои и друзей карточки по коду (id документа рейтинга).
        const ids = [
          myFriendCode,
          ...(friendsKey ? friendsKey.split(",") : []),
        ];
        const snaps = await Promise.all(
          ids.filter(Boolean).map((id) => getDoc(doc(db, "leaderboard", id))),
        );
        docs = snaps.filter((s) => s.exists());
      } else {
        const leaderboardRef = collection(db, "leaderboard");
        // Топ-50 по уровню выбирает сервер: раньше приходили случайные 50 карточек,
        // и при большом числе игроков лидеры могли не попасть в список.
        const q = query(leaderboardRef, orderBy("level", "desc"), limit(50));
        docs = (await getDocs(q)).docs;
      }

      let fetchedPlayers = [];
      docs.forEach((docSnap) => {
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
      console.error("Ошибка загрузки рейтинга:", error?.code || error);
      setLoadError(
        "Не получилось загрузить рейтинг. Проверь интернет и нажми «Обновить».",
      );
    } finally {
      setLoading(false);
    }
  }, [scope, friendsKey, myFriendCode]);

  const handleAddFriend = (e) => {
    e.preventDefault();
    if (addFriend(friendCode)) {
      setFriendCode("");
      setScope("friends");
    }
  };

  const copyMyCode = async () => {
    try {
      await navigator.clipboard.writeText(myFriendCode);
      notify("Код скопирован — отправьте его другу", "info");
    } catch {
      window.prompt("Скопируйте свой код:", myFriendCode);
    }
  };

  useEffect(() => {
    fetchPlayers();
  }, [fetchPlayers]);

  const getRankBadgeStyle = (index) => {
    if (index === 0)
      return {
        bg: "rgba(245, 158, 11, 0.15)",
        border: "rgba(245, 158, 11, 0.45)",
        color: "#F59E0B",
      };
    if (index === 1)
      return {
        bg: "rgba(148, 163, 184, 0.15)",
        border: "rgba(148, 163, 184, 0.4)",
        color: "#94A3B8",
      };
    if (index === 2)
      return {
        bg: "rgba(217, 119, 6, 0.12)",
        border: "rgba(217, 119, 6, 0.35)",
        color: "#D97706",
      };
    return { bg: c.elevated, border: c.border, color: c.muted };
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      style={{ padding: "10px", maxWidth: "640px", margin: "0 auto" }}
    >
      <TutorialBanner
        pageId="tavern"
        text="Видны только имя, уровень, XP и золото. Записи и деньги — приватны."
      />

      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          background: c.card,
          padding: "14px 16px",
          borderRadius: "10px",
          border: `1px solid ${c.border}`,
          marginBottom: "12px",
        }}
      >
        <div>
          <div
            style={{
              fontSize: "10px",
              color: c.muted,
              fontWeight: "700",
              textTransform: "uppercase",
              letterSpacing: "0.08em",
            }}
          >
            {scope === "friends" ? "Вы и друзья" : "Топ-50"}
          </div>
          <h3
            style={{
              margin: "2px 0 0 0",
              color: c.text,
              fontSize: "16px",
              fontWeight: "800",
            }}
          >
            Рейтинг
          </h3>
        </div>

        <button
          onClick={fetchPlayers}
          title="Обновить список"
          style={{
            background: c.elevated,
            border: `1px solid ${c.border}`,
            color: c.text,
            padding: "8px 12px",
            borderRadius: "8px",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            gap: "6px",
            fontSize: "12px",
            fontWeight: "700",
          }}
        >
          <Icon name="refresh" size={14} color={c.text} /> Обновить
        </button>
      </div>

      <div
        style={{
          display: "flex",
          gap: "6px",
          background: c.card,
          padding: "5px",
          borderRadius: "12px",
          border: `1px solid ${c.border}`,
          marginBottom: "10px",
        }}
      >
        {[
          { id: "friends", label: `Друзья (${prefs?.friends?.length || 0})` },
          { id: "all", label: "Все" },
        ].map((s) => (
          <button
            key={s.id}
            type="button"
            aria-pressed={scope === s.id}
            onClick={() => setScope(s.id)}
            style={{
              flex: 1,
              padding: "9px",
              borderRadius: "9px",
              border: "none",
              cursor: "pointer",
              fontSize: "13px",
              fontWeight: 700,
              background: scope === s.id ? c.elevated : "transparent",
              color: scope === s.id ? c.text : c.muted,
            }}
          >
            {s.label}
          </button>
        ))}
      </div>

      {scope === "friends" && (
        <div
          style={{
            background: c.card,
            border: `1px solid ${c.border}`,
            borderRadius: "10px",
            padding: "12px 14px",
            marginBottom: "10px",
            display: "flex",
            flexDirection: "column",
            gap: "10px",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "8px",
              fontSize: "12px",
              color: c.muted,
            }}
          >
            <span>Дайте другу свой код, а его код добавьте сюда.</span>
            <button
              type="button"
              onClick={copyMyCode}
              style={{
                background: c.elevated,
                border: `1px solid ${c.border}`,
                color: c.text,
                padding: "7px 10px",
                borderRadius: "8px",
                cursor: "pointer",
                fontSize: "12px",
                fontWeight: 700,
                flexShrink: 0,
              }}
            >
              Мой код
            </button>
          </div>
          <form
            onSubmit={handleAddFriend}
            style={{ display: "flex", gap: "8px" }}
          >
            <input
              type="text"
              aria-label="Код друга"
              placeholder="Код друга"
              value={friendCode}
              onChange={(e) => setFriendCode(e.target.value)}
              autoComplete="off"
              spellCheck={false}
              style={{
                flex: 1,
                minWidth: 0,
                background: c.elevated,
                border: `1px solid ${c.border}`,
                color: c.text,
                borderRadius: "8px",
                padding: "9px 12px",
                fontSize: "13px",
                outline: "none",
              }}
            />
            <button
              type="submit"
              style={{
                background: "#10B981",
                color: "#0E1116",
                border: "none",
                borderRadius: "8px",
                padding: "0 14px",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Добавить
            </button>
          </form>
        </div>
      )}

      {loading ? (
        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          <div
            className="skeleton-box"
            style={{ height: "58px", width: "100%" }}
          />
          <div
            className="skeleton-box"
            style={{ height: "58px", width: "100%" }}
          />
          <div
            className="skeleton-box"
            style={{ height: "58px", width: "100%" }}
          />
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
          {players.map((player, index) => {
            const badge = getRankBadgeStyle(index);
            return (
              <div
                key={player.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  background: c.card,
                  padding: "12px 14px",
                  borderRadius: "10px",
                  border:
                    index === 0
                      ? "1px solid rgba(245, 158, 11, 0.4)"
                      : `1px solid ${c.border}`,
                  gap: "12px",
                }}
              >
                <div
                  style={{
                    width: "32px",
                    height: "32px",
                    borderRadius: "7px",
                    background: badge.bg,
                    border: `1px solid ${badge.border}`,
                    color: badge.color,
                    fontSize: "12px",
                    fontWeight: "800",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontFamily: "var(--font-mono)",
                    flexShrink: 0,
                  }}
                >
                  #{index + 1}
                </div>

                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      color: c.text,
                      fontWeight: "700",
                      fontSize: "14px",
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    }}
                  >
                    {player.name}
                    {player.id === myFriendCode && (
                      <span style={{ color: "#10B981", fontSize: "11px" }}>
                        {" "}
                        · вы
                      </span>
                    )}
                  </div>
                  <div
                    style={{
                      fontSize: "11px",
                      color: c.muted,
                      display: "flex",
                      alignItems: "center",
                      gap: "4px",
                      marginTop: "2px",
                    }}
                  >
                    <Icon name="coin" size={12} color="#F59E0B" /> {player.gold}{" "}
                    золота
                  </div>
                </div>

                <div style={{ textAlign: "right", flexShrink: 0 }}>
                  <div
                    style={{
                      color: "#10B981",
                      fontWeight: "800",
                      fontSize: "14px",
                      fontFamily: "var(--font-mono)",
                      whiteSpace: "nowrap",
                    }}
                  >
                    LVL {player.level}
                  </div>
                  <div
                    style={{
                      fontSize: "11px",
                      color: c.muted,
                      fontFamily: "var(--font-mono)",
                      marginTop: "2px",
                    }}
                  >
                    {player.xp} XP
                  </div>
                </div>
                {scope === "friends" && player.id !== myFriendCode && (
                  <button
                    type="button"
                    aria-label={`Убрать из друзей: ${player.name}`}
                    title="Убрать из друзей"
                    onClick={() => {
                      if (window.confirm(`Убрать ${player.name} из друзей?`)) {
                        removeFriend(player.id);
                      }
                    }}
                    style={{
                      background: "none",
                      border: "none",
                      color: c.muted,
                      cursor: "pointer",
                      fontSize: "13px",
                      opacity: 0.6,
                      padding: "4px",
                    }}
                  >
                    ✕
                  </button>
                )}
              </div>
            );
          })}

          {loadError && (
            <div
              role="alert"
              style={{
                textAlign: "center",
                padding: "20px",
                background: c.card,
                borderRadius: "10px",
                border: "1px solid rgba(251, 113, 133, 0.4)",
                color: "#FB7185",
                fontSize: "13px",
                fontWeight: 600,
              }}
            >
              {loadError}
            </div>
          )}

          {players.length === 0 && !loadError && (
            <div
              style={{
                textAlign: "center",
                padding: "28px",
                background: c.card,
                borderRadius: "10px",
                border: `1px dashed ${c.border}`,
                color: c.muted,
                fontSize: "13px",
              }}
            >
              {scope === "friends"
                ? "Выполни задачу — и появишься здесь. Добавь друзей по коду."
                : "Пока пусто. Выполни задачу — и ты первый!"}
            </div>
          )}
        </div>
      )}
    </motion.div>
  );
}
