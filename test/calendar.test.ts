import assert from "node:assert/strict";
import { test } from "node:test";
import { courtHolidays, easter, publicHoliday } from "../src/calendar.ts";
import { day, iso, parseDay, parts } from "../src/day.ts";
import { EASTER } from "./easter-list.ts";

test("Easter matches a fixed list: Good Friday, Corpus Christi and the spring court holidays hang on it", () => {
  for (const [year, date] of Object.entries(EASTER)) assert.equal(iso(easter(Number(year))), `${year}-${date}`);
});

test("2026 has exactly the 13 public holidays of CT 234", () => {
  const found: string[] = [];
  for (let d = day(2026, 1, 1); d <= day(2026, 12, 31); d++) if (publicHoliday(d)) found.push(iso(d).slice(5));
  assert.deepEqual(found, [
    "01-01", "04-03", "04-05", "04-25", "05-01", "06-04", "06-10",
    "08-15", "10-05", "11-01", "12-01", "12-08", "12-25",
  ]);
});

test("Carnival isn't in the law's list: counting it as a holiday would give a date that's too late", () => {
  assert.equal(publicHoliday(parseDay("2026-02-17")), undefined);
});

test("the court holidays start and end on the days the law names, not one day off", () => {
  const inside = ["2025-12-22", "2026-01-03", "2026-03-29", "2026-04-06", "2026-07-16", "2026-08-31", "2026-12-31"];
  const outside = ["2025-12-21", "2026-01-04", "2026-03-28", "2026-04-07", "2026-07-15", "2026-09-01"];
  for (const d of inside) assert.ok(courtHolidays(parseDay(d)), d);
  for (const d of outside) assert.equal(courtHolidays(parseDay(d)), undefined, d);
});

test("the Christmas court holidays are one block over two years", () => {
  const before = courtHolidays(parseDay("2026-12-30"));
  const after = courtHolidays(parseDay("2027-01-02"));
  assert.deepEqual(before, after);
  assert.equal(parts(after!.from).year, 2026);
});
