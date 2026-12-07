import { describe, expect, it } from "vitest";
import { weekReview } from "./review";

// Сегодня понедельник 14.12.2026: неделя — с 07.12 по 13.12.
const NOW = new Date(2026, 11, 14, 10, 0);

describe("weekReview", () => {
  it("собирает задачи, деньги и записи за 7 прошедших дней", () => {
    const r = weekReview({
      now: NOW,
      history: {
        "07.12.2026": { completed: 3, total: 4, rating: "A" },
        "10.12.2026": { completed: 2, total: 2, rating: "S" },
        "14.12.2026": { completed: 5, total: 5, rating: "S" }, // сегодня — не входит
        "06.12.2026": { completed: 1, total: 1, rating: "S" }, // раньше недели
      },
      transactions: [
        {
          type: "expense",
          amount: 1000,
          category: "Кафе",
          date: new Date(2026, 11, 8, 12).toISOString(),
        },
        {
          type: "expense",
          amount: 500.5,
          category: "Такси",
          date: new Date(2026, 11, 9, 12).toISOString(),
        },
        {
          type: "income",
          amount: 3000,
          date: new Date(2026, 11, 9, 12).toISOString(),
        },
        {
          type: "transfer",
          amount: 999,
          date: new Date(2026, 11, 9, 12).toISOString(),
        },
        {
          type: "expense",
          amount: 7777,
          category: "Кафе",
          date: new Date(2026, 11, 14, 9).toISOString(),
        },
      ],
      journal: [
        {
          mood: { label: "Ровный фон" },
          date: new Date(2026, 11, 8).toISOString(),
        },
        {
          mood: { label: "Ровный фон" },
          date: new Date(2026, 11, 9).toISOString(),
        },
        {
          mood: { label: "Тревога" },
          date: new Date(2026, 11, 10).toISOString(),
        },
      ],
    });
    expect(r.days).toHaveLength(7);
    expect(r.days[0]).toMatchObject({
      key: "07.12.2026",
      label: "Пн",
      rating: "A",
    });
    expect(r.days[6].key).toBe("13.12.2026");
    expect(r.completed).toBe(5);
    expect(r.total).toBe(6);
    expect(r.percent).toBe(83);
    expect(r.activeDays).toBe(2);
    expect(r.bestDay.key).toBe("10.12.2026");
    expect(r.spent).toBe(1500.5);
    expect(r.income).toBe(3000);
    expect(r.topCategory).toEqual({ name: "Кафе", value: 1000 });
    expect(r.journalCount).toBe(3);
    expect(r.topMood).toBe("Ровный фон");
  });

  it("пустая неделя не падает", () => {
    const r = weekReview({ now: NOW });
    expect(r.percent).toBe(0);
    expect(r.bestDay).toBeNull();
    expect(r.topCategory).toBeNull();
  });
});
