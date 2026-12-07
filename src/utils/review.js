// Итог недели: последние 7 завершённых дней (сегодняшний ещё не оценён).
import { dayKey, shiftDays } from "./dates";

const WEEKDAY_SHORT = ["Вс", "Пн", "Вт", "Ср", "Чт", "Пт", "Сб"];
const toCents = (v) => Math.round((Number(v) || 0) * 100);

export function weekReview({
  history = {},
  transactions = [],
  journal = [],
  now = new Date(),
} = {}) {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const from = shiftDays(start, -7); // включительно
  const days = [];
  for (let i = 7; i >= 1; i -= 1) {
    const date = shiftDays(start, -i);
    const key = dayKey(date);
    const rec = history[key];
    days.push({
      key,
      label: WEEKDAY_SHORT[date.getDay()],
      rating: rec?.rating || null,
      completed: rec?.completed || 0,
      total: rec?.total || 0,
    });
  }

  const inWeek = (iso) => {
    const d = new Date(iso);
    return d >= from && d < start;
  };

  let spent = 0;
  let income = 0;
  const byCategory = {};
  for (const t of transactions || []) {
    if (!t?.date || !inWeek(t.date)) continue;
    if (t.type === "expense") {
      spent += toCents(t.amount);
      const cat = t.category || "Другое";
      byCategory[cat] = (byCategory[cat] || 0) + toCents(t.amount);
    } else if (t.type === "income") {
      income += toCents(t.amount);
    }
  }
  const topEntry = Object.entries(byCategory).sort((a, b) => b[1] - a[1])[0];

  const weekNotes = (journal || []).filter((e) => e?.date && inWeek(e.date));
  const moodCount = {};
  for (const e of weekNotes) {
    const label = e.mood?.label;
    if (label) moodCount[label] = (moodCount[label] || 0) + 1;
  }
  const topMood = Object.entries(moodCount).sort((a, b) => b[1] - a[1])[0];

  const completed = days.reduce((sum, d) => sum + d.completed, 0);
  const total = days.reduce((sum, d) => sum + d.total, 0);
  const best = days
    .filter((d) => d.total > 0)
    .sort(
      (a, b) =>
        b.completed / b.total - a.completed / a.total ||
        b.completed - a.completed,
    )[0];

  return {
    days,
    activeDays: days.filter((d) => d.completed > 0).length,
    completed,
    total,
    percent: total ? Math.round((completed / total) * 100) : 0,
    bestDay: best && best.completed > 0 ? best : null,
    spent: spent / 100,
    income: income / 100,
    topCategory: topEntry
      ? { name: topEntry[0], value: topEntry[1] / 100 }
      : null,
    journalCount: weekNotes.length,
    topMood: topMood ? topMood[0] : null,
  };
}
