import { useContext, useState } from "react";
import { signOut } from "firebase/auth";
import { GameContext } from "../context/GameContext";
import { auth } from "../firebase";
import { buildReminderIcs, downloadFile, isValidTime } from "../utils/reminder";

// Настройки и «Мои данные» в профиле.
export default function SettingsPanel() {
  const { prefs, setSimpleMode, exportData, deleteAccount, notify, theme } =
    useContext(GameContext);
  const [time, setTime] = useState("21:00");
  const [deleting, setDeleting] = useState(false);
  const isLight = theme === "light";
  const c = {
    card: isLight ? "#FFFFFF" : "#151921",
    softBg: isLight ? "#F1F5F9" : "#1E2430",
    border: isLight ? "rgba(15, 23, 42, 0.07)" : "rgba(255, 255, 255, 0.07)",
    text: isLight ? "#0F172A" : "#F1F5F9",
    muted: isLight ? "#64748B" : "#8B95A5",
  };

  const row = {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "12px",
    padding: "12px 0",
    borderTop: `1px solid ${c.border}`,
  };
  const btn = {
    background: c.softBg,
    color: c.text,
    border: "none",
    borderRadius: "12px",
    padding: "9px 14px",
    fontSize: "13px",
    fontWeight: 700,
    cursor: "pointer",
    flexShrink: 0,
  };

  const handleReminder = () => {
    if (!isValidTime(time)) return;
    downloadFile(
      "liferpg-reminder.ics",
      buildReminderIcs(time, { url: window.location.origin }),
      "text/calendar;charset=utf-8",
    );
    notify("Откройте файл — событие добавится в календарь", "info");
  };

  const handleExport = () => {
    const stamp = new Date().toISOString().slice(0, 10);
    downloadFile(
      `liferpg-${stamp}.json`,
      JSON.stringify(exportData(), null, 2),
      "application/json",
    );
  };

  const handleDelete = async () => {
    const answer = window.prompt(
      "Удалить аккаунт и ВСЕ данные навсегда? Задачи, цели, Казна и Летопись удалятся без возможности восстановления.\n\nНапишите УДАЛИТЬ, чтобы подтвердить.",
    );
    if (answer?.trim().toUpperCase() !== "УДАЛИТЬ") return;
    setDeleting(true);
    const result = await deleteAccount();
    setDeleting(false);
    if (result.ok) return; // после удаления откроется экран входа
    if (result.reason === "failed") {
      window.alert(
        "Удаление прервалось. Войдите снова и повторите — удалится то, что осталось.",
      );
      return;
    }
    if (result.reason === "requires-recent-login") {
      if (
        window.confirm(
          "Для удаления нужно войти заново (защита аккаунта). Выйти сейчас? После входа повторите удаление.",
        )
      ) {
        signOut(auth);
      }
      return;
    }
    notify("Не получилось удалить аккаунт. Проверьте интернет.", "error");
  };

  return (
    <section
      aria-label="Настройки"
      style={{
        background: c.card,
        padding: "16px 18px 6px",
        borderRadius: "22px",
        border: `1px solid ${c.border}`,
        marginTop: "18px",
      }}
    >
      <div
        style={{
          fontSize: "15px",
          fontWeight: 700,
          color: c.text,
          marginBottom: "4px",
        }}
      >
        Настройки
      </div>

      <label style={{ ...row, cursor: "pointer" }}>
        <span>
          <span style={{ display: "block", fontSize: "14px", color: c.text }}>
            Игровые элементы
          </span>
          <span style={{ fontSize: "12px", color: c.muted }}>
            Рубеж и «Что забрало силы?» на экране «Сегодня»
          </span>
        </span>
        <input
          type="checkbox"
          checked={!prefs.simpleMode}
          onChange={(e) => setSimpleMode(!e.target.checked)}
          style={{
            width: "20px",
            height: "20px",
            accentColor: "#10B981",
            flexShrink: 0,
          }}
        />
      </label>

      <div style={row}>
        <span>
          <span style={{ display: "block", fontSize: "14px", color: c.text }}>
            Напоминание
          </span>
          <span style={{ fontSize: "12px", color: c.muted }}>
            Каждый день через календарь телефона
          </span>
        </span>
        <span style={{ display: "flex", gap: "6px", alignItems: "center" }}>
          <input
            type="time"
            aria-label="Время напоминания"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            style={{
              background: c.softBg,
              color: c.text,
              border: "none",
              borderRadius: "10px",
              padding: "8px",
              fontSize: "13px",
            }}
          />
          <button type="button" onClick={handleReminder} style={btn}>
            В календарь
          </button>
        </span>
      </div>

      <div style={row}>
        <span>
          <span style={{ display: "block", fontSize: "14px", color: c.text }}>
            Мои данные
          </span>
          <span style={{ fontSize: "12px", color: c.muted }}>
            Всё, что есть в аккаунте, одним файлом
          </span>
        </span>
        <button type="button" onClick={handleExport} style={btn}>
          Скачать
        </button>
      </div>

      <div style={row}>
        <span>
          <span
            style={{ display: "block", fontSize: "14px", color: "#FB7185" }}
          >
            Удалить аккаунт
          </span>
          <span style={{ fontSize: "12px", color: c.muted }}>
            Навсегда, вместе со всеми данными
          </span>
        </span>
        <button
          type="button"
          onClick={handleDelete}
          disabled={deleting}
          style={{
            ...btn,
            color: "#FB7185",
            background: "rgba(251, 113, 133, 0.12)",
            opacity: deleting ? 0.6 : 1,
          }}
        >
          {deleting ? "Удаляем…" : "Удалить"}
        </button>
      </div>
    </section>
  );
}
