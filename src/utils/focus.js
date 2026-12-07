// Запуск фокус-таймера из задачи: состояние таймера пишется туда же,
// откуда его читает Арена, и приложение переходит в Профиль → Фокус.
export const FOCUS_STORAGE_KEY = "rpg_arena_timer";
export const FOCUS_WORK_SECONDS = 25 * 60;
export const PROFILE_TAB_KEY = "rpg_profile_tab";
export const NAVIGATE_EVENT = "liferpg:navigate";

export function startFocusOnTask(taskId, now = Date.now()) {
  localStorage.setItem(
    FOCUS_STORAGE_KEY,
    JSON.stringify({
      mode: "work",
      endAt: now + FOCUS_WORK_SECONDS * 1000,
      pausedLeft: FOCUS_WORK_SECONDS,
      taskId: String(taskId),
    }),
  );
  sessionStorage.setItem(PROFILE_TAB_KEY, "arena");
  window.dispatchEvent(
    new CustomEvent(NAVIGATE_EVENT, { detail: "dashboard" }),
  );
}
