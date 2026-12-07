import fs from "node:fs";
import path from "node:path";

const dict = new Set();
for (const f of fs.readdirSync("i18n-work/zh").filter((x) => x.endsWith(".json"))) {
  for (const k of Object.keys(JSON.parse(fs.readFileSync(path.join("i18n-work/zh", f), "utf8")))) dict.add(k);
}

const files = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith(".ts")) files.push(p);
  }
})("src/gameData");

const real = [];
const spacing = [];
let total = 0;
for (const file of files) {
  const text = fs.readFileSync(file, "utf8");
  const re = /"((?:[^"\\\n]|\\.){2,400})"|'((?:[^'\\\n]|\\.){2,400})'/g;
  let m;
  while ((m = re.exec(text))) {
    const raw = (m[1] ?? m[2] ?? "").replace(/\\n/g, " ");
    if (!/[A-Za-z]{2,}/.test(raw)) continue;
    if (!raw.includes(" ")) continue;
    if (/^\s*$/.test(raw)) continue;
    total++;
    if (dict.has(raw)) continue;
    const norm = raw.trim().replace(/\s+/g, " ");
    if (dict.has(norm)) { spacing.push({ file: path.basename(file), raw }); continue; }
    real.push({ file: path.basename(file), raw });
  }
}
console.log(JSON.stringify({
  total,
  spacingOnly: spacing.length,
  spacingSamples: spacing.slice(0, 8).map((s) => JSON.stringify(s.raw).slice(0, 90)),
  realMissing: real.length,
  realSamples: real.slice(0, 25).map((r) => r.file + " | " + r.raw.slice(0, 90)),
}, null, 1));
