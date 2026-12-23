import type { Facts, LastDay } from "../src/last-day.ts";
import { lastDay } from "../src/last-day.ts";
import { type Rule, RULES } from "../src/rules.ts";

/** The date, or a failure: for tests where a "can't say" would be wrong. */
export function dated(rule: string, facts: Facts): LastDay {
  const a = lastDay(rule, facts);
  if (a.kind !== "date") throw new Error(`${rule}: ${a.why}`);
  return a;
}

/** Every question answered "no", and the second period starting on the day of the event. */
export function plain(rule: Rule, event: string): Facts {
  const facts: Facts = { event };
  for (const q of rule.questions) facts[q.fact] = "no";
  if (rule.second) facts[rule.second.fact] = event;
  return facts;
}

export const rule = (id: string): Rule => RULES.find((r) => r.id === id)!;
