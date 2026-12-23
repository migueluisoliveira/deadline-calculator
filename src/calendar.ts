// Public holidays and court holidays, worked out from the year.

import { type Day, day, parts, weekday } from "./day.ts";

/**
 * Four public holidays had been dropped and were brought back by a law of April 2016
 * (Lei 8/2016). All four fall later in the year than that, so from 2016 on the list below is right.
 */
export const FIRST_YEAR = 2016;

/** Easter Sunday in the Gregorian calendar (the "anonymous" method, in whole numbers). */
export function easter(year: number): Day {
  const a = year % 19;
  const century = Math.floor(year / 100);
  const rest = year % 100;
  const g = Math.floor((8 * century + 13) / 25);
  const h = (19 * a + century - Math.floor(century / 4) - g + 15) % 30;
  const l = (32 + 2 * (century % 4) + 2 * Math.floor(rest / 4) - h - (rest % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return day(year, Math.floor(n / 31), (n % 31) + 1);
}

const FIXED: [number, number, string][] = [
  [1, 1, "New Year's Day"],
  [4, 25, "Freedom Day"],
  [5, 1, "Labour Day"],
  [6, 10, "Portugal Day"],
  [8, 15, "Assumption"],
  [10, 5, "Republic Day"],
  [11, 1, "All Saints"],
  [12, 1, "Restoration of Independence"],
  [12, 8, "Immaculate Conception"],
  [12, 25, "Christmas"],
];

/** The public holiday on this day, if there is one (CT 234). Municipal ones aren't in the law's list. */
export function publicHoliday(d: Day): string | undefined {
  const { year, month, dayOfMonth } = parts(d);
  const fixed = FIXED.find(([m, dm]) => m === month && dm === dayOfMonth);
  if (fixed) return fixed[2];
  const fromEaster = d - easter(year);
  if (fromEaster === -2) return "Good Friday";
  if (fromEaster === 0) return "Easter Sunday";
  if (fromEaster === 60) return "Corpus Christi";
  return undefined;
}

/** The court holidays this day falls in, if any (Lei 62/2013, art. 28): first and last day. */
export function courtHolidays(d: Day): { from: Day; to: Day } | undefined {
  const { year } = parts(d);
  const sunday = easter(year);
  const spans = [
    { from: day(year - 1, 12, 22), to: day(year, 1, 3) },
    { from: sunday - 7, to: sunday + 1 },
    { from: day(year, 7, 16), to: day(year, 8, 31) },
    { from: day(year, 12, 22), to: day(year + 1, 1, 3) },
  ];
  return spans.find((s) => s.from <= d && d <= s.to);
}

export const isSaturday = (d: Day): boolean => weekday(d) === 6;
export const isSunday = (d: Day): boolean => weekday(d) === 0;
