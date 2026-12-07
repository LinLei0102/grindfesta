
import fs from "node:fs";
import path from "node:path";

function walk(dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(p, acc);
    else if (entry.name.endsWith(".svelte")) acc.push(p);
  }
  return acc;
}

const findings = [];
for (const file of walk("src")) {
  let src = fs.readFileSync(file, "utf8");
  const kept = src.replace(/<script[\s\S]*?<\/script>/g, "\n").replace(/<style[\s\S]*?<\/style>/g, "\n");
  const noTags = kept.replace(/<[^>]*>/g, "\n");
  const parts = noTags.split(/\{[^{}]*\}/);
  for (const part of parts) {
    const text = part.replace(/&[a-z]+;/g, " ").replace(/\s+/g, " ").trim();
    if (!/[A-Za-z]{2,}/.test(text)) continue;
    findings.push({ file: path.relative(".", file).replace(/\\/g, "/"), text: text.slice(0, 80) });
  }
}
console.log(JSON.stringify({ count: findings.length, findings }, null, 1));
