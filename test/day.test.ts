import assert from "node:assert/strict";
import { test } from "node:test";
import { addMonths, day, InputError, iso, parseDay, parts, weekday, words } from "../src/day.ts";

test("every day from 2000 to 2060 agrees with the platform's own calendar", () => {
  // Date is allowed here, in UTC, because it's an independent second opinion.
  const last = day(2060, 12, 31);
  for (let d = day(2000, 1, 1); d <= last; d++) {
    const js = new Date(d * 86_400_000);
    assert.equal(iso(d), js.toISOString().slice(0, 10));
    assert.equal(weekday(d), js.getUTCDay());
    const p = parts(d);
    assert.equal(day(p.year, p.month, p.dayOfMonth), d);
  }
});

test("a month without that day ends on its last day, or the deadline would be a day too late", () => {
  assert.equal(iso(addMonths(parseDay("2026-01-31"), 3)), "2026-04-30");
  assert.equal(iso(addMonths(parseDay("2020-02-29"), 36)), "2023-02-28");
  assert.equal(iso(addMonths(parseDay("2020-02-29"), 48)), "2024-02-29");
  assert.equal(iso(addMonths(parseDay("2026-11-30"), 3)), "2027-02-28");
  assert.equal(iso(addMonths(parseDay("2026-12-15"), 1)), "2027-01-15");
});

test("a day that doesn't exist is an error: moving it would hide a typing mistake", () => {
  for (const bad of ["2026-04-31", "2026-02-29", "2026-13-01", "2026-00-10", "2026-05-00"]) {
    assert.throws(() => parseDay(bad), InputError, bad);
  }
  for (const bad of ["10/07/2026", "2026-7-10", "2026-07-10T00:00", " 2026-07-10", ""]) {
    assert.throws(() => parseDay(bad), InputError, bad);
  }
});

test("words", () => assert.equal(words(parseDay("2026-09-25")), "Friday 25 September 2026"));
