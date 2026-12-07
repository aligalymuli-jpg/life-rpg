import { describe, expect, it } from "vitest";
import { buildReminderIcs, isValidTime } from "./reminder";

describe("reminder", () => {
  it("проверяет время", () => {
    expect(isValidTime("21:30")).toBe(true);
    expect(isValidTime("24:00")).toBe(false);
    expect(isValidTime("9:00")).toBe(false);
  });

  it("строит ежедневное событие со следующего подходящего времени", () => {
    const now = new Date(2026, 11, 7, 22, 0);
    const ics = buildReminderIcs("21:30", { now, url: "https://example.test" });
    expect(ics).toContain("RRULE:FREQ=DAILY");
    expect(ics).toContain("DTSTART:20261208T213000");
    expect(ics).toContain("BEGIN:VALARM");
    expect(ics.split("\r\n")[0]).toBe("BEGIN:VCALENDAR");
    const later = buildReminderIcs("23:15", { now });
    expect(later).toContain("DTSTART:20261207T231500");
    expect(later).not.toContain("URL:");
  });
});
