// Ограничения пользовательского ввода. Защищают от случайной вставки
// мегабайтов текста (лимит документа Firestore — 1 МБ) и от сумм вида 1e300.
export const LIMITS = {
  title: 80,
  desc: 300,
  note: 200,
  journal: 5000,
  name: 40,
  icon: 4,
  days: 365,
  money: 1_000_000_000, // 1 млрд ₸ на одну операцию / цель
  price: 1_000_000,
};

// Обрезает строку, убирает управляющие символы и лишние пробелы по краям.
export function cleanText(value, max = LIMITS.title) {
  if (value == null) return "";
  return (
    String(value)
      // eslint-disable-next-line no-control-regex
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
      .trim()
      .slice(0, max)
      .trim()
  );
}

// Деньги: число с 2 знаками, не меньше 0 и не больше max. Мусор → 0.
export function cleanMoney(value, max = LIMITS.money) {
  const n =
    typeof value === "string" ? Number(value.replace(",", ".")) : Number(value);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.round(Math.min(n, max) * 100) / 100;
}

// Целое в диапазоне [min, max]; если не число — fallback.
export function cleanInt(value, min, max, fallback = min) {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

// Одна иконка-эмодзи: первые символы (с учётом суррогатных пар).
export function cleanIcon(value, fallback) {
  const chars = Array.from(String(value || "").trim())
    .slice(0, 2)
    .join("");
  return chars || fallback;
}
