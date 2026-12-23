// The three working days after a court deadline on which it can still be met, with a fine.

import { isSaturday, isSunday, publicHoliday } from "./calendar.ts";
import type { Day } from "./day.ts";

/**
 * They aren't part of the deadline, so the court holidays don't stop them: after an end on 15 July
 * they are 16, 17 and 18 July (Relação de Lisboa, 12 January 2026, a decision by one judge).
 * No ruling was found that says otherwise, and any other reading would only give later days.
 *
 * A day off given by the government counts as one of the three, unless it would be the third
 * (Relação de Guimarães, 24 September 2026). Days entered as closed are treated the same way.
 */
export function lateDays(end: Day, closed: Day[]): Day[] {
  const found: Day[] = [];
  for (let d = end + 1; found.length < 3; d++) {
    if (isSunday(d) || isSaturday(d) || publicHoliday(d)) continue;
    if (found.length === 2 && closed.includes(d)) continue;
    found.push(d);
  }
  return found;
}
