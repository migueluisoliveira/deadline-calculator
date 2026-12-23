import { FIRST_YEAR } from "./calendar.ts";
import { count, type Counted, type Length, lengthInWords, type Step, type Way } from "./count.ts";
import { type Day, day, InputError, iso, parseDay, words } from "./day.ts";
import { lateDays } from "./late.ts";
import { NOT_ANSWERED, type Rule, RULES } from "./rules.ts";

/** The day on which the law texts and rulings were read. Later changes aren't in here. */
export const LAW_READ = "2026-12-23";

/** `event` is the day the period runs from. The rest is what the rule asks for, "yes", "no" or a date. */
export interface Facts {
  event: string;
  /** Days on which the courts are closed for a local reason or by order of the government. */
  closed?: string[];
  [fact: string]: string | string[] | undefined;
}

export interface LastDay {
  kind: "date";
  rule: string;
  lastDay: string;
  /** Another reading of the law gives this later day. It isn't the answer. */
  laterReading?: { lastDay: string; why: string[] };
  /** Three more working days with a fine, or why none are given. They're a way out, not the deadline. */
  late: { days: string[]; article: string } | { none: string };
  steps: Step[];
  /** What could move the end later and isn't counted. Nothing here can move it earlier. */
  notes: string[];
  lawRead: string;
}

export interface CantSay {
  kind: "cant-say";
  rule: string;
  why: string;
  read?: string;
  /** Questions that have to be answered first, because the answer can make the end earlier. */
  questions?: { fact: string; ask: string; article: string }[];
}

export function lastDay(ruleId: string, facts: Facts): LastDay | CantSay {
  const cantSay = (why: string, more: Partial<CantSay> = {}): CantSay => ({ kind: "cant-say", rule: ruleId, why, ...more });

  const notAnswered = Object.hasOwn(NOT_ANSWERED, ruleId) ? NOT_ANSWERED[ruleId] : undefined;
  if (notAnswered) return cantSay(notAnswered.why, { read: notAnswered.read });
  const rule = RULES.find((r) => r.id === ruleId);
  if (!rule) return cantSay("There's no rule with this name.");

  const known = ["event", "closed", ...factsOf(rule)];
  for (const fact of Object.keys(facts)) {
    if (facts[fact] !== undefined && !known.includes(fact)) throw new InputError(`The rule "${rule.id}" doesn't use "${fact}".`);
  }
  if (typeof facts.event !== "string") throw new InputError(`The event date is missing: ${rule.event}.`);
  const event = parseDay(facts.event);
  const closed = (facts.closed ?? []).map(parseDay);
  const answer = (fact: string, allowed: string[]): string | undefined => {
    const value = facts[fact];
    if (value === undefined) return undefined;
    if (typeof value !== "string" || !allowed.includes(value)) throw new InputError(`"${fact}" has to be ${allowed.join(" or ")}.`);
    return value;
  };

  // Read every answer before deciding anything, so a typing mistake is never hidden behind a "can't say".
  const questions = rule.questions.map((q) => ({ ...q, answer: answer(q.fact, ["yes", "no"]) }));
  const extras = rule.extras.map((e) => ({ ...e, answer: answer(e.fact, [...Object.keys(e.values), "no"]) }));
  const second = rule.second && {
    ...rule.second,
    from: typeof facts[rule.second.fact] === "string" ? parseDay(facts[rule.second.fact] as string) : undefined,
  };

  if (event < day(FIRST_YEAR, 1, 1)) return cantSay(`Only days from ${FIRST_YEAR} on: before that there were other public holidays.`, { read: "CT 234" });
  if (rule.since && event < parseDay(rule.since.day)) return cantSay(rule.since.why, { read: rule.article });

  const missing = questions.filter((q) => q.answer === undefined).map(({ fact, ask, article }) => ({ fact, ask, article }));
  if (second && second.from === undefined) missing.push({ fact: second.fact, ask: second.ask, article: second.article });
  if (missing.length) return cantSay("The answer can make the last day earlier, so there's no date without it.", { questions: missing });

  let length = rule.length;
  let way: Way = rule.way;
  const steps: Step[] = [{ text: `The period is ${lengthInWords(length)}.`, article: rule.article }];
  for (const q of questions) {
    if (q.answer !== "yes") continue;
    if (q.yes.cantSay) return cantSay(q.yes.cantSay, { read: q.article });
    if (q.yes.urgent) way = "court-urgent";
    if (q.yes.length && q.yes.length.n < length.n) {
      length = q.yes.length;
      steps.push({ text: `Here it's only ${lengthInWords(length)}.`, article: q.article });
    }
  }

  const notes: string[] = [];
  for (const e of extras) {
    if (e.answer === undefined) notes.push(`${e.note} (${e.article}).`);
    const effect = e.answer === undefined ? undefined : e.values[e.answer];
    if (!effect) continue;
    if (e.since && event < parseDay(e.since)) return cantSay(`The text read here has only applied since ${e.since}.`, { read: e.article });
    length = { ...length, n: effect.double ? length.n * 2 : length.n + (effect.days ?? 0) };
    steps.push({ text: `With "${e.fact}: ${e.answer}" it's ${lengthInWords(length)}, counted as one period.`, article: e.article });
  }

  let result = withLength(event, length, way);
  steps.push(...result.steps);
  if (second) {
    const from = second.from!;
    const other = withLength(from, second.length, way);
    steps.push({ text: `A second period of ${lengthInWords(second.length)} runs from ${words(from)}.`, article: second.article }, ...other.steps);
    result = earlier(result, other);
    steps.push({ text: `The period that ends first counts: ${words(result.end)}.`, article: second.article });
  }

  if (result.end < day(FIRST_YEAR, 1, 1)) {
    return cantSay(`It ended before ${FIRST_YEAR}, when there were other public holidays.`, { read: "CT 234" });
  }
  notes.push(...rule.notes, ...circumstances(way, event, result.end));
  return {
    kind: "date",
    rule: rule.id,
    lastDay: iso(result.end),
    ...(result.later && { laterReading: { lastDay: iso(result.later.end), why: result.later.why } }),
    late: "none" in rule.late ? rule.late : { days: lateDays(result.end, closed).map(iso), article: rule.late.article },
    steps,
    notes,
    lawRead: LAW_READ,
  };

  function withLength(from: Day, len: Length, w: Way): Counted {
    return count(from, len, w, closed, rule!.whyDisputed);
  }
}

/** The facts a rule can use, besides the event and the closed days. */
export function factsOf(rule: Rule): string[] {
  return [...rule.questions, ...rule.extras, ...(rule.second ? [rule.second] : [])].map((f) => f.fact);
}

/** Of two periods, the end of the one that's over first. The later reading is found the same way. */
function earlier(a: Counted, b: Counted): Counted {
  const first = a.end <= b.end ? a : b;
  const laterOf = (c: Counted) => c.later ?? { end: c.end, why: [] };
  const later = laterOf(a).end <= laterOf(b).end ? laterOf(a) : laterOf(b);
  return { end: first.end, steps: [], ...(later.end > first.end && { later: { end: later.end, why: later.why.length ? later.why : laterOf(first).why } }) };
}

/** Special laws and local closures. They aren't counted, and they can only move the end later. */
function circumstances(way: Way, event: Day, end: Day): string[] {
  if (way === "other") return [];
  const notes = [
    way === "go-to-court-disputed"
      ? "Whether a day on which the courts are closed for a local reason moves the end isn't settled. Days entered as closed show up in the later reading."
      : "If the courts are closed on the last day for a local reason, or the government gives the day off, the end moves later (CPC 138(2) and (3)). Enter such days as closed.",
  ];
  const overlaps = (from: Day, to: Day) => event <= to && end >= from;
  if (overlaps(day(2020, 3, 9), day(2021, 4, 5))) {
    notes.push("In 2020 and 2021 the pandemic laws stopped many periods for a while (Lei 1-A/2020, Lei 4-B/2021). That isn't counted.");
  }
  if (overlaps(day(2026, 1, 28), day(2027, 3, 13))) {
    notes.push("In the storm areas of 2026, court-holiday rules applied from 28 January, for as long as the government's decisions say (Lei 9-C/2026, art. 19). That isn't counted.");
  }
  return notes;
}
