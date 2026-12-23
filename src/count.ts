// The three ways of counting. Each rule names its own; mixing them up moves a summer deadline by weeks.

import { courtHolidays, isSaturday, isSunday, publicHoliday } from "./calendar.ts";
import { addMonths, type Day, words } from "./day.ts";

export interface Step {
  text: string;
  article: string;
}

export interface Length {
  n: number;
  unit: "days" | "months" | "years";
}

/**
 * - court: a deadline inside a court case. Court holidays don't count.
 * - court-urgent: the same in an urgent case. It runs through the court holidays and can end in them.
 * - go-to-court: a deadline to bring a case, where the law itself moves the end out of the court holidays.
 * - go-to-court-disputed: the same, but the law or the courts leave open whether the end moves.
 * - other: nothing to do with a court. Only Sundays and public holidays move the end.
 */
export type Way = "court" | "court-urgent" | "go-to-court" | "go-to-court-disputed" | "other";

export interface Counted {
  /** The answer: the earliest day that a reading of the law gives. */
  end: Day;
  /** Another reading that gives a later day, and why it isn't the answer. */
  later?: { end: Day; why: string[] };
  steps: Step[];
}

const SATURDAY =
  "CC 279(e) moves an end on a Sunday or public holiday and doesn't mention Saturdays. " +
  "Three rulings read here treat Saturday the same (STJ 13 March 1991, STA 28 November 2007, and the Relação de Lisboa " +
  "as quoted in STJ 5 December 2018). But the STJ held on 22 September 2004 that a claim had expired on a Saturday.";

const FIRST_WORKING_DAY_IN_HOLIDAYS =
  "The end moves to the first working day (CPC 138(2)), and that day is in the court holidays. " +
  "The law doesn't say whether it then waits until they're over, and no ruling read here decides it.";

export function lengthInWords({ n, unit }: Length): string {
  return `${n} ${n === 1 ? unit.slice(0, -1) : unit}`;
}

/**
 * @param closed days the user says the courts are closed: municipal holidays, days off given by the government
 * @param whyDisputed for go-to-court-disputed: why it's open whether the end leaves the court holidays
 */
export function count(event: Day, length: Length, way: Way, closed: Day[] = [], whyDisputed = ""): Counted {
  const steps: Step[] = [
    { text: `${words(event)}: the day it happened doesn't count. Day 1 is the next day that counts.`, article: "CC 279(b)" },
  ];
  const nominal = run(event, length, way, steps);

  const sundayOrHoliday = (d: Day) => isSunday(d) || publicHoliday(d) !== undefined;
  const courtClosed = (d: Day) => sundayOrHoliday(d) || isSaturday(d) || closed.includes(d);
  const alsoCourtHolidays = (d: Day) => courtClosed(d) || courtHolidays(d) !== undefined;

  // For each way: the days that surely can't be the last one, and those that may not be, on another reading.
  const [surely, maybe, article] = {
    court: [courtClosed, alsoCourtHolidays, "CPC 138(2)"] as const,
    "court-urgent": [courtClosed, courtClosed, "CPC 138(2)"] as const,
    "go-to-court": [alsoCourtHolidays, alsoCourtHolidays, "CPTA 58(2)"] as const,
    "go-to-court-disputed": [sundayOrHoliday, alsoCourtHolidays, "CC 279(e)"] as const,
    other: [sundayOrHoliday, courtClosed, "CC 279(e)"] as const,
  }[way];

  const end = firstOpen(nominal, surely);
  if (end !== nominal) {
    steps.push({ text: `${words(nominal)} is ${reason(nominal, closed, way)}. The end moves to ${words(end)}.`, article });
  } else if (way === "court-urgent" && courtHolidays(end)) {
    steps.push({ text: "It ends in the court holidays. In an urgent case it stays there.", article: "CPC 138(1); STJ 1/2021" });
  }

  const laterEnd = firstOpen(nominal, maybe);
  if (laterEnd === end) return { end, steps };
  const why: string[] = [];
  if (way === "court") {
    why.push(FIRST_WORKING_DAY_IN_HOLIDAYS);
  } else {
    const passed = Array.from({ length: laterEnd - nominal }, (_, i) => nominal + i);
    if (isSaturday(end) || passed.some((d) => isSaturday(d) && !courtHolidays(d))) why.push(SATURDAY);
    if (way === "go-to-court-disputed" && passed.some((d) => courtHolidays(d))) why.push(whyDisputed);
    if (passed.some((d) => closed.includes(d))) why.push("CC 279(e) doesn't say whether a day the user reports as closed moves the end.");
  }
  return { end, later: { end: laterEnd, why }, steps };
}

function run(event: Day, length: Length, way: Way, steps: Step[]): Day {
  const long = lengthInWords(length);
  if (length.unit !== "days") {
    const last = addMonths(event, length.n * (length.unit === "years" ? 12 : 1));
    steps.push({ text: `${long} later: ${words(last)}.`, article: "CC 279(c)" });
    return last;
  }
  if (way !== "court") {
    const last = event + length.n;
    const through = way === "court-urgent" ? " Court holidays count, because the case is urgent." : "";
    steps.push({ text: `Day ${length.n} is ${words(last)}.${through}`, article: way === "court-urgent" ? "CPC 138(1)" : "CC 279(b)" });
    return last;
  }
  let d = event;
  let counted = 0;
  while (counted < length.n) {
    d++;
    const holidays = courtHolidays(d);
    if (holidays) {
      const after = counted === 0 ? "before day 1" : `after day ${counted}`;
      steps.push({ text: `Court holidays from ${words(d)} to ${words(holidays.to)}, ${after}: these days don't count.`, article: "CPC 138(1); Lei 62/2013, art. 28" });
      d = holidays.to;
    } else {
      counted++;
      if (counted === 1) steps.push({ text: `Day 1 is ${words(d)}.`, article: "CC 279(b)" });
    }
  }
  steps.push({ text: `Day ${length.n} is ${words(d)}. Weekends and public holidays on the way count.`, article: "CPC 138(1)" });
  return d;
}

function firstOpen(d: Day, isClosed: (d: Day) => boolean): Day {
  while (isClosed(d)) d++;
  return d;
}

function reason(d: Day, closed: Day[], way: Way): string {
  const holiday = publicHoliday(d);
  if (holiday) return `a public holiday (${holiday})`;
  if (isSunday(d)) return "a Sunday";
  if (closed.includes(d) && way !== "other") return "a day entered as closed";
  if (isSaturday(d)) return "a Saturday, when the courts are closed";
  return "in the court holidays";
}
