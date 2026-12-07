import { describe, it, expect } from "vitest";
import { stableStringify, diffForSave, diffIncoming } from "./sync";

describe("Синхронизация по полям", () => {
  it("одинаковые объекты с разным порядком ключей считаются равными", () => {
    expect(stableStringify({ a: 1, b: { c: 2, d: 3 } })).toBe(
      stableStringify({ b: { d: 3, c: 2 }, a: 1 }),
    );
  });

  it("при сохранении отправляются только изменённые поля", () => {
    const lastSynced = {
      habits: stableStringify([{ id: 1, isCompleted: false }]),
      journal: stableStringify([{ id: 7, text: "старое" }]),
    };
    const { changes, snapshot } = diffForSave(
      {
        habits: [{ id: 1, isCompleted: true }],
        journal: [{ id: 7, text: "старое" }],
      },
      lastSynced,
    );
    expect(Object.keys(changes)).toEqual(["habits"]);
    expect(snapshot.habits).toBe(
      stableStringify([{ id: 1, isCompleted: true }]),
    );
  });

  it("эхо собственного сохранения с сервера не применяется повторно", () => {
    const lastSynced = { habits: stableStringify([{ id: 1 }]) };
    expect(
      diffIncoming({ habits: [{ id: 1 }] }, lastSynced, ["habits"]),
    ).toEqual({});
  });

  it("изменение с другого устройства применяется только в своём поле", () => {
    const lastSynced = {
      habits: stableStringify([{ id: 1 }]),
      journal: stableStringify([]),
    };
    const incoming = diffIncoming(
      { habits: [{ id: 1 }], journal: [{ id: 2, text: "с телефона" }] },
      lastSynced,
      ["habits", "journal"],
    );
    expect(Object.keys(incoming)).toEqual(["journal"]);
  });

  it("поля, которых нет в документе, не трогаются", () => {
    expect(diffIncoming({}, {}, ["journal"])).toEqual({});
  });
});
