
import fs from "node:fs";
import path from "node:path";

// 1. every t("...") literal in src must exist in the generated dictionary
const dict = fs.readFileSync("src/i18n/zh.ts", "utf8");
const dictKeys = new Set([...dict.matchAll(/^  ("(?:[^"\\]|\\.)*"): /gm)].map((m) => JSON.parse(m[1])));

function walk(dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(p, acc);
    else if (/\.(svelte|ts)$/.test(entry.name)) acc.push(p);
  }
  return acc;
}
const files = walk("src");

const missing = [];
const used = new Set();
for (const file of files) {
  if (file.includes(path.join("src", "i18n"))) continue;
  const src = fs.readFileSync(file, "utf8");
  for (const m of src.matchAll(/\bt\(\s*("(?:[^"\\]|\\.)*")/g)) {
    const key = JSON.parse(m[1]);
    used.add(key);
    if (!dictKeys.has(key)) missing.push({ file: path.relative(".", file), key });
  }
}

// 2. dictionary keys that were never referenced by t() anywhere (data-level keys are looked up
//    indirectly through resolveActionText/tr so they are expected to be "unused" here)
const referenced = new Set();
for (const file of files) {
  const src = fs.readFileSync(file, "utf8");
  for (const m of src.matchAll(/\b(?:t|tr)\(\s*("(?:[^"\\]|\\.)*")/g)) referenced.add(JSON.parse(m[1]));
}

console.log(JSON.stringify({
  dictKeys: dictKeys.size,
  tCalls: used.size,
  missingInDict: missing.slice(0, 40),
  missingCount: missing.length,
}, null, 1));
