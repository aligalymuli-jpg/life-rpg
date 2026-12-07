import { describe, expect, it } from "vitest";
import {
  LIMITS,
  cleanIcon,
  cleanInt,
  cleanMoney,
  cleanText,
} from "./validation";
import { dayKey, dayKeyOfIso, shiftDays } from "./dates";

describe("cleanText", () => {
  it("обрезает длину и пробелы, убирает управляющие символы", () => {
    expect(cleanText("  привет\u0000 мир  ")).toBe("привет мир");
    expect(cleanText("x".repeat(500), LIMITS.title)).toHaveLength(LIMITS.title);
    expect(cleanText(null)).toBe("");
    expect(cleanText(42)).toBe("42");
  });
  it("HTML остаётся обычным текстом (React его экранирует)", () => {
    expect(cleanText("<img src=x onerror=alert(1)>")).toBe(
      "<img src=x onerror=alert(1)>",
    );
  });
});

describe("cleanMoney", () => {
  it("принимает запятую, режет до копеек и максимума", () => {
    expect(cleanMoney("12,345")).toBe(12.35);
    expect(cleanMoney("1e300")).toBe(LIMITS.money);
    expect(cleanMoney(-5)).toBe(0);
    expect(cleanMoney("abc")).toBe(0);
    expect(cleanMoney(Infinity)).toBe(0);
    expect(cleanMoney(NaN)).toBe(0);
  });
});

describe("cleanInt / cleanIcon", () => {
  it("целое в диапазоне", () => {
    expect(cleanInt("30", 1, 365)).toBe(30);
    expect(cleanInt("9999", 1, 365)).toBe(365);
    expect(cleanInt("abc", 1, 365, 30)).toBe(30);
    expect(cleanInt(0, 1, 365)).toBe(1);
  });
  it("иконка: не больше двух символов, эмодзи не рвётся", () => {
    expect(cleanIcon("🎯🎁🔥", "x")).toBe("🎯🎁");
    expect(cleanIcon("", "🎁")).toBe("🎁");
  });
});

describe("dates", () => {
  it("dayKey совпадает с форматом ru-RU", () => {
    expect(dayKey(new Date(2026, 0, 5))).toBe("05.01.2026");
    expect(dayKey("nope")).toBe("");
  });
  it("shiftDays переходит через месяц и год", () => {
    expect(dayKey(shiftDays(new Date(2026, 0, 1), -1))).toBe("31.12.2025");
  });
  it("dayKeyOfIso по местному времени", () => {
    const d = new Date(2026, 11, 7, 23, 59);
    expect(dayKeyOfIso(d.toISOString())).toBe("07.12.2026");
    expect(dayKeyOfIso("")).toBe("");
  });
});
