// Логика синхронизации данных игрока с Firestore.
// Главная идея: сохраняем и принимаем данные ПО ПОЛЯМ, а не всем документом.
// Тогда устройство, где изменили только задачи, не затрёт дневник или финансы,
// которые в это время поменяли на другом устройстве.

export const SYNC_FIELDS = [
  "user",
  "habits",
  "inventory",
  "skills",
  "shopItems",
  "history",
  "boss",
  "tutorials",
  "financialGoals",
  "financeSettings",
  "prefs",
  "fcmToken",
  "playerName",
  "playerEmail",
];

const sortKeys = (value) => {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value && typeof value === "object") {
    return Object.keys(value)
      .sort()
      .reduce((acc, key) => {
        acc[key] = sortKeys(value[key]);
        return acc;
      }, {});
  }
  return value;
};

// JSON с отсортированными ключами: Firestore может вернуть поля объекта
// в другом порядке, и без сортировки одинаковые данные казались бы разными.
export const stableStringify = (value) =>
  value === undefined ? undefined : JSON.stringify(sortKeys(value));

// Какие поля локального состояния отличаются от последней синхронизированной версии.
// Возвращает { changes, snapshot }: changes — что отправить, snapshot — их отпечатки.
export function diffForSave(current, lastSynced) {
  const changes = {};
  const snapshot = {};
  for (const field of Object.keys(current)) {
    const value = current[field];
    if (value === undefined) continue;
    const fingerprint = stableStringify(value);
    if (fingerprint !== lastSynced[field]) {
      changes[field] = value;
      snapshot[field] = fingerprint;
    }
  }
  return { changes, snapshot };
}

// Какие поля пришедшего с сервера документа действительно изменились
// (а не являются эхом наших собственных сохранений).
export function diffIncoming(remote, lastSynced, fields = SYNC_FIELDS) {
  const changed = {};
  for (const field of fields) {
    if (remote[field] === undefined) continue;
    const fingerprint = stableStringify(remote[field]);
    if (fingerprint !== lastSynced[field]) changed[field] = fingerprint;
  }
  return changed;
}
