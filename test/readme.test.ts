import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { RULES } from "../src/rules.ts";

const path = (p: string) => fileURLToPath(new URL("../" + p, import.meta.url));
const readme = readFileSync(path("README.md"), "utf8");

test("the README shows what the tool really prints", () => {
  const blocks = [...readme.matchAll(/```console\n\$ deadline-calculator (.*)\n([\s\S]*?)```/g)];
  assert.equal(blocks.length, 2);
  for (const [, args, shown] of blocks) {
    const r = spawnSync(process.execPath, [path("src/cli.ts"), ...args!.split(" ")], { encoding: "utf8" });
    assert.equal(r.stdout, shown);
  }
});

test("the README names every rule, and its links lead somewhere", () => {
  for (const r of RULES) assert.ok(readme.includes(`\`${r.id}\``), r.id);
  for (const [, link] of readme.matchAll(/\]\(((?!https?:)[^)]+)\)/g)) assert.ok(existsSync(path(link!)), link);
});
