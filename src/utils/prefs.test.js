import { describe, expect, it } from "vitest";
import { isFriendCode, normalizePrefs } from "./prefs";

describe("prefs", () => {
  it("по умолчанию игровой режим и без друзей", () => {
    expect(normalizePrefs(undefined)).toEqual({
      simpleMode: false,
      friends: [],
    });
  });

  it("коды друзей проверяются и не повторяются", () => {
    const code = "AbCdEf1234567890xyz";
    expect(isFriendCode(code)).toBe(true);
    expect(isFriendCode("../users")).toBe(false);
    expect(
      normalizePrefs({
        simpleMode: true,
        friends: [code, code, "bad code", 5],
      }),
    ).toEqual({ simpleMode: true, friends: [code] });
  });
});
