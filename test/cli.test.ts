import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { RULES } from "../src/rules.ts";

const cli = fileURLToPath(new URL("../src/cli.ts", import.meta.url));
const run = (...args: string[]) => {
  const r = spawnSync(process.execPath, [cli, ...args], { encoding: "utf8" });
  return { code: r.status, out: r.stdout, err: r.stderr };
};

test("a date: exit code 0, the last day first, every step with its article", () => {
  const r = run("last-day", "defence", "--event", "2026-07-10", "--special-case", "no");
  assert.equal(r.code, 0);
  assert.match(r.out, /^Last day: Friday 25 September 2026\n/);
  assert.match(r.out, /Court holidays from Thursday 16 July 2026 to Monday 31 August 2026, after day 5: these days don't count\. \[CPC 138\(1\)/);
  assert.match(r.out, /Not legal advice/);
});

test("can't say: exit code 2, so a script can't take it for a date, and the questions to answer", () => {
  const r = run("last-day", "labour-appeal", "--event", "2026-03-02");
  assert.equal(r.code, 2);
  assert.match(r.out, /^Can't say/);
  assert.match(r.out, /--urgent .*\n.*--listed-decision/);
  assert.equal(run("last-day", "tax", "--event", "2026-03-02").code, 2);
});

test("wrong input: exit code 1, nothing on standard output that could be read as a date", () => {
  const wrong = [
    [], ["last-day"], ["rules", "more"], ["last-day", "defence"],
    ["last-day", "defence", "--event", "2026-04-31", "--special-case", "no"],
    ["last-day", "defence", "--event", "2026-04-30", "--special-case"],
    ["last-day", "defence", "--event", "2026-04-30", "--event", "2026-05-30", "--special-case", "no"],
    ["last-day", "defence", "--event", "2026-04-30", "--special-case", "no", "--urgent", "yes"],
  ];
  for (const args of wrong) {
    const r = run(...args);
    assert.deepEqual([r.code, r.out], [1, ""], args.join(" "));
    assert.ok(r.err.length > 0);
  }
});

test("--json carries the same answer, and --closed can be given more than once", () => {
  const args = ["last-day", "civil-general", "--event", "2026-06-14", "--urgent", "no", "--closed", "2026-06-24", "--closed", "2026-06-25"];
  const r = JSON.parse(run(...args, "--json").out);
  assert.equal(r.lastDay, "2026-06-26");
  assert.match(run(...args).out, /^Last day: Friday 26 June 2026/);
});

test("rules lists every rule with its article", () => {
  const { code, out } = run("rules");
  assert.equal(code, 0);
  for (const r of RULES) assert.ok(out.includes(`${r.id}: `) && out.includes(`[${r.article}]`), r.id);
});
