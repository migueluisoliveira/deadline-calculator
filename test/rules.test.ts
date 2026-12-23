import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { RULES, type Source } from "../src/rules.ts";

const law: Record<string, { text: string }> = JSON.parse(readFileSync(new URL("../law/articles.json", import.meta.url), "utf8")).articles;

/** "CPC 245(3)" and "DL 269/98, annex art. 12(1)" without the paragraph: the key in law/articles.json. */
const key = (article: string) => article.replace(/\(.*$/, "");

/** The words of a quoted number, so a rule can't say 30 where its article says 20. */
const NUMBER: Record<string, string> = {
  "1 months": "um mês", "3 months": "três meses", "6 months": "seis meses", "1 years": "um ano", "3 years": "três anos",
  "5 years": "cinco anos", "20 years": "vinte anos",
};

test("every quote is in the saved text of its article, word for word", () => {
  for (const rule of RULES) {
    const sources: Source[] = [rule, ...rule.questions, ...rule.extras, ...(rule.second ? [rule.second] : [])];
    for (const s of sources) {
      const text = law[key(s.article)]?.text;
      assert.ok(text, `${rule.id}: ${s.article} isn't in law/articles.json`);
      assert.ok(s.quote.length > 15 && text.includes(s.quote), `${rule.id}: ${s.article} doesn't say "${s.quote}"`);
    }
  }
});

test("the length of every rule stands in its own quote", () => {
  const allowed: Record<string, string[]> = { "defect-goods": ["trinta dias"], "defect-building": ["de um e de cinco anos"] };
  for (const rule of RULES) {
    const { n, unit } = rule.length;
    const words = allowed[rule.id] ?? [unit === "days" ? `${n} dias` : NUMBER[`${n} ${unit}`]!];
    assert.ok(words.some((w) => rule.quote.toLowerCase().includes(w)), `${rule.id}: ${n} ${unit}`);
  }
});

test("the two periods for buildings aren't swapped: 1 year after finding out, 5 after delivery", () => {
  const rule = RULES.find((r) => r.id === "defect-building")!;
  assert.deepEqual([rule.length.n, rule.second!.length.n], [1, 5]);
});

test("a rule that's disputed says why", () => {
  for (const r of RULES) assert.equal(r.way === "go-to-court-disputed", r.whyDisputed !== undefined, r.id);
});

test("the articles behind the counting itself say what the code takes from them", () => {
  const says: [string, string][] = [
    ["CC 279", "Na contagem de qualquer prazo não se inclui o dia"],
    ["CC 279", "se no último mês não existir dia correspondente, o prazo finda no último dia desse mês"],
    ["CC 279", "O prazo que termine em domingo ou dia feriado transfere-se para o primeiro dia útil"],
    ["CC 296", "são aplicáveis, na falta de disposição especial em contrário, aos prazos e termos fixados por lei"],
    ["CPC 138", "suspendendo-se, no entanto, durante as férias judiciais"],
    ["CPC 138", "transfere-se o seu termo para o 1.º dia útil seguinte"],
    ["CPC 142", "os dois prazos contam-se como um só"],
    ["CPTA 58", "quando os prazos terminarem em férias judiciais ou em dia em que os tribunais estiverem encerrados, para o 1.º dia útil seguinte"],
    ["Lei 62/2013, art. 28", "de 22 de dezembro a 3 de janeiro, do domingo de Ramos à segunda-feira de Páscoa e de 16 de julho a 31 de agosto"],
    ["CT 234", "1 de janeiro, de Sexta-Feira Santa, de Domingo de Páscoa, 25 de abril, 1 de maio, de Corpo de Deus, 10 de junho, 15 de agosto, 5 de outubro, 1 de novembro, 1, 8 e 25 de dezembro"],
    ["CPC 139", "dentro dos três primeiros dias úteis subsequentes ao termo do prazo"],
    ["CPP 107-A", "dentro dos três primeiros dias úteis subsequentes ao termo do prazo"],
    ["CPC 248", "presumindo-se esta feita no terceiro dia posterior ao do seu envio"],
    ["DL 269/98, art. 4", "são aplicáveis as regras do Código de Processo Civil, sem qualquer dilação"],
  ];
  for (const [article, words] of says) assert.ok(law[article]!.text.includes(words), `${article}: ${words}`);
});
