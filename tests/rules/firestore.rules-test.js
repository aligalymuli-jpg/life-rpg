// Проверка firestore.rules на эмуляторе: чужие данные недоступны,
// рейтинг принимает только разрешённые поля и разумные значения.
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from "@firebase/rules-unit-testing";
import { deleteField, doc, getDoc, setDoc, updateDoc } from "firebase/firestore";

let env;

beforeAll(async () => {
  const [host, port] = (
    process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8080"
  ).split(":");
  env = await initializeTestEnvironment({
    projectId: "demo-liferpg-rules",
    firestore: {
      rules: readFileSync("firestore.rules", "utf8"),
      host,
      port: Number(port),
    },
  });
});

afterAll(async () => {
  await env?.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
});

const alice = () => env.authenticatedContext("alice").firestore();
const bob = () => env.authenticatedContext("bob").firestore();
const guest = () => env.unauthenticatedContext().firestore();

const card = (extra = {}) => ({
  name: "Алиса",
  level: 3,
  xp: 120,
  gold: 45.5,
  updatedAt: new Date().toISOString(),
  ...extra,
});

describe("users/{uid}", () => {
  it("владелец читает и пишет свой профиль", async () => {
    await assertSucceeds(setDoc(doc(alice(), "users/alice"), { habits: [] }));
    await assertSucceeds(getDoc(doc(alice(), "users/alice")));
  });

  it("чужой профиль недоступен ни на чтение, ни на запись", async () => {
    await env.withSecurityRulesDisabled((ctx) =>
      setDoc(doc(ctx.firestore(), "users/alice"), { habits: [] }),
    );
    await assertFails(getDoc(doc(bob(), "users/alice")));
    await assertFails(setDoc(doc(bob(), "users/alice"), { habits: [1] }));
    await assertFails(getDoc(doc(guest(), "users/alice")));
  });

  it("помесячные записи: только владелец, имя ГГГГ-ММ и одна карта entries", async () => {
    const ref = doc(alice(), "users/alice/journal/2026-12");
    await assertSucceeds(
      setDoc(ref, { entries: { 1: { id: 1, text: "привет" } } }, { merge: true }),
    );
    await assertSucceeds(
      updateDoc(ref, { "entries.1": deleteField() }),
    );
    await assertSucceeds(
      setDoc(doc(alice(), "users/alice/transactions/no-date"), { entries: {} }),
    );
    await assertFails(getDoc(doc(bob(), "users/alice/journal/2026-12")));
    await assertFails(
      setDoc(doc(alice(), "users/alice/journal/latest"), { entries: {} }),
    );
    await assertFails(
      setDoc(doc(alice(), "users/alice/journal/2026-12"), {
        entries: {},
        extra: true,
      }),
    );
    await assertFails(
      setDoc(doc(alice(), "users/alice/secrets/2026-12"), { entries: {} }),
    );
  });
});

describe("leaderboard/{uid}", () => {
  it("вошедший видит рейтинг, гость — нет", async () => {
    await assertSucceeds(getDoc(doc(bob(), "leaderboard/alice")));
    await assertFails(getDoc(doc(guest(), "leaderboard/alice")));
  });

  it("можно писать только свою карточку с допустимыми полями", async () => {
    await assertSucceeds(setDoc(doc(alice(), "leaderboard/alice"), card()));
    await assertSucceeds(
      setDoc(doc(alice(), "leaderboard/alice"), { level: 4, xp: 0 }, { merge: true }),
    );
    await assertFails(setDoc(doc(bob(), "leaderboard/alice"), card()));
    await assertFails(
      setDoc(doc(alice(), "leaderboard/alice"), card({ email: "a@b.c" })),
    );
  });

  it("отклоняет мусорные значения", async () => {
    const ref = () => doc(alice(), "leaderboard/alice");
    await assertFails(setDoc(ref(), card({ level: 0 })));
    await assertFails(setDoc(ref(), card({ level: 2.5 })));
    await assertFails(setDoc(ref(), card({ gold: -1 })));
    await assertFails(setDoc(ref(), card({ xp: "много" })));
    await assertFails(setDoc(ref(), card({ name: "" })));
    await assertFails(setDoc(ref(), card({ name: "x".repeat(41) })));
  });

  it("старая карточка с лишним полем всё ещё обновляется", async () => {
    await env.withSecurityRulesDisabled((ctx) =>
      setDoc(doc(ctx.firestore(), "leaderboard/alice"), card({ legacy: 1 })),
    );
    await assertSucceeds(
      setDoc(doc(alice(), "leaderboard/alice"), { xp: 130 }, { merge: true }),
    );
    await assertFails(
      setDoc(doc(alice(), "leaderboard/alice"), { legacy: 2 }, { merge: true }),
    );
  });
});
