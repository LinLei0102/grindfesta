
import fs from "node:fs";
const src = fs.readFileSync("src/i18n/zh.ts", "utf8");
const entries = [...src.matchAll(/^  ("(?:[^"\\]|\\.)*"): ("(?:[^"\\]|\\.)*"),$/gm)].map((m) => [JSON.parse(m[1]), JSON.parse(m[2])]);
const allow = /^(Grindfesta|Zenny|Gald|Aurexite|ID|MAX|EN|NAWS|Eternia|Arcadia|Marco|Anna|Johnny|Naoto|Ewai|Rapid)$/i;
const flagged = [];
for (const [en, zh] of entries) {
  const words = zh.match(/[A-Za-z][A-Za-z']{2,}/g) ?? [];
  const bad = words.filter((w) => !allow.test(w));
  if (bad.length) flagged.push({ en, zh, bad: [...new Set(bad)] });
}
console.log(JSON.stringify({ entries: entries.length, flagged: flagged.length, sample: flagged.slice(0, 40) }, null, 1));
