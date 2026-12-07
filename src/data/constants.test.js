import { describe, expect, it } from "vitest";
import { BAD_HABITS, PILLARS, TASK_DIFFICULTIES } from "./constants";

// Упрощение текстов не должно ломать сохранённые данные: в Firestore
// лежат id, а не подписи, поэтому id и награды обязаны остаться прежними.
describe("справочники после упрощения текстов", () => {
  it("id сложностей и награды не изменились", () => {
    expect(TASK_DIFFICULTIES.map((d) => [d.id, d.xp, d.gold])).toEqual([
      ["routine", 15, 5],
      ["focus", 30, 12],
      ["sprint", 50, 25],
    ]);
  });

  it("у каждой сферы есть короткая подпись до 10 символов", () => {
    expect(PILLARS.map((p) => p.id)).toEqual(["physical", "mental", "energy"]);
    for (const p of PILLARS) {
      expect(p.short.length).toBeGreaterThan(0);
      expect(p.short.length).toBeLessThanOrEqual(10);
    }
  });

  it("подписи кнопок короткие (до 20 символов)", () => {
    for (const d of TASK_DIFFICULTIES) expect(d.label.length).toBeLessThanOrEqual(20);
    for (const b of BAD_HABITS) expect(b.title.length).toBeLessThanOrEqual(20);
  });
});
