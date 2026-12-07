import { describe, expect, it } from "vitest";
import {
  cleanDays,
  isScheduledOn,
  parseDayKey,
  repeatOf,
  resetForNewDay,
  scheduleLabel,
} from "./schedule";

// 07.12.2026 — понедельник, 12.12.2026 — суббота.
const MONDAY = new Date(2026, 11, 7);
const SATURDAY = new Date(2026, 11, 12);

describe("schedule", () => {
  it("старые задачи без repeat считаются ежедневными", () => {
    expect(repeatOf({})).toBe("daily");
    expect(repeatOf({ repeat: "мусор" })).toBe("daily");
    expect(isScheduledOn({}, SATURDAY)).toBe(true);
  });

  it("задачи по дням видны только в свои дни", () => {
    const weekdays = { repeat: "weekdays", days: [1, 2, 3, 4, 5] };
    expect(isScheduledOn(weekdays, MONDAY)).toBe(true);
    expect(isScheduledOn(weekdays, SATURDAY)).toBe(false);
    expect(isScheduledOn({ repeat: "weekdays", days: [] }, SATURDAY)).toBe(
      true,
    );
  });

  it("cleanDays убирает мусор и повторы", () => {
    expect(cleanDays([5, "1", 1, 9, -1, "x", 0])).toEqual([0, 1, 5]);
    expect(cleanDays(null)).toEqual([]);
  });

  it("parseDayKey разбирает DD.MM.YYYY", () => {
    expect(parseDayKey("07.12.2026")?.getDay()).toBe(1);
    expect(parseDayKey("2026-12-07")).toBeNull();
    expect(parseDayKey(undefined)).toBeNull();
  });

  it("новый день убирает выполненные разовые и сбрасывает остальные", () => {
    const next = resetForNewDay([
      { id: 1, repeat: "once", isCompleted: true },
      { id: 2, repeat: "once", isCompleted: false },
      { id: 3, isCompleted: true, lastReward: { xp: 10 } },
    ]);
    expect(next.map((h) => h.id)).toEqual([2, 3]);
    expect(next.every((h) => !h.isCompleted && h.lastReward === null)).toBe(
      true,
    );
  });

  it("подписи расписания", () => {
    expect(scheduleLabel({})).toBe("");
    expect(scheduleLabel({ repeat: "once" })).toBe("Разово");
    expect(scheduleLabel({ repeat: "weekdays", days: [1, 2, 3, 4, 5] })).toBe(
      "Будни",
    );
    expect(scheduleLabel({ repeat: "weekdays", days: [0, 6] })).toBe(
      "Выходные",
    );
    expect(scheduleLabel({ repeat: "weekdays", days: [3, 1] })).toBe("Пн Ср");
  });
});
