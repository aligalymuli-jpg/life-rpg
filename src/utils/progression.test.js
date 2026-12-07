import { describe, expect, it } from "vitest";
import {
  applyReward,
  applyXp,
  nextMaxXp,
  nextStreak,
  prevMaxXp,
  previewXp,
  rateDay,
  revertReward,
  revertXp,
} from "./progression";
import { dayKey, shiftDays } from "./dates";

const NOW = new Date(2026, 11, 7, 12, 0, 0);
const key = (n) => dayKey(shiftDays(NOW, n));

describe("nextStreak", () => {
  it("тот же день — серия не меняется", () => {
    expect(nextStreak({ streak: 4, lastActiveDate: key(0) }, NOW).streak).toBe(
      4,
    );
  });
  it("вчера — серия +1", () => {
    expect(nextStreak({ streak: 4, lastActiveDate: key(-1) }, NOW).streak).toBe(
      5,
    );
  });
  it("один пропуск прощается один раз", () => {
    const r = nextStreak({ streak: 4, lastActiveDate: key(-2) }, NOW);
    expect(r.streak).toBe(5);
    expect(r.graceUsedDate).toBe(key(-1));
  });
  it("два пропуска — серия с нуля", () => {
    expect(nextStreak({ streak: 9, lastActiveDate: key(-3) }, NOW).streak).toBe(
      1,
    );
  });
  it("новый игрок начинает с 1", () => {
    expect(nextStreak({}, NOW).streak).toBe(1);
  });
});

describe("пороги опыта", () => {
  it("prevMaxXp обращает nextMaxXp на длинной цепочке", () => {
    let m = 100;
    for (let i = 0; i < 40; i += 1) {
      const n = nextMaxXp(m);
      expect(prevMaxXp(n)).toBe(m);
      m = n;
    }
  });
  it("у первого уровня нет предыдущего порога", () => {
    expect(prevMaxXp(100)).toBeNull();
  });
});

describe("applyXp / revertXp", () => {
  it("повышает несколько уровней за раз", () => {
    expect(applyXp({ xp: 90, level: 1, maxXp: 100 }, 200)).toEqual({
      xp: 40,
      level: 3,
      maxXp: 225,
      levelsGained: 2,
    });
  });
  it("revertXp точно откатывает applyXp, включая уровень", () => {
    const start = { xp: 90, level: 1, maxXp: 100 };
    const up = applyXp(start, 200);
    const back = revertXp(up, 200);
    expect(back).toEqual({ xp: 90, level: 1, maxXp: 100 });
  });
  it("не уходит ниже 1-го уровня и 0 опыта", () => {
    expect(revertXp({ xp: 10, level: 1, maxXp: 100 }, 500)).toEqual({
      xp: 0,
      level: 1,
      maxXp: 100,
    });
  });
});

describe("applyReward / revertReward", () => {
  const hero = {
    level: 1,
    xp: 95,
    maxXp: 100,
    gold: 10.1,
    streak: 2,
    lastActiveDate: key(-1),
    totalTasks: 3,
    dailyRewardedCount: 1,
    stats: { str: 2 },
    pillars: { physical: 60, mental: 60, energy: 80 },
  };

  it("снимок Undo равен реально начисленному опыту (серия растёт)", () => {
    const preview = previewXp(hero, 25, NOW);
    const { earnedXp } = applyReward(hero, { baseXp: 25 }, NOW);
    // Серия 2 → 3, множитель 1.3: floor(25 * 1.3) = 32
    expect(preview).toBe(32);
    expect(earnedXp).toBe(preview);
  });

  it("при низкой энергии множитель серии не действует", () => {
    const tired = { ...hero, pillars: { ...hero.pillars, energy: 20 } };
    expect(applyReward(tired, { baseXp: 25 }, NOW).earnedXp).toBe(25);
  });

  it("деньги округляются до копеек", () => {
    const r = applyReward({ ...hero, gold: 0.1 }, { gold: 0.2 }, NOW);
    expect(r.user.gold).toBe(0.3);
  });

  it("Undo возвращает героя к исходному уровню, опыту и золоту", () => {
    const {
      user: after,
      earnedXp,
      levelsGained,
    } = applyReward(
      hero,
      {
        baseXp: 25,
        gold: 15,
        pillarDeltas: { physical: 4 },
        extra: {
          legacyStatKey: "str",
          totalTasksDelta: 1,
          dailyRewardedDelta: 1,
        },
      },
      NOW,
    );
    expect(levelsGained).toBe(1);
    const undone = revertReward(
      after,
      {
        xp: earnedXp,
        gold: 15,
        pillar: "physical",
        pillarDelta: 4,
        countedInCap: true,
      },
      "str",
    );
    expect(undone.level).toBe(1);
    expect(undone.xp).toBe(95);
    expect(undone.maxXp).toBe(100);
    expect(undone.gold).toBe(10.1);
    expect(undone.totalTasks).toBe(3);
    expect(undone.dailyRewardedCount).toBe(1);
    expect(undone.pillars.physical).toBe(60);
    expect(undone.stats.str).toBe(2);
  });

  it("столпы не выходят за 0…100", () => {
    const r = applyReward(
      hero,
      { pillarDeltas: { energy: 500, mental: -500 } },
      NOW,
    );
    expect(r.user.pillars.energy).toBe(100);
    expect(r.user.pillars.mental).toBe(0);
  });
});

describe("rateDay", () => {
  const h = (done) => ({ isCompleted: done });
  it("оценки по доле выполненного", () => {
    expect(rateDay([])).toBeNull();
    expect(rateDay([h(true), h(true)]).rating).toBe("S");
    expect(rateDay([h(true), h(true), h(true), h(false)]).rating).toBe("A");
    expect(rateDay([h(true), h(false)]).rating).toBe("B");
    expect(rateDay([h(true), h(false), h(false), h(false)]).rating).toBe("C");
    expect(rateDay([h(false)]).rating).toBe("D");
  });
});
