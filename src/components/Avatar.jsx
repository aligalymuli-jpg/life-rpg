import heroImg from "../assets/hero.png";
import { DAILY_REWARD_CAP } from "../context/GameContext";
import ProgressBar from "../ui/ProgressBar";
import { Icon } from "../ui/Icons";

export default function Avatar({
  user,
  readinessScore,
  statusInfo,
  xpMultiplier,
  theme,
}) {
  const isLight = theme === "light";
  const c = {
    card: isLight ? "#FFFFFF" : "#151921",
    softBg: isLight ? "#F1F5F9" : "#1E2430",
    border: isLight ? "rgba(15, 23, 42, 0.07)" : "rgba(255, 255, 255, 0.07)",
    text: isLight ? "#0F172A" : "#F1F5F9",
    muted: isLight ? "#64748B" : "#8B95A5",
  };

  return (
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
      {/* Верхняя часть: Аватар, Индекс готовности, Капитал и Стрик */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "14px",
          marginBottom: "20px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
          <div
            style={{
              width: "64px",
              height: "64px",
              borderRadius: "18px",
              background: c.softBg,
              border: `1px solid ${c.border}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              overflow: "hidden",
              flexShrink: 0,
            }}
          >
            <img
              src={heroImg}
              alt="Герой"
              style={{
                width: "54px",
                height: "54px",
                objectFit: "contain",
                imageRendering: "pixelated",
              }}
            />
          </div>

          <div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "6px",
                marginBottom: "4px",
              }}
            >
              <span
                style={{
                  width: "8px",
                  height: "8px",
                  borderRadius: "50%",
                  background: statusInfo.color,
                }}
              />
              <span
                style={{
                  color: statusInfo.color,
                  fontSize: "11px",
                  fontWeight: "700",
                }}
              >
                {statusInfo.label}
              </span>
            </div>
            <div
              style={{ display: "flex", alignItems: "baseline", gap: "8px" }}
            >
              <span
                style={{
                  fontSize: "28px",
                  fontWeight: "800",
                  color: c.text,
                  lineHeight: 1,
                }}
              >
                {readinessScore}%
              </span>
              <span
                style={{ fontSize: "13px", color: c.muted, fontWeight: "600" }}
              >
                Уровень {user.level}
              </span>
            </div>
          </div>
        </div>

        <div style={{ display: "flex", gap: "8px" }}>
          <div
            style={{
              background: c.softBg,
              padding: "10px 14px",
              borderRadius: "14px",
              textAlign: "right",
            }}
          >
            <div
              style={{ fontSize: "10px", color: c.muted, fontWeight: "600" }}
            >
              Капитал
            </div>
            <div
              style={{
                fontSize: "14px",
                fontWeight: "800",
                color: "#F59E0B",
                display: "flex",
                alignItems: "center",
                gap: "4px",
                marginTop: "2px",
              }}
            >
              <Icon name="coin" size={14} color="#F59E0B" /> {user.gold}
            </div>
          </div>
          <div
            style={{
              background: c.softBg,
              padding: "10px 14px",
              borderRadius: "14px",
              textAlign: "right",
            }}
          >
            <div
              style={{ fontSize: "10px", color: c.muted, fontWeight: "600" }}
            >
              Ритм
            </div>
            <div
              style={{
                fontSize: "14px",
                fontWeight: "800",
                color: user.streak > 0 ? "#10B981" : c.muted,
                display: "flex",
                alignItems: "center",
                gap: "4px",
                marginTop: "2px",
              }}
            >
              <Icon
                name="flame"
                size={14}
                color={user.streak > 0 ? "#10B981" : c.muted}
              />{" "}
              {user.streak || 0} дн.
            </div>
          </div>
        </div>
      </div>

      {/* Полоска опыта ранга + Буст серии + Лимит наград дня */}
      <ProgressBar
        label={
          <span
            style={{
              display: "flex",
              justifyContent: "space-between",
              width: "100%",
              fontSize: "12px",
            }}
          >
            <span>Опыт ранга (XP) • Буст x{xpMultiplier}</span>
            <span style={{ color: c.muted }}>
              Награды дня: {user.dailyRewardedCount || 0}/{DAILY_REWARD_CAP}
            </span>
          </span>
        }
        current={user.xp}
        max={user.maxXp}
        colorEnd="#10B981"
      />
    </div>
  );
}
