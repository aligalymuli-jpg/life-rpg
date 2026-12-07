// Расписание задач:
//   daily    — каждый день (так работают все старые задачи без поля repeat)
//   weekdays — только в выбранные дни недели (days: 0 = вс … 6 = сб)
//   once     — разовая: висит, пока не выполнена; после полуночи выполненная исчезает
export const REPEAT_MODES = ["daily", "weekdays", "once"];

// Порядок для интерфейса: с понедельника.
export const WEEKDAYS = [
  { id: 1, short: "Пн" },
  { id: 2, short: "Вт" },
  { id: 3, short: "Ср" },
  { id: 4, short: "Чт" },
  { id: 5, short: "Пт" },
  { id: 6, short: "Сб" },
  { id: 0, short: "Вс" },
];

export function repeatOf(habit) {
  return REPEAT_MODES.includes(habit?.repeat) ? habit.repeat : "daily";
}

// Приводит дни недели к отсортированному списку уникальных чисел 0…6.
export function cleanDays(days) {
  const list = Array.isArray(days) ? days : [];
  return [
    ...new Set(
      list.map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6),
    ),
  ].sort();
}

export function isScheduledOn(habit, date = new Date()) {
  const mode = repeatOf(habit);
  if (mode === "weekdays") {
    const days = cleanDays(habit.days);
    // Пустой список дней считаем «каждый день», чтобы задача не пропала.
    return days.length === 0 || days.includes(date.getDay());
  }
  return true;
}

// «07.12.2026» → Date (полночь по местному времени). Мусор → null.
export function parseDayKey(key) {
  const m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(String(key || ""));
  if (!m) return null;
  const d = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  return Number.isNaN(d.getTime()) ? null : d;
}

// Новый день: выполненные разовые задачи убираются, остальные снова не отмечены.
export function resetForNewDay(habits) {
  return (habits || [])
    .filter((h) => !(repeatOf(h) === "once" && h.isCompleted))
    .map((h) => ({ ...h, isCompleted: false, lastReward: null }));
}

// Короткая подпись расписания для карточки задачи.
export function scheduleLabel(habit) {
  const mode = repeatOf(habit);
  if (mode === "once") return "Разово";
  if (mode === "weekdays") {
    const days = cleanDays(habit.days);
    if (days.length === 0 || days.length === 7) return "";
    if (days.join() === "1,2,3,4,5") return "Будни";
    if (days.join() === "0,6") return "Выходные";
    return WEEKDAYS.filter((w) => days.includes(w.id))
      .map((w) => w.short)
      .join(" ");
  }
  return "";
}
