import { describe, expect, it } from "vitest";
import {
  ACCOUNTS,
  MAX_ACCOUNTS,
  accountOf,
  budgetStatus,
  cleanBudgets,
  cleanAccounts,
  normalizeFinanceSettings,
  computeBalances,
  expenseByCategory,
  filterByPeriod,
  netReserved,
  sumByType,
} from "./finance";

const tx = (
  type,
  amount,
  account = "Каспи",
  date = "2026-12-05T10:00:00.000Z",
  category = "Еда",
) => ({
  type,
  amount,
  account,
  date,
  category,
});

describe("finance", () => {
  it("неизвестный и пустой счёт попадают в «Другое»", () => {
    expect(accountOf({ account: "Kaspi" })).toBe("Другое");
    expect(accountOf({})).toBe("Другое");
    expect(accountOf({ account: "Халык" })).toBe("Халык");
  });

  it("балансы: доход и возврат в плюс, расход и копилка в минус", () => {
    const list = [
      tx("income", 1000),
      tx("expense", 250.5),
      tx("reserve", 300),
      tx("release", 100),
      tx("income", 50, "Kaspi"),
    ];
    const b = Object.fromEntries(
      computeBalances(list).map((a) => [a.name, a.sum]),
    );
    expect(b["Каспи"]).toBe(549.5);
    expect(b["Другое"]).toBe(50);
  });

  it("нет ошибок плавающей точки", () => {
    const list = [tx("income", 0.1), tx("income", 0.2)];
    expect(sumByType(list, "income")).toBe(0.3);
    expect(computeBalances(list)[0].sum).toBe(0.3);
  });

  it("чистый перевод в копилки учитывает возвраты", () => {
    expect(netReserved([tx("reserve", 500), tx("release", 200)])).toBe(300);
  });

  it("фильтр месяца по местному времени", () => {
    const now = new Date(2026, 11, 20);
    const list = [
      tx("income", 1, "Каспи", new Date(2026, 11, 1, 0, 30).toISOString()),
      tx("income", 2, "Каспи", new Date(2026, 10, 30, 23, 30).toISOString()),
      tx("income", 3, "Каспи", new Date(2025, 11, 10).toISOString()),
    ];
    expect(filterByPeriod(list, "month", now).map((t) => t.amount)).toEqual([
      1,
    ]);
    expect(filterByPeriod(list, "all", now)).toHaveLength(3);
  });

  it("расходы по категориям по убыванию", () => {
    const list = [
      tx("expense", 10, "Каспи", undefined, "Кафе"),
      tx("expense", 30, "Каспи", undefined, "Еда"),
      tx("expense", 25, "Каспи", undefined, "Кафе"),
      tx("income", 999),
    ];
    expect(expenseByCategory(list)).toEqual([
      { name: "Кафе", value: 35 },
      { name: "Еда", value: 30 },
    ]);
  });
});

describe("свои счета и валюта", () => {
  it("cleanAccounts: уникальные имена, «Другое» в конце, лимит", () => {
    expect(
      cleanAccounts([" Kaspi ", "kaspi", "", "Другое", "Наличные"]),
    ).toEqual(["Kaspi", "Наличные", "Другое"]);
    const many = Array.from({ length: 20 }, (_, i) => `Счёт ${i}`);
    expect(cleanAccounts(many)).toHaveLength(MAX_ACCOUNTS);
    expect(cleanAccounts(["x".repeat(50)])[0]).toHaveLength(24);
  });

  it("normalizeFinanceSettings: значения по умолчанию и проверка валюты", () => {
    expect(normalizeFinanceSettings(null)).toEqual({
      accounts: ACCOUNTS,
      currency: "₸",
      budgets: {},
    });
    expect(
      normalizeFinanceSettings({ accounts: ["Tinkoff"], currency: "₽" }),
    ).toEqual({
      accounts: ["Tinkoff", "Другое"],
      currency: "₽",
      budgets: {},
    });
    expect(normalizeFinanceSettings({ currency: "BTC" }).currency).toBe("₸");
  });

  it("балансы считаются по своим счетам, неизвестные — в «Другое»", () => {
    const accounts = ["Tinkoff", "Другое"];
    const list = [
      { type: "income", amount: 100, account: "Tinkoff" },
      { type: "expense", amount: 30, account: "Каспи" },
    ];
    expect(accountOf({ account: "Tinkoff" }, accounts)).toBe("Tinkoff");
    expect(computeBalances(list, accounts)).toEqual([
      { name: "Tinkoff", sum: 100 },
      { name: "Другое", sum: -30 },
    ]);
  });
});

describe("переводы и бюджеты", () => {
  it("перевод уменьшает один счёт, увеличивает другой и не считается расходом", () => {
    const list = [
      tx("income", 1000, "Каспи"),
      {
        type: "transfer",
        amount: 300,
        account: "Каспи",
        toAccount: "Наличными",
        date: "2026-12-05T10:00:00.000Z",
      },
    ];
    const b = Object.fromEntries(
      computeBalances(list).map((a) => [a.name, a.sum]),
    );
    expect(b["Каспи"]).toBe(700);
    expect(b["Наличными"]).toBe(300);
    expect(sumByType(list, "expense")).toBe(0);
    expect(expenseByCategory(list)).toEqual([]);
  });

  it("cleanBudgets оставляет только положительные лимиты", () => {
    expect(
      cleanBudgets({
        Продукты: 50000,
        Кафе: 0,
        Такси: -5,
        "": 10,
        Связь: "3000",
      }),
    ).toEqual({
      Продукты: 50000,
      Связь: 3000,
    });
    expect(cleanBudgets(null)).toEqual({});
    expect(cleanBudgets([1, 2])).toEqual({});
  });

  it("budgetStatus считает траты текущего месяца по категориям", () => {
    const now = new Date("2026-12-20T12:00:00.000Z");
    const list = [
      tx("expense", 4000, "Каспи", "2026-12-05T10:00:00.000Z", "Продукты"),
      tx("expense", 2000, "Каспи", "2026-12-06T10:00:00.000Z", "Продукты"),
      tx("expense", 9000, "Каспи", "2026-11-06T10:00:00.000Z", "Продукты"),
      tx("expense", 500, "Каспи", "2026-12-06T10:00:00.000Z", "Кафе"),
    ];
    const status = budgetStatus(list, { Продукты: 5000, Кафе: 1000 }, now);
    expect(status[0]).toEqual({
      category: "Продукты",
      limit: 5000,
      spent: 6000,
      left: -1000,
      percent: 120,
    });
    expect(status[1].percent).toBe(50);
  });
});
