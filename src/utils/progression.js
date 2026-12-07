// Чистая логика прогресса героя: серия дней, опыт и уровни, награды и их отмена.
// Без React и Firebase — поэтому покрыта тестами (progression.test.js).
import { calculateXpWithStreak } from "./gameHelpers";
import { dayKey, shiftDays } from "./dates";

export const BASE_MAX_XP = 100;
export const LOW_ENERGY = 25; // ниже — множитель серии не действует
const DEFAULT_PILLARS = { physical: 60, mental: 60, energy: 80 };

export const clampPillar = (val, min = 0, max = 100) =>
  Math.min(max, Math.max(min, Math.round(Number(val) || 0)));

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

// Серия дней с «днём милости»: один пропуск подряд не обнуляет серию.
export function nextStreak(user, now = new Date()) {
  const today = dayKey(now);
  const yesterday = dayKey(shiftDays(now, -1));
  const twoDaysAgo = dayKey(shiftDays(now, -2));
  let streak = user?.streak || 0;
  let graceUsedDate = user?.graceUsedDate || null;
  const last = user?.lastActiveDate || null;

  if (last !== today) {
    if (last === yesterday) {
      streak += 1;
    } else if (last === twoDaysAgo && graceUsedDate !== yesterday) {
      streak += 1;
      graceUsedDate = yesterday;
    } else {
      streak = 1;
    }
  }
  return { streak, graceUsedDate, today };
}

// Следующий порог опыта: ×1.5 с округлением вниз (100 → 150 → 225 → 337 …).
export const nextMaxXp = (maxXp) => Math.floor(maxXp * 1.5);

// Обратная операция: порог предыдущего уровня. null, если такого нет.
export function prevMaxXp(maxXp) {
  if (maxXp <= BASE_MAX_XP) return null;
  const guess = Math.ceil(maxXp / 1.5);
  for (const candidate of [guess, guess - 1, guess + 1]) {
    if (candidate >= BASE_MAX_XP && nextMaxXp(candidate) === maxXp) {
      return candidate;
    }
  }
  return null;
}

// Добавляет опыт с повышением уровней.
export function applyXp({ xp = 0, level = 1, maxXp = BASE_MAX_XP }, gained) {
  let newXp = (Number(xp) || 0) + Math.max(0, Number(gained) || 0);
  let newLevel = Number(level) || 1;
  let newMaxXp = Number(maxXp) || BASE_MAX_XP;
  let levelsGained = 0;
  while (newXp >= newMaxXp) {
    newXp -= newMaxXp;
    newLevel += 1;
    newMaxXp = nextMaxXp(newMaxXp);
    levelsGained += 1;
  }
  return { xp: newXp, level: newLevel, maxXp: newMaxXp, levelsGained };
}

// Снимает опыт, при необходимости понижая уровень (честный Undo).
// Ниже 1-го уровня и 0 опыта не опускается.
export function revertXp({ xp = 0, level = 1, maxXp = BASE_MAX_XP }, amount) {
  let newXp = (Number(xp) || 0) - Math.max(0, Number(amount) || 0);
  let newLevel = Number(level) || 1;
  let newMaxXp = Number(maxXp) || BASE_MAX_XP;
  while (newXp < 0 && newLevel > 1) {
    const prev = prevMaxXp(newMaxXp);
    if (prev == null) break;
    newLevel -= 1;
    newMaxXp = prev;
    newXp += newMaxXp;
  }
  return { xp: Math.max(0, newXp), level: newLevel, maxXp: newMaxXp };
}

// Сколько опыта реально даст награда сейчас (с учётом серии и энергии).
export function previewXp(user, baseXp, now = new Date()) {
  const { streak } = nextStreak(user, now);
  const energy = user?.pillars?.energy ?? user?.hp ?? 80;
  return calculateXpWithStreak(baseXp, energy < LOW_ENERGY ? 0 : streak);
}

// Начисляет награду. Возвращает нового героя и сколько опыта начислено.
export function applyReward(
  user,
  { baseXp = 0, gold = 0, pillarDeltas = {}, extra = {} } = {},
  now = new Date(),
) {
  const prev = user || {};
  const { streak, graceUsedDate, today } = nextStreak(prev, now);
  const energy = prev.pillars?.energy ?? prev.hp ?? 80;
  const earnedXp = calculateXpWithStreak(
    Math.max(0, Number(baseXp) || 0),
    energy < LOW_ENERGY ? 0 : streak,
  );
  const levels = applyXp(prev, earnedXp);

  const p = prev.pillars || DEFAULT_PILLARS;
  const pillars = {
    physical: clampPillar(p.physical + (pillarDeltas.physical || 0)),
    mental: clampPillar(p.mental + (pillarDeltas.mental || 0)),
    energy: clampPillar(p.energy + (pillarDeltas.energy || 0)),
  };

  const stats = extra.legacyStatKey
    ? {
        ...prev.stats,
        [extra.legacyStatKey]: (prev.stats?.[extra.legacyStatKey] || 1) + 1,
      }
    : prev.stats;

  return {
    earnedXp,
    levelsGained: levels.levelsGained,
    user: {
      ...prev,
      stats,
      totalTasks: (prev.totalTasks || 0) + (extra.totalTasksDelta || 0),
      dailyRewardedCount:
        (prev.dailyRewardedCount || 0) + (extra.dailyRewardedDelta || 0),
      xp: levels.xp,
      level: levels.level,
      maxXp: levels.maxXp,
      gold: round2((prev.gold || 0) + (Number(gold) || 0)),
      streak,
      graceUsedDate,
      lastActiveDate: today,
      hp: pillars.energy,
      pillars,
    },
  };
}

// Отменяет награду за задачу по сохранённому снимку (habit.lastReward).
export function revertReward(user, snap, legacyStatKey = "str") {
  const prev = user || {};
  const s = snap || {};
  const levels = revertXp(prev, s.xp);
  const p = prev.pillars || DEFAULT_PILLARS;
  const pillar = s.pillar || "physical";
  const pillars = {
    ...p,
    [pillar]: clampPillar((p[pillar] ?? 60) - (s.pillarDelta || 0)),
  };
  return {
    ...prev,
    xp: levels.xp,
    level: levels.level,
    maxXp: levels.maxXp,
    gold: Math.max(0, round2((prev.gold || 0) - (s.gold || 0))),
    totalTasks: Math.max(0, (prev.totalTasks || 0) - 1),
    dailyRewardedCount: s.countedInCap
      ? Math.max(0, (prev.dailyRewardedCount || 0) - 1)
      : prev.dailyRewardedCount || 0,
    hp: pillars.energy,
    pillars,
    stats: {
      ...prev.stats,
      [legacyStatKey]: Math.max(1, (prev.stats?.[legacyStatKey] || 2) - 1),
    },
  };
}

// Оценка дня по выполненным задачам. null — задач не было.
export function rateDay(habits) {
  const total = (habits || []).length;
  if (total === 0) return null;
  const completed = habits.filter((h) => h.isCompleted).length;
  const percent = completed / total;
  let rating = "D";
  if (percent === 1) rating = "S";
  else if (percent >= 0.7) rating = "A";
  else if (percent >= 0.4) rating = "B";
  else if (percent > 0) rating = "C";
  return { completed, total, rating };
}
