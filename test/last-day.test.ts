import assert from "node:assert/strict";
import { test } from "node:test";
import { InputError } from "../src/day.ts";
import { type Facts, lastDay } from "../src/last-day.ts";
import { RULES } from "../src/rules.ts";
import { dated, plain, rule } from "./help.ts";

// The nine invented cases that a page adding plain calendar days was tried on. Eight came out wrong there.
const CASES: [string, string, Facts, string][] = [
  ["court holidays in summer weren't left out", "defence", { event: "2026-07-10", "special-case": "no" }, "2026-09-25"],
  ["court holidays at Christmas weren't left out", "defence", { event: "2026-12-10", "special-case": "no" }, "2027-01-22"],
  ["ended on a Saturday", "civil-appeal", { event: "2026-10-01", urgent: "no", "listed-decision": "no" }, "2026-11-02"],
  ["ended on a public holiday", "enforcement-opposition", { event: "2026-11-18", urgent: "no" }, "2026-12-09"],
  ["31 January plus 3 months became 1 May: too late", "administrative-act", { event: "2026-01-31", urgent: "no" }, "2026-04-30"],
  ["29 February plus 3 years became 1 March: too late", "damages", { event: "2020-02-29", harm: "2020-02-29" }, "2023-02-28"],
  ["ended in the court holidays, though the law moves it out", "administrative-act", { event: "2026-05-04", urgent: "no" }, "2026-09-01"],
  ["never asked whether the case was urgent: 15 days too late", "labour-appeal", { event: "2026-03-02", urgent: "yes", "listed-decision": "no" }, "2026-03-17"],
  ["nothing in the way: this one was right and has to stay right", "defence", { event: "2026-02-02", "special-case": "no" }, "2026-03-04"],
];
for (const [what, id, facts, expected] of CASES) {
  test(`case: ${what}`, () => assert.equal(dated(id, facts).lastDay, expected));
}

test("a question without an answer gives no date, because the date could be too late", () => {
  const a = lastDay("labour-appeal", { event: "2026-03-02" });
  assert.equal(a.kind, "cant-say");
  assert.deepEqual(a.kind === "cant-say" && a.questions?.map((q) => q.fact), ["urgent", "listed-decision"]);
});

test("every question matters: some answer changes the result, or it shouldn't be asked", () => {
  for (const r of RULES) {
    // From 6 July the periods reach the court holidays, so "urgent" matters even where it doesn't shorten anything.
    for (const q of r.questions) {
      const no = lastDay(r.id, plain(r, "2026-07-06"));
      const yes = lastDay(r.id, { ...plain(r, "2026-07-06"), [q.fact]: "yes" });
      assert.notDeepEqual([yes.kind, yes.kind === "date" && yes.lastDay], [no.kind, no.kind === "date" && no.lastDay], `${r.id}: ${q.fact}`);
    }
    if (r.second) {
      const start = { damages: "2007-06-15", "defect-goods": "2026-01-15", "defect-building": "2021-08-15" }[r.id]!;
      const early = dated(r.id, { ...plain(r, "2026-07-06"), [r.second.fact]: start });
      assert.ok(early.lastDay < dated(r.id, plain(r, "2026-07-06")).lastDay, r.id);
    }
  }
});

test("a fact that's only a note can't make the end earlier, whatever its value", () => {
  for (const r of RULES) {
    for (let m = 1; m <= 12; m++) {
      const facts = plain(r, `2027-${String(m).padStart(2, "0")}-05`);
      const shown = dated(r.id, facts);
      for (const e of r.extras) {
        assert.ok(shown.notes.some((n) => n.includes(e.article)), `${r.id}: no note about ${e.fact}`);
        for (const value of [...Object.keys(e.values), "no"]) {
          const other = dated(r.id, { ...facts, [e.fact]: value });
          assert.ok(other.lastDay >= shown.lastDay, `${r.id}: ${e.fact} ${value}`);
          assert.ok(!other.notes.some((n) => n.startsWith(e.note)), `${r.id}: still notes ${e.fact}`);
        }
      }
    }
  }
});

test("extra days count as one period with the rest, not as a second one after a weekend", () => {
  // 30 + 30 days from 2 March 2026. Day 30 alone would be 1 April, in the Easter court holidays.
  assert.equal(dated("defence", { event: "2026-02-02", "special-case": "no", service: "abroad" }).lastDay, "2026-04-13");
  assert.equal(dated("defence", { event: "2026-02-02", "special-case": "no", service: "elsewhere", "service-other-person": "yes" }).lastDay, "2026-03-16");
});

test("the doubled period of very complex cases isn't given for days before that text applied", () => {
  const facts = { urgent: "no", "very-complex": "yes" };
  assert.equal(lastDay("criminal-appeal", { event: "2026-08-31", ...facts }).kind, "cant-say");
  assert.equal(dated("criminal-appeal", { event: "2026-09-01", ...facts }).lastDay, "2026-11-02");
});

test("a law that was changed isn't used for days before the change: the old period could be shorter", () => {
  for (const id of ["labour-appeal", "administrative-act"]) {
    assert.equal(lastDay(id, plain(rule(id), "2019-12-31")).kind, "cant-say");
    assert.equal(lastDay(id, plain(rule(id), "2020-01-01")).kind, "date");
  }
});

test("no answer for days before 2016, nor for a second period that ended before", () => {
  assert.equal(lastDay("civil-general", { event: "2015-12-31", urgent: "no" }).kind, "cant-say");
  assert.equal(lastDay("damages", { event: "2016-02-01", harm: "1995-10-05" }).kind, "cant-say");
});

test("damages: 20 years after the harm it's over, even for someone who learned of it last year", () => {
  assert.equal(dated("damages", { event: "2025-05-05", harm: "2006-11-10" }).lastDay, "2026-11-10");
});

test("a limitation period ends in the court holidays; the later reading is named with its rulings", () => {
  const a = dated("labour-claims", { event: "2025-08-03" });
  assert.equal(a.lastDay, "2026-08-03");
  assert.equal(a.laterReading?.lastDay, "2026-09-01");
  assert.match(a.laterReading!.why.join(), /STJ/);
});

test("what it doesn't know, it says: a listed topic with what to read, any other name without", () => {
  const known = lastDay("crime-limitation", { event: "2026-01-01" });
  assert.ok(known.kind === "cant-say" && known.read);
  assert.equal(lastDay("wills", { event: "2026-01-01" }).kind, "cant-say");
  assert.equal(lastDay("constructor", { event: "2026-01-01" }).kind, "cant-say");
});

test("wrong input is an error, never a date: unknown facts, answers and days", () => {
  const bad: [string, Facts][] = [
    ["civil-general", { event: "2026-04-31", urgent: "no" }],
    ["civil-general", { event: "2026-04-30", urgent: "maybe" }],
    ["civil-general", { event: "2026-04-30", urgent: "no", recorded: "yes" }],
    ["civil-general", { event: "2026-04-30", urgent: "no", closed: ["24 June"] }],
    ["defect-goods", { event: "2026-04-30", consumer: "no", delivery: "soon" }],
    ["civil-general", { urgent: "no" } as unknown as Facts],
  ];
  for (const [id, facts] of bad) assert.throws(() => lastDay(id, facts), InputError, JSON.stringify(facts));
});

test("a closed day never makes the end earlier", () => {
  for (const r of RULES) {
    for (const event of ["2026-03-12", "2026-05-25", "2026-06-15", "2026-11-20"]) {
      const facts = plain(r, event);
      const a = dated(r.id, facts);
      const b = dated(r.id, { ...facts, closed: [a.lastDay] });
      assert.ok(b.lastDay >= a.lastDay, `${r.id} ${event}`);
      if (r.way === "court" || r.way === "go-to-court") assert.ok(b.lastDay > a.lastDay, `${r.id} ${event}`);
    }
  }
});
