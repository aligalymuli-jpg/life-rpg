import { describe, it, expect } from "vitest";
import {
  monthKey,
  groupByMonth,
  flattenMonthDocs,
  mergeEntries,
} from "./entries";

describe("Хранение записей по месяцам", () => {
  it("определяет месяц по дате", () => {
    expect(monthKey({ date: "2026-12-07T10:00:00.000Z" })).toBe("2026-12");
    expect(monthKey({})).toBe("no-date");
  });

  it("раскладывает старые записи по месяцам без потерь", () => {
    const groups = groupByMonth([
      { id: 1, date: "2026-11-30T10:00:00.000Z", text: "a" },
      { id: 2, date: "2026-12-01T10:00:00.000Z", text: "b" },
      { id: 2, date: "2026-12-02T10:00:00.000Z", text: "дубль id" },
      { date: "2026-12-03T10:00:00.000Z", text: "без id" },
      { id: 5, text: "без даты", extra: undefined },
    ]);
    expect(Object.keys(groups).sort()).toEqual([
      "2026-11",
      "2026-12",
      "no-date",
    ]);
    const all = Object.values(groups).flatMap((g) => Object.values(g));
    expect(all).toHaveLength(5);
    expect(new Set(all.map((e) => String(e.id))).size).toBe(5);
    expect("extra" in groups["no-date"]["5"]).toBe(false);
  });

  it("собирает записи из месяцев, новые сверху", () => {
    const list = flattenMonthDocs([
      { entries: { 1: { id: 1, date: "2026-11-01" } } },
      {
        entries: {
          3: { id: 3, date: "2026-12-05" },
          2: { id: 2, date: "2026-12-01" },
        },
      },
    ]);
    expect(list.map((e) => e.id)).toEqual([3, 2, 1]);
  });

  it("показывает ещё не перенесённые записи и не дублирует перенесённые", () => {
    const current = [{ id: 2, date: "2026-12-01" }];
    const legacy = [
      { id: 2, date: "2026-12-01" },
      { id: 1, date: "2026-11-01" },
      { id: 9, date: "2026-10-01" },
    ];
    const merged = mergeEntries(current, legacy, new Set(["9"]));
    expect(merged.map((e) => e.id)).toEqual([2, 1]);
  });
});
