// Напоминание через календарь телефона: файл .ics с ежедневным событием.
// Работает без сервера и без платного тарифа Firebase.
const pad = (n) => String(n).padStart(2, "0");

export function isValidTime(value) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(value || ""));
}

export function buildReminderIcs(time, { now = new Date(), url = "" } = {}) {
  if (!isValidTime(time)) throw new Error("bad time");
  const [hh, mm] = time.split(":");
  const start = new Date(now);
  start.setHours(Number(hh), Number(mm), 0, 0);
  if (start <= now) start.setDate(start.getDate() + 1);
  const local = `${start.getFullYear()}${pad(start.getMonth() + 1)}${pad(start.getDate())}T${hh}${mm}00`;
  const stamp = now
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//LifeRPG//Reminder//RU",
    "BEGIN:VEVENT",
    `UID:liferpg-daily-${hh}${mm}@liferpg`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${local}`,
    "DURATION:PT10M",
    "RRULE:FREQ=DAILY",
    "SUMMARY:LifeRPG: отметь задачи дня",
    url ? `URL:${url}` : null,
    url ? `DESCRIPTION:Открыть: ${url}` : null,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    "DESCRIPTION:LifeRPG: отметь задачи дня",
    "TRIGGER:PT0M",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ]
    .filter((line) => line !== null)
    .join("\r\n");
}

// Скачивание файла, созданного в браузере.
export function downloadFile(name, content, type) {
  const blob = new Blob([content], { type });
  const href = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = href;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}
