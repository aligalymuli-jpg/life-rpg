// Хранение дневника и транзакций по месяцам:
//   users/{uid}/journal/{YYYY-MM}       → { entries: { [id]: запись } }
//   users/{uid}/transactions/{YYYY-MM}  → { entries: { [id]: транзакция } }
// Один документ на месяц: профиль больше не упирается в лимит Firestore 1 МБ,
// а чтений при запуске — десятки в год, а не по одному на каждую запись.

export const ENTRY_COLLECTIONS = ["journal", "transactions"];

// Месяц записи по её дате (ISO-строка). Без даты — отдельная корзина.
export function monthKey(entry) {
  const date = typeof entry?.date === "string" ? entry.date : "";
  return /^\d{4}-\d{2}/.test(date) ? date.slice(0, 7) : "no-date";
}

// Убирает undefined (Firestore их не принимает) и прочий мусор.
export function sanitizeEntry(entry) {
  return JSON.parse(JSON.stringify(entry));
}

// Раскладывает старый массив записей по месяцам для миграции.
// Записи без id или с повторяющимся id получают уникальный id, чтобы ничего не потерялось.
export function groupByMonth(entries) {
  const groups = {};
  const seen = new Set();
  (entries || []).forEach((raw, index) => {
    if (!raw || typeof raw !== "object") return;
    const entry = sanitizeEntry(raw);
    let key = entry.id != null ? String(entry.id) : `legacy-${index}`;
    if (seen.has(key)) key = `${key}-${index}`;
    seen.add(key);
    if (String(entry.id) !== key) entry.id = key;
    const month = monthKey(entry);
    if (!groups[month]) groups[month] = {};
    groups[month][key] = entry;
  });
  return groups;
}

const byDateDesc = (a, b) => {
  const da = String(a.date || "");
  const dbb = String(b.date || "");
  if (da !== dbb) return da < dbb ? 1 : -1;
  return String(b.id) < String(a.id) ? -1 : 1;
};

// Собирает записи из месячных документов в один список (новые сверху).
export function flattenMonthDocs(monthDocs) {
  const all = [];
  for (const data of monthDocs) {
    const entries = data?.entries || {};
    for (const key of Object.keys(entries)) {
      if (entries[key]) all.push(entries[key]);
    }
  }
  return all.sort(byDateDesc);
}

// Объединяет новые (из месячных документов) и ещё не перенесённые старые записи.
export function mergeEntries(current, legacy, hiddenIds = new Set()) {
  const ids = new Set(current.map((e) => String(e.id)));
  const extra = (legacy || []).filter(
    (e) => e && !ids.has(String(e.id)) && !hiddenIds.has(String(e.id)),
  );
  if (extra.length === 0) return current;
  return [...current, ...extra].sort(byDateDesc);
}
