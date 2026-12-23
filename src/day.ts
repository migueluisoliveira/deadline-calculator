// A calendar day is a whole number: the days since 1 January 1970. There's no
// time and no time zone in it, so it can't slip to the day before.

export type Day = number;

export class InputError extends Error {}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export function isLeap(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInMonth(year: number, month: number): number {
  if (month === 2) return isLeap(year) ? 29 : 28;
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

function leapYearsBefore(year: number): number {
  const y = year - 1;
  return Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400);
}

function firstOfYear(year: number): Day {
  return (year - 1970) * 365 + leapYearsBefore(year) - leapYearsBefore(1970);
}

export function day(year: number, month: number, dayOfMonth: number): Day {
  if (month < 1 || month > 12 || dayOfMonth < 1 || dayOfMonth > daysInMonth(year, month)) {
    throw new InputError(`There is no day ${year}-${pad(month)}-${pad(dayOfMonth)}.`);
  }
  let n = firstOfYear(year);
  for (let m = 1; m < month; m++) n += daysInMonth(year, m);
  return n + dayOfMonth - 1;
}

export function parts(d: Day): { year: number; month: number; dayOfMonth: number } {
  let year = 1970 + Math.floor(d / 365.2425);
  while (firstOfYear(year) > d) year--;
  while (firstOfYear(year + 1) <= d) year++;
  let rest = d - firstOfYear(year);
  let month = 1;
  while (rest >= daysInMonth(year, month)) rest -= daysInMonth(year, month++);
  return { year, month, dayOfMonth: rest + 1 };
}

/** 0 is Sunday, 6 is Saturday. 1 January 1970 was a Thursday. */
export function weekday(d: Day): number {
  return (((d + 4) % 7) + 7) % 7;
}

/** The same day some months later or, if that month doesn't have it, its last day (CC 279 c). */
export function addMonths(d: Day, months: number): Day {
  const { year, month, dayOfMonth } = parts(d);
  const total = year * 12 + (month - 1) + months;
  const y = Math.floor(total / 12);
  const m = (total % 12) + 1;
  return day(y, m, Math.min(dayOfMonth, daysInMonth(y, m)));
}

/** Reads 2026-07-10. A day that doesn't exist, like 31 April, is an error and isn't moved. */
export function parseDay(text: string): Day {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!m) throw new InputError(`"${text}" isn't a date. Write it as 2026-07-10.`);
  return day(Number(m[1]), Number(m[2]), Number(m[3]));
}

export function iso(d: Day): string {
  const { year, month, dayOfMonth } = parts(d);
  return `${year}-${pad(month)}-${pad(dayOfMonth)}`;
}

/** Friday 25 September 2026 */
export function words(d: Day): string {
  const { year, month, dayOfMonth } = parts(d);
  return `${WEEKDAYS[weekday(d)]} ${dayOfMonth} ${MONTHS[month - 1]} ${year}`;
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}
