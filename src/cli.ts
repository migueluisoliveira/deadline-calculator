#!/usr/bin/env node
// deadline-calculator last-day <rule> --event 2026-07-10 [--<fact> <answer>]... [--closed <day>]... [--json]
// deadline-calculator rules [--json]
// Exit code: 0 with a date, 2 for "can't say", 1 for wrong input.

import { InputError, parseDay, words } from "./day.ts";
import { type CantSay, type Facts, lastDay, type LastDay } from "./last-day.ts";
import { lengthInWords } from "./count.ts";
import { NOT_ANSWERED, RULES } from "./rules.ts";

const USAGE = `deadline-calculator last-day <rule> --event 2026-07-10 [--<fact> <answer>]... [--closed 2026-06-24]... [--json]
deadline-calculator rules [--json]`;

const say = (iso: string) => words(parseDay(iso));

function main(args: string[]): number {
  const json = args.includes("--json");
  const [command, ...rest] = args.filter((a) => a !== "--json");
  if (command === "rules" && rest.length === 0) {
    console.log(json ? JSON.stringify({ rules: RULES, notAnswered: NOT_ANSWERED }, null, 2) : listRules());
    return 0;
  }
  if (command !== "last-day" || !rest[0] || rest[0].startsWith("--")) throw new InputError(USAGE);
  const result = lastDay(rest[0], readFacts(rest.slice(1)));
  if (json) console.log(JSON.stringify(result, null, 2));
  else console.log(result.kind === "date" ? showDate(result) : showCantSay(result));
  return result.kind === "date" ? 0 : 2;
}

function readFacts(args: string[]): Facts {
  const facts: Record<string, string | string[]> = {};
  const closed: string[] = [];
  for (let i = 0; i < args.length; i += 2) {
    const [name, value] = [args[i]!, args[i + 1]];
    if (!name.startsWith("--") || value === undefined || value.startsWith("--")) throw new InputError(`"${name}" needs a name and an answer.\n${USAGE}`);
    const fact = name.slice(2);
    if (fact === "closed") closed.push(value);
    else if (Object.hasOwn(facts, fact)) throw new InputError(`"${name}" is there twice.`);
    else facts[fact] = value;
  }
  return { ...facts, closed } as unknown as Facts;
}

function showDate(r: LastDay): string {
  const lines = [`Last day: ${say(r.lastDay)}`];
  if (r.laterReading) lines.push(`Not settled: another reading gives ${say(r.laterReading.lastDay)}. Don't count on it.`, ...r.laterReading.why.map((w) => `  ${w}`));
  if ("days" in r.late) lines.push(`With a fine, still possible on: ${r.late.days.map(say).join(", ")} (${r.late.article})`);
  else lines.push(`No late days: ${r.late.none}`);
  lines.push("", "Steps", ...r.steps.map((s, i) => `  ${i + 1}. ${s.text} [${s.article}]`));
  if (r.notes.length) lines.push("", "Not counted, and can only make it later or leave it as it is", ...r.notes.map((n) => `  - ${n}`));
  lines.push("", `Law as read on ${say(r.lawRead)}. Not legal advice.`);
  return lines.join("\n");
}

function showCantSay(r: CantSay): string {
  const lines = [`Can't say. ${r.why}`];
  if (r.questions) lines.push(...r.questions.map((q) => `  --${q.fact}  ${q.ask} [${q.article}]`));
  if (r.read) lines.push(`Read: ${r.read}`);
  return lines.join("\n");
}

function listRules(): string {
  const lines: string[] = [];
  for (const r of RULES) {
    lines.push(`${r.id}: ${r.name}`, `  ${lengthInWords(r.length)} [${r.article}]. --event is ${r.event}.`);
    for (const q of r.questions) lines.push(`  --${q.fact} yes|no (needed) ${q.ask}`);
    if (r.second) lines.push(`  --${r.second.fact} <day> (needed) ${r.second.ask}`);
    for (const e of r.extras) lines.push(`  --${e.fact} ${Object.keys(e.values).join("|")}|no ${e.note}.`);
    lines.push("");
  }
  lines.push("Not answered:", ...Object.entries(NOT_ANSWERED).map(([id, n]) => `  ${id}: ${n.why} Read ${n.read}.`));
  return lines.join("\n");
}

try {
  process.exitCode = main(process.argv.slice(2));
} catch (error) {
  if (!(error instanceof InputError)) throw error;
  console.error(error.message);
  process.exitCode = 1;
}
