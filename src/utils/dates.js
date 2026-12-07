// Ключ дня в формате ДД.ММ.ГГГГ по локальному времени устройства.
// Совпадает с toLocaleDateString("ru-RU"), которым записаны старые данные,
// но не зависит от локалей браузера (на некоторых Android ICU урезан).
export function dayKey(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return "";
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  return `${dd}.${mm}.${d.getFullYear()}`;
}

// Тот же день со сдвигом на n суток (переход на летнее время не ломает счёт:
// setDate работает в календарных днях, а не в 24-часовых интервалах).
export function shiftDays(date, n) {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
}

// Ключ дня записи с ISO-датой (дневник, транзакции).
export function dayKeyOfIso(iso) {
  return iso ? dayKey(new Date(iso)) : "";
}
