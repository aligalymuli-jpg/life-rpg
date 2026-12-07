// Математика «Казны»: балансы счетов, фильтр периода, итоги по типам.
// Все суммы считаются в тиынах (×100), чтобы не копить ошибки 0.1 + 0.2.

export const ACCOUNTS = ["Каспи", "Фридом", "Халык", "Наличными", "Другое"];
export const FALLBACK_ACCOUNT = "Другое";

// Типы операций:
//   income  — доход (+ к счёту)
//   expense — расход (− со счёта)
//   reserve — перевод со счёта в копилку (− со счёта, + в копилку)
//   release — возврат из копилки на счёт (+ к счёту, − из копилки)
const SIGN = { income: 1, release: 1, expense: -1, reserve: -1 };

const toCents = (val) => Math.round((Number(val) || 0) * 100);
const fromCents = (cents) => cents / 100;

// Счёт операции; неизвестные и пустые попадают в «Другое», а не теряются.
export function accountOf(t) {
  return ACCOUNTS.includes(t?.account) ? t.account : FALLBACK_ACCOUNT;
}

export function signOf(t) {
  return SIGN[t?.type] ?? -1;
}

export function computeBalances(transactions, accounts = ACCOUNTS) {
  const sums = Object.fromEntries(accounts.map((a) => [a, 0]));
  for (const t of transactions || []) {
    const acc = accountOf(t);
    if (!(acc in sums)) continue;
    sums[acc] += signOf(t) * toCents(t.amount);
  }
  return accounts.map((name) => ({ name, sum: fromCents(sums[name]) }));
}

export function sumByType(transactions, type) {
  let cents = 0;
  for (const t of transactions || []) {
    if (t?.type === type) cents += toCents(t.amount);
  }
  return fromCents(cents);
}

// Операции текущего месяца (по локальному времени) или все.
export function filterByPeriod(transactions, period, now = new Date()) {
  if (period === "all") return transactions || [];
  const m = now.getMonth();
  const y = now.getFullYear();
  return (transactions || []).filter((t) => {
    const d = new Date(t?.date);
    return d.getMonth() === m && d.getFullYear() === y;
  });
}

// Сколько чистыми ушло в копилки за период (переводы минус возвраты).
export function netReserved(transactions) {
  return fromCents(
    toCents(sumByType(transactions, "reserve")) -
      toCents(sumByType(transactions, "release")),
  );
}

// Расходы по категориям, по убыванию.
export function expenseByCategory(transactions) {
  const map = {};
  for (const t of transactions || []) {
    if (t?.type !== "expense") continue;
    const key = t.category || "Другое";
    map[key] = (map[key] || 0) + toCents(t.amount);
  }
  return Object.keys(map)
    .map((name) => ({ name, value: fromCents(map[name]) }))
    .sort((a, b) => b.value - a.value);
}
