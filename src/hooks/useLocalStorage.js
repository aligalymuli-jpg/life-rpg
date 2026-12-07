import { useState, useEffect } from 'react';

export function useLocalStorage(key, initialValue) {
  // Инициализируем состояние один раз при загрузке
  const [value, setValue] = useState(() => {
    try {
      const item = window.localStorage.getItem(key);
      if (item) {
        const parsed = JSON.parse(item);
        // Умное слияние для юзера (чтобы при обновах не слетали новые статы, вроде Харизмы)
        if (key === 'rpg_user') {
          return { ...initialValue, ...parsed, stats: { ...initialValue.stats, ...(parsed.stats || {}) } };
        }
        return parsed;
      }
      return initialValue;
    } catch (error) {
      console.error('Ошибка чтения из localStorage:', error);
      return initialValue;
    }
  });

  // Автоматически сохраняем в память при любом изменении value
  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      console.error('Ошибка записи в localStorage:', error);
    }
  }, [key, value]);

  return [value, setValue];
}