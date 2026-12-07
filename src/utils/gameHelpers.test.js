import { describe, it, expect } from 'vitest';
import { calculateXpWithStreak } from './gameHelpers';

describe('Тестирование игровой математики RPG', () => {
  
  it('Правильно считает опыт без стрика (стрик = 0)', () => {
    const finalXp = calculateXpWithStreak(100, 0);
    // Мы ожидаем (expect), что 100 опыта со стриком 0 должно быть равно (toBe) 100
    expect(finalXp).toBe(100);
  });

  it('Применяет множитель х1.2, если стрик равен 2 дням', () => {
    const finalXp = calculateXpWithStreak(100, 2);
    // 100 * 1.2 = 120
    expect(finalXp).toBe(120);
  });

  it('Множитель опыта не должен превышать х2 при огромном стрике', () => {
    const finalXp = calculateXpWithStreak(100, 50); // стрик 50 дней
    // Множитель должен остановиться на х2, то есть 100 * 2 = 200
    expect(finalXp).toBe(200);
  });

});