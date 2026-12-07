import { useState, useContext } from "react";
import { GameContext } from "../context/GameContext";
import Calendar from "react-calendar";
import "react-calendar/dist/Calendar.css";
import { ACHIEVEMENTS, PILLARS } from "../data/constants";
import Avatar from "../components/Avatar";
import TutorialBanner from "../ui/TutorialBanner";
import { Icon } from "../ui/Icons";
import { motion, AnimatePresence } from "framer-motion";

import Shop from "./Shop";
import Tavern from "./Tavern";
import Arena from "./Arena";

export default function Dashboard() {
  const { user, history, claimDailyRecovery, theme } = useContext(GameContext);
  const [activeTab, setActiveTab] = useState("achievements");

  const isLight = theme === "light";
  const c = {
    card: isLight ? "#FFFFFF" : "#151921",
    softBg: isLight ? "#F1F5F9" : "#1E2430",
    border: isLight ? "rgba(15, 23, 42, 0.07)" : "rgba(255, 255, 255, 0.07)",
    text: isLight ? "#0F172A" : "#F1F5F9",
    muted: isLight ? "#64748B" : "#8B95A5",
  };

  const pillars = user.pillars || {
    physical: 60,
    mental: 60,
    energy: user.hp || 80,
  };
  const readinessScore = Math.round(
    pillars.physical * 0.35 + pillars.mental * 0.35 + pillars.energy * 0.3,
  );

  const getReadinessStatus = (score, nrg) => {
    if (nrg < 25) return { label: "Нужен бережный отдых", color: "#FB7185" };
    if (score >= 80)
      return { label: "Высокий ресурс и тонус", color: "#10B981" };
    if (score >= 60)
      return { label: "Спокойный рабочий ритм", color: "#3B82F6" };
    return { label: "Время восстановить силы", color: "#F59E0B" };
  };

  const statusInfo = getReadinessStatus(readinessScore, pillars.energy);
  const totalActiveDays = Object.keys(history).length;
  const xpMultiplier =
    pillars.energy < 25
      ? "1.0"
      : Math.min(1 + (user.streak || 0) * 0.1, 2).toFixed(1);
  const todayStr = new Date().toLocaleDateString("ru-RU");
  const isRecoveryClaimed = user.lastRecoveryDate === todayStr;

  const getTileClassName = ({ date, view }) => {
    if (view === "month") {
      const dateString = date.toLocaleDateString("ru-RU");
      const dayData = history[dateString] || history[date.toLocaleDateString()];
      const today = new Date(new Date().setHours(0, 0, 0, 0));

      if (dayData) {
        if (dayData.rating === "S" || dayData.rating === "A")
          return "react-calendar__tile--gold";
        if (dayData.rating === "B" || dayData.rating === "C")
          return "react-calendar__tile--blue";
        return "react-calendar__tile--gray";
      } else if (date < today) {
        return "react-calendar__tile--gray";
      }
    }
    return null;
  };

  const TABS = [
    { id: "achievements", label: "Медали", icon: "tavern" },
    { id: "calendar", label: "Календарь", icon: "calendar" },
    { id: "shop", label: "Магазин", icon: "shop" },
    { id: "tavern", label: "Рейтинг", icon: "hero" },
    {
      id: "arena",
      label: "Таймер фокуса (Pomodoro)",
      icon: "arena",
      full: true,
    },
  ];

  return (
    <div
      style={{
        padding: "4px 16px 100px 16px",
        maxWidth: "580px",
        margin: "0 auto",
      }}
    >
      <TutorialBanner
        pageId="dashboard"
        title="Твой баланс и состояние"
        text="Следи за тремя главными сферами: Физика, Менталка и Энергия. Один день отдыха не сбрасывает твою серию."
      />

      {/* 1. ШАПКА ПРОФИЛЯ С ИНДЕКСОМ ГОТОВНОСТИ */}
      <Avatar
        user={user}
        readinessScore={readinessScore}
        statusInfo={statusInfo}
        xpMultiplier={xpMultiplier}
        theme={theme}
      />

      {/* 2. ТРИ СТОЛПА СОСТОЯНИЯ + ЧЕКИН СНА */}
      <div
        style={{
          background: c.card,
          padding: "22px 20px",
          borderRadius: "22px",
          border: `1px solid ${c.border}`,
          boxShadow: isLight ? "0 10px 30px rgba(15, 23, 42, 0.03)" : "none",
          marginBottom: "18px",
        }}
      >
        <div
          style={{
            fontSize: "15px",
            fontWeight: "700",
            color: c.text,
            marginBottom: "16px",
          }}
        >
          Три опоры состояния
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "16px",
            marginBottom: "20px",
          }}
        >
          {PILLARS.map((p) => {
            const val = pillars[p.id] ?? 60;
            return (
              <div
                key={p.id}
                style={{
                  background: c.softBg,
                  padding: "14px 16px",
                  borderRadius: "16px",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: "8px",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                    }}
                  >
                    <span
                      style={{
                        fontSize: "10px",
                        fontWeight: "800",
                        color: p.color,
                        background: p.bg,
                        padding: "3px 8px",
                        borderRadius: "999px",
                      }}
                    >
                      {p.code}
                    </span>
                    <span
                      style={{
                        fontSize: "14px",
                        fontWeight: "700",
                        color: c.text,
                      }}
                    >
                      {p.label}
                    </span>
                  </div>
                  <span
                    style={{
                      fontSize: "14px",
                      fontWeight: "800",
                      color: p.color,
                    }}
                  >
                    {val}%
                  </span>
                </div>
                <div
                  style={{
                    background: c.card,
                    height: "7px",
                    borderRadius: "999px",
                    overflow: "hidden",
                  }}
                >
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${val}%` }}
                    transition={{ duration: 0.4, ease: "easeOut" }}
                    style={{
                      height: "100%",
                      background: p.color,
                      borderRadius: "999px",
                    }}
                  />
                </div>
                <div
                  style={{ fontSize: "12px", color: c.muted, marginTop: "6px" }}
                >
                  {p.desc}
                </div>
              </div>
            );
          })}
        </div>

        <button
          onClick={claimDailyRecovery}
          disabled={isRecoveryClaimed}
          style={{
            width: "100%",
            padding: "13px 16px",
            borderRadius: "14px",
            border: "none",
            background: isRecoveryClaimed
              ? c.softBg
              : "rgba(16, 185, 129, 0.14)",
            color: isRecoveryClaimed ? c.muted : "#10B981",
            fontSize: "13px",
            fontWeight: "700",
            cursor: isRecoveryClaimed ? "default" : "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "8px",
            transition: "all 0.2s ease",
          }}
        >
          {isRecoveryClaimed ? (
            <>
              <Icon name="check" size={15} color={c.muted} /> Здоровый сон и
              отдых сегодня отмечены
            </>
          ) : (
            <>Я хорошо выспался ≥ 7ч (+12% Энергии и +4% Физики)</>
          )}
        </button>
      </div>

      {/* 3. ПЕРЕКЛЮЧАТЕЛЬ ВНУТРЕННИХ РАЗДЕЛОВ */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: "8px",
          background: c.card,
          padding: "8px",
          borderRadius: "20px",
          marginBottom: "18px",
          border: `1px solid ${c.border}`,
        }}
      >
        {TABS.map((t) => {
          const isActive = activeTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              style={{
                gridColumn: t.full ? "1 / -1" : "auto",
                padding: "12px",
                borderRadius: "14px",
                border: "none",
                fontWeight: "700",
                fontSize: "13px",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "8px",
                background: isActive ? c.softBg : "transparent",
                color: isActive ? c.text : c.muted,
                transition: "all 0.2s ease",
              }}
            >
              <Icon
                name={t.icon}
                size={16}
                color={isActive ? "#10B981" : c.muted}
              />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* 4. КОНТЕНТ ВЫБРАННОГО РАЗДЕЛА */}
      <AnimatePresence mode="wait">
        {activeTab === "achievements" && (
          <motion.div
            key="ach"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            <div
              style={{
                background: c.card,
                padding: "20px",
                borderRadius: "22px",
                border: `1px solid ${c.border}`,
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: "16px",
                }}
              >
                <span
                  style={{ fontSize: "14px", fontWeight: "700", color: c.text }}
                >
                  Достижения
                </span>
                <span
                  style={{
                    fontSize: "12px",
                    color: c.muted,
                    fontWeight: "600",
                  }}
                >
                  Открыто:{" "}
                  {ACHIEVEMENTS.filter((a) => a.condition(user)).length} из{" "}
                  {ACHIEVEMENTS.length}
                </span>
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))",
                  gap: "10px",
                }}
              >
                {ACHIEVEMENTS.map((ach) => {
                  const isUnlocked = ach.condition(user);
                  return (
                    <div
                      key={ach.id}
                      style={{
                        background: c.softBg,
                        border: isUnlocked
                          ? "1px solid rgba(16, 185, 129, 0.4)"
                          : "1px solid transparent",
                        borderRadius: "16px",
                        padding: "14px",
                        opacity: isUnlocked ? 1 : 0.45,
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          marginBottom: "8px",
                        }}
                      >
                        <span
                          style={{
                            fontSize: "20px",
                            filter: isUnlocked ? "none" : "grayscale(100%)",
                          }}
                        >
                          {ach.icon}
                        </span>
                        {isUnlocked && (
                          <span
                            style={{
                              fontSize: "10px",
                              color: "#10B981",
                              fontWeight: "700",
                            }}
                          >
                            Открыто
                          </span>
                        )}
                      </div>
                      <div
                        style={{
                          color: c.text,
                          fontSize: "13px",
                          fontWeight: "700",
                          marginBottom: "4px",
                        }}
                      >
                        {ach.title}
                      </div>
                      <div
                        style={{
                          color: c.muted,
                          fontSize: "11px",
                          lineHeight: "1.4",
                        }}
                      >
                        {ach.desc}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </motion.div>
        )}

        {activeTab === "calendar" && (
          <motion.div
            key="cal"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            <div
              style={{
                background: c.card,
                padding: "20px",
                borderRadius: "22px",
                border: `1px solid ${c.border}`,
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: "16px",
                  borderBottom: `1px solid ${c.border}`,
                  paddingBottom: "12px",
                }}
              >
                <div>
                  <h3
                    style={{
                      margin: 0,
                      color: c.text,
                      fontSize: "15px",
                      fontWeight: "800",
                    }}
                  >
                    Календарь стабильности
                  </h3>
                  <p
                    style={{
                      margin: "3px 0 0 0",
                      color: c.muted,
                      fontSize: "12px",
                    }}
                  >
                    Твои активные дни за месяц
                  </p>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div
                    style={{
                      fontSize: "18px",
                      fontWeight: "800",
                      color: "#10B981",
                    }}
                  >
                    {totalActiveDays} дн.
                  </div>
                  <div
                    style={{
                      color: c.muted,
                      fontSize: "10px",
                      fontWeight: "600",
                    }}
                  >
                    Всего в истории
                  </div>
                </div>
              </div>
              <Calendar tileClassName={getTileClassName} />
            </div>
          </motion.div>
        )}

        {activeTab === "shop" && (
          <motion.div
            key="shop"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            <div style={{ margin: "-16px" }}>
              <Shop />
            </div>
          </motion.div>
        )}

        {activeTab === "tavern" && (
          <motion.div
            key="tavern"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            <div style={{ margin: "-10px" }}>
              <Tavern />
            </div>
          </motion.div>
        )}

        {activeTab === "arena" && (
          <motion.div
            key="arena"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            <div style={{ margin: "-16px" }}>
              <Arena />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
