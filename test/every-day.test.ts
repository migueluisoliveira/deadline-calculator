import assert from "node:assert/strict";
import { test } from "node:test";
import { iso, parseDay } from "../src/day.ts";
import { RULES } from "../src/rules.ts";
import { lastDay } from "../src/last-day.ts";
import { plain } from "./help.ts";
import { EASTER } from "./easter-list.ts";
import { gaussEaster, LENGTHS, slowEnd } from "./slow.ts";

test("the second calendar agrees with the fixed Easter list too", () => {
  for (const [year, date] of Object.entries(EASTER)) assert.equal(gaussEaster(Number(year)), `${year}-${date}`);
});

test("no rule is missing and none is unchecked", () => {
  assert.deepEqual(RULES.map((r) => r.id).sort(), Object.keys(LENGTHS).sort());
});

// Two programs that share no code and give the same 20 years of dates can still both misread the law.
// What this rules out is a slip in the counting.
for (const rule of RULES) {
  test(`${rule.id}: every start day from 2016 to 2035 against the slow version`, () => {
    const [n, unit, kind] = LENGTHS[rule.id]!;
    const urgent = rule.questions.find((q) => q.yes.urgent);
    let checked = 0;
    for (let d = parseDay(rule.since?.day ?? "2016-01-01"); d <= parseDay("2035-12-31"); d++) {
      const event = iso(d);
      const facts = plain(rule, event);
      const a = lastDay(rule.id, facts);
      assert.ok(a.kind === "date");
      assert.equal(a.lastDay, slowEnd(event, n, unit, kind), `from ${event}`);
      if (a.laterReading) assert.ok(a.laterReading.lastDay > a.lastDay && a.laterReading.why.every(Boolean) && a.laterReading.why.length > 0, event);
      if (urgent) {
        const u = lastDay(rule.id, { ...facts, [urgent.fact]: "yes" });
        assert.ok(u.kind === "date" && u.lastDay === slowEnd(event, urgent.yes.length?.n ?? n, "d", "urgent"), `urgent, from ${event}`);
        assert.ok(u.lastDay <= a.lastDay, `urgent is later, from ${event}`);
      }
      checked++;
    }
    assert.ok(checked > 5000);
  });
}
