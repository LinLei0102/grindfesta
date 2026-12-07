
import fs from "node:fs";
import path from "node:path";

const known = new Set();
for (const file of fs.readdirSync("i18n-work/zh").filter((f) => f.endsWith(".json"))) {
  const data = JSON.parse(fs.readFileSync(path.join("i18n-work/zh", file), "utf8"));
  for (const key of Object.keys(data)) known.add(key);
}

const found = [];
function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith(".ts")) {
      const src = fs.readFileSync(p, "utf8");
      for (const m of src.matchAll(/"((?:[^"\\]|\\.){12,400})"/g)) {
        const text = m[1];
        if (!/[A-Za-z]/.test(text)) continue;
        if (!/\s/.test(text)) continue;
        if (known.has(text)) continue;
        // heuristic: looks like prose, not code/paths/classes
        const words = text.split(/\s+/);
        const alphaWords = words.filter((w) => /^[A-Za-z][A-Za-z'’,.!?;:—-]*$/.test(w)).length;
        if (alphaWords / words.length < 0.6) continue;
        if (/^(?:[a-z0-9:_-]+ )*[a-z0-9:_-]+$/.test(text) && !/[.,!?]/.test(text)) continue;
        found.push({ file: path.relative(".", p).replace(/\\/g, "/"), text });
      }
    }
  }
}
walk("src");
fs.writeFileSync("i18n-work/prose-gaps.json", JSON.stringify(found, null, 1), "utf8");
console.log(JSON.stringify({ gaps: found.length, sample: found.slice(0, 30).map((f) => f.file.split("/").pop() + " | " + f.text.slice(0, 90)) }, null, 1));
