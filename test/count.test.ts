import assert from "node:assert/strict";
import { test } from "node:test";
import { count, type Length, type Way } from "../src/count.ts";
import { iso, parseDay } from "../src/day.ts";

const days = (n: number): Length => ({ n, unit: "days" });
const months = (n: number): Length => ({ n, unit: "months" });
function run(event: string, length: Length, way: Way, closed: string[] = []) {
  const r = count(parseDay(event), length, way, closed.map(parseDay), "reason");
  return { end: iso(r.end), later: r.later && iso(r.later.end), why: r.later?.why, steps: r.steps };
}

test("court: the court holidays stop the count, so a defence served on 10 July isn't due in August", () => {
  assert.equal(run("2026-07-10", days(30), "court").end, "2026-09-25");
  assert.equal(run("2026-12-10", days(30), "court").end, "2027-01-22");
});

test("court: something that happens inside the court holidays starts to count on the day after them", () => {
  assert.equal(run("2026-08-05", days(10), "court").end, "2026-09-10");
  assert.equal(run("2026-08-31", days(10), "court").end, "2026-09-10");
});

test("court: an end on a weekend or a holiday moves on, over all closed days in a row", () => {
  assert.equal(run("2026-10-01", days(30), "court").end, "2026-11-02"); // Saturday, then a Sunday that's a holiday
  assert.equal(run("2026-11-18", days(20), "court").end, "2026-12-09");
});

test("urgent: the count goes on in the court holidays, and may end there (STJ 1/2021)", () => {
  const r = run("2026-07-10", days(15), "court-urgent");
  assert.equal(r.end, "2026-07-27"); // day 15 is Saturday 25 July
  assert.equal(r.later, undefined);
});

test("court: the last day is a Saturday right before the court holidays. The law leaves two dates open", () => {
  const r = run("2028-06-30", days(15), "court"); // Saturday 15 July 2028
  assert.equal(r.end, "2028-07-17");
  assert.equal(r.later, "2028-09-01");
  assert.equal(r.why?.length, 1);
});

test("go to court: the count runs through the court holidays but the end leaves them, when the law says so", () => {
  assert.equal(run("2026-05-04", months(3), "go-to-court").end, "2026-09-01");
  assert.equal(run("2026-05-04", months(3), "go-to-court").later, undefined);
});

test("go to court, disputed: the earlier day is the answer and the later one is only named", () => {
  const r = run("2025-07-20", { n: 1, unit: "years" }, "go-to-court-disputed");
  assert.deepEqual([r.end, r.later, r.why], ["2026-07-20", "2026-09-01", ["reason"]]);
});

test("go to court, disputed: both reasons are named when a Saturday lies in the court holidays", () => {
  const r = run("2017-06-27", days(60), "go-to-court-disputed"); // Saturday 26 August 2017
  assert.deepEqual([r.end, r.later, r.why?.length], ["2017-08-26", "2017-09-01", 2]);
});

test("a limitation period that ended on a Saturday in the Easter holidays was over, said the STJ in 2004", () => {
  const r = run("2000-04-14", { n: 1, unit: "years" }, "go-to-court-disputed");
  assert.equal(r.end, "2001-04-14");
});

test("other: a Saturday is the answer, Monday is the later reading. A Sunday moves by the letter of the law", () => {
  const saturday = run("2026-09-10", days(30), "other");
  assert.deepEqual([saturday.end, saturday.later], ["2026-10-10", "2026-10-12"]);
  assert.match(saturday.why!.join(), /Saturday/);
  const sunday = run("2026-09-11", days(30), "other");
  assert.deepEqual([sunday.end, sunday.later], ["2026-10-12", undefined]);
});

test("other: court holidays mean nothing to a letter to the seller", () => {
  assert.deepEqual([run("2026-07-06", days(30), "other").end, run("2026-07-06", days(30), "other").later], ["2026-08-05", undefined]);
});

test("a day entered as closed moves the end of a court deadline, and only names a later day where it's open", () => {
  assert.equal(run("2026-06-04", days(20), "court", ["2026-06-24"]).end, "2026-06-25");
  assert.equal(run("2026-05-25", days(30), "other", ["2026-06-24"]).end, "2026-06-24");
  assert.equal(run("2026-05-25", days(30), "other", ["2026-06-24"]).later, "2026-06-25");
});

test("every step names its article", () => {
  for (const way of ["court", "court-urgent", "go-to-court", "go-to-court-disputed", "other"] as const) {
    for (const s of run("2026-07-10", days(30), way).steps) assert.match(s.article, /^(CC|CPC|CPTA) \d/);
  }
});
