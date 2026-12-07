/**
 * Рассчитывает итоговый опыт с учетом множителя за стрик дней.
 * Максимальный множитель - x2.
 */
export function calculateXpWithStreak(baseXp, streak) {
  const currentStreak = streak || 0;
  const multiplier = Math.min(1 + (currentStreak * 0.1), 2);
  return Math.floor(baseXp * multiplier);
}