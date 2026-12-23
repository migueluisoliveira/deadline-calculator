import assert from "node:assert/strict";
import { test } from "node:test";
import { RULES } from "../src/rules.ts";
import { dated, plain, rule } from "./help.ts";

const late = (id: string, event: string, closed: string[] = []) => {
  const a = dated(id, { ...plain(rule(id), event), closed });
  return { end: a.lastDay, days: "days" in a.late ? a.late.days : a.late.none };
};

test("they are working days: a weekend and a holiday in between don't use one up", () => {
  assert.deepEqual(late("civil-general", "2026-04-20"), { end: "2026-04-30", days: ["2026-05-04", "2026-05-05", "2026-05-06"] });
});

test("the court holidays don't stop them, as in the ruling: notified 15 June 2025, end 15 July, third day 18 July", () => {
  assert.deepEqual(late("criminal-appeal", "2025-06-15"), { end: "2025-07-15", days: ["2025-07-16", "2025-07-17", "2025-07-18"] });
});

test("a day off given by the government uses one up, unless it would be the third", () => {
  // The dates of the ruling: end on Monday 16 February 2026, Carnival the day after.
  const event = "2026-01-15";
  assert.deepEqual(late("defence", event), { end: "2026-02-16", days: ["2026-02-17", "2026-02-18", "2026-02-19"] });
  assert.deepEqual(late("defence", event, ["2026-02-17"]).days, ["2026-02-17", "2026-02-18", "2026-02-19"]);
  assert.deepEqual(late("defence", event, ["2026-02-19"]).days, ["2026-02-17", "2026-02-18", "2026-02-20"]);
});

test("only deadlines inside a court case have them: for the others, three more days would be too late", () => {
  for (const r of RULES) {
    const inCourt = r.way === "court" && r.id !== "payment-order-opposition";
    assert.equal(typeof late(r.id, "2026-03-02").days !== "string", inCourt, r.id);
  }
});

test("criminal cases have their own article for the fine", () => {
  for (const r of RULES) if ("article" in r.late) assert.equal(r.late.article.startsWith("CPP"), r.id.startsWith("criminal"), r.id);
});
