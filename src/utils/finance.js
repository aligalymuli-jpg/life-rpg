// Математика «Казны»: балансы счетов, фильтр периода, итоги по типам.
// Все суммы считаются в тиынах (×100), чтобы не копить ошибки 0.1 + 0.2.

export const ACCOUNTS = ["Каспи", "Фридом", "Халык", "Наличными", "Другое"];
export const FALLBACK_ACCOUNT = "Другое";
export const CURRENCIES = ["₸", "₽", "$", "€", "сом", "сум"];
export const DEFAULT_CURRENCY = "₸";
export const MAX_ACCOUNTS = 10;
export const ACCOUNT_NAME_MAX = 24;

// Свои счета пользователя: уникальные непустые имена, «Другое» всегда есть и стоит последним.
export function cleanAccounts(list) {
  const seen = new Set();
  const result = [];
  for (const raw of Array.isArray(list) ? list : []) {
    const name = String(raw ?? "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, ACCOUNT_NAME_MAX);
    const key = name.toLowerCase();
    if (!name || name === FALLBACK_ACCOUNT || seen.has(key)) continue;
    seen.add(key);
    result.push(name);
  }
  return [...result.slice(0, MAX_ACCOUNTS - 1), FALLBACK_ACCOUNT];
}

// Настройки Казны из документа пользователя (или значения по умолчанию).
export function normalizeFinanceSettings(value) {
  const accounts =
    Array.isArray(value?.accounts) && value.accounts.length > 0
      ? cleanAccounts(value.accounts)
      : [...ACCOUNTS];
  const currency = CURRENCIES.includes(value?.currency)
    ? value.currency
    : DEFAULT_CURRENCY;
  return { accounts, currency };
}

// 12345.5 → «12 345,5 ₸»
export function formatMoney(value, currency = DEFAULT_CURRENCY) {
  return `${(Number(value) || 0).toLocaleString("ru-RU")} ${currency}`;
}

// Типы операций:
//   income  — доход (+ к счёту)
//   expense — расход (− со счёта)
//   reserve — перевод со счёта в копилку (− со счёта, + в копилку)
//   release — возврат из копилки на счёт (+ к счёту, − из копилки)
const SIGN = { income: 1, release: 1, expense: -1, reserve: -1 };

const toCents = (val) => Math.round((Number(val) || 0) * 100);
const fromCents = (cents) => cents / 100;

// Счёт операции; неизвестные и пустые попадают в «Другое», а не теряются.
export function accountOf(t, accounts = ACCOUNTS) {
  return accounts.includes(t?.account) ? t.account : FALLBACK_ACCOUNT;
}

export function signOf(t) {
  return SIGN[t?.type] ?? -1;
}

export function computeBalances(transactions, accounts = ACCOUNTS) {
  const sums = Object.fromEntries(accounts.map((a) => [a, 0]));
  for (const t of transactions || []) {
    const acc = accountOf(t, accounts);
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
