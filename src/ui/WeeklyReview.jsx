import { useContext, useMemo } from "react";
import { GameContext } from "../context/GameContext";
import { weekReview } from "../utils/review";

const RATING_COLOR = {
  S: "#10B981",
  A: "#10B981",
  B: "#3B82F6",
  C: "#F59E0B",
  D: "#FB7185",
};

// Карточка «Неделя»: 7 прошедших дней одним взглядом.
export default function WeeklyReview() {
  const { history, transactions, journal, theme, financeSettings } =
    useContext(GameContext);
  const isLight = theme === "light";
  const c = {
    card: isLight ? "#FFFFFF" : "#151921",
    softBg: isLight ? "#F1F5F9" : "#1E2430",
    border: isLight ? "rgba(15, 23, 42, 0.07)" : "rgba(255, 255, 255, 0.07)",
    text: isLight ? "#0F172A" : "#F1F5F9",
    muted: isLight ? "#64748B" : "#8B95A5",
  };
  const cur = financeSettings?.currency || "₸";
  const r = useMemo(
    () => weekReview({ history, transactions, journal }),
    [history, transactions, journal],
  );

  const facts = [];
  if (r.total > 0) {
    facts.push(`Задачи: ${r.completed} из ${r.total} (${r.percent}%)`);
  }
  if (r.bestDay) {
    facts.push(
      `Лучший день: ${r.bestDay.label}, ${r.bestDay.completed} из ${r.bestDay.total}`,
    );
  }
  if (r.spent > 0 || r.income > 0) {
    facts.push(
      `Деньги: −${r.spent.toLocaleString("ru-RU")} ${cur}` +
        (r.income > 0 ? ` / +${r.income.toLocaleString("ru-RU")} ${cur}` : ""),
    );
  }
  if (r.topCategory) {
    facts.push(`Больше всего на «${r.topCategory.name}»`);
  }
  if (r.journalCount > 0) {
    facts.push(
      `Записей: ${r.journalCount}` +
        (r.topMood ? ` · чаще «${r.topMood}»` : ""),
    );
  }

  return (
    <section
      aria-label="Итог недели"
      style={{
        background: c.card,
        padding: "18px 18px 16px",
        borderRadius: "22px",
        border: `1px solid ${c.border}`,
        marginBottom: "18px",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "baseline",
          marginBottom: "12px",
        }}
      >
        <span style={{ fontSize: "15px", fontWeight: 700, color: c.text }}>
          Неделя
        </span>
        <span style={{ fontSize: "12px", color: c.muted }}>
          активных дней: {r.activeDays}/7
        </span>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(7, 1fr)",
          gap: "6px",
          marginBottom: facts.length ? "14px" : 0,
        }}
      >
        {r.days.map((d) => (
          <div key={d.key} title={d.key} style={{ textAlign: "center" }}>
            <div
              style={{
                height: "28px",
                borderRadius: "9px",
                background: d.rating ? RATING_COLOR[d.rating] : c.softBg,
                opacity: d.rating ? 0.9 : 1,
                color: "#0E1116",
                fontSize: "11px",
                fontWeight: 800,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {d.total > 0 ? `${d.completed}/${d.total}` : ""}
            </div>
            <div style={{ fontSize: "10px", color: c.muted, marginTop: "4px" }}>
              {d.label}
            </div>
          </div>
        ))}
      </div>

      {facts.length > 0 ? (
        <ul
          style={{
            margin: 0,
            padding: 0,
            listStyle: "none",
            display: "flex",
            flexDirection: "column",
            gap: "6px",
            fontSize: "13px",
            color: c.text,
          }}
        >
          {facts.map((f) => (
            <li key={f}>· {f}</li>
          ))}
        </ul>
      ) : (
        <div style={{ fontSize: "12px", color: c.muted }}>
          Итог появится, когда пройдёт хотя бы один день с задачами.
        </div>
      )}
    </section>
  );
}
