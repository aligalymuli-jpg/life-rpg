// Личные настройки интерфейса, которые синхронизируются между устройствами.
//   simpleMode — спокойный режим: без «Рубежа» и блока «Что забрало силы?»
//   friends    — коды друзей (uid) для вкладки «Друзья» в рейтинге
export const MAX_FRIENDS = 50;
const UID_RE = /^[A-Za-z0-9]{10,64}$/;

export function isFriendCode(code) {
  return UID_RE.test(String(code ?? "").trim());
}

export function normalizePrefs(value) {
  const friends = [];
  for (const raw of Array.isArray(value?.friends) ? value.friends : []) {
    const code = String(raw ?? "").trim();
    if (isFriendCode(code) && !friends.includes(code)) friends.push(code);
    if (friends.length >= MAX_FRIENDS) break;
  }
  return { simpleMode: value?.simpleMode === true, friends };
}
