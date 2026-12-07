
import fs from "node:fs";
import path from "node:path";

const known = new Set();
for (const file of fs.readdirSync("i18n-work/zh").filter((f) => f.endsWith(".json"))) {
  const data = JSON.parse(fs.readFileSync(path.join("i18n-work/zh", file), "utf8"));
  for (const key of Object.keys(data)) known.add(key);
}

const CLASS_TOKEN = /^(?:[-a-z0-9:_]+ )*[-a-z0-9:_]+$/;
const CLASSY = /(col-span|grid-cols|minmax|glass_|glass |text-|px-|py-|mt-|mb-|gap-|flex|items-|justify-|absolute|relative|overflow|pointer-events|truncate|whitespace|underline|svelte-|font-|leading-|tracking-|rounded|border|shadow|z-\d|w-|h-|min-|max-|place-|block |inline |select-|bg-|opacity|transform|transition)/;

function isNoise(text) {
  if (CLASS_TOKEN.test(text)) return true;
  if (CLASSY.test(text) && !/[.!?]$/.test(text) && text.split(" ").length <= 8) return true;
  if (/^[\w.\-\/]+,[\w.\-\/,]+$/.test(text)) return true;
  if (text.startsWith(".") && text.split(" ").length <= 3) return true;
  return false;
}

const missing = [];
for (const file of fs.readdirSync("i18n-work/en3")) {
  const list = JSON.parse(fs.readFileSync(path.join("i18n-work/en3", file), "utf8"));
  for (const text of list) {
    if (known.has(text)) continue;
    if (isNoise(text)) continue;
    missing.push({ file, text });
  }
}
fs.writeFileSync("i18n-work/missing.json", JSON.stringify(missing, null, 1), "utf8");
console.log(JSON.stringify({
  known: known.size,
  missing: missing.length,
  byFile: [...new Set(missing.map((m) => m.file))].map((f) => f + ":" + missing.filter((m) => m.file === f).length),
  samples: missing.slice(0, 25).map((m) => m.text.slice(0, 100)),
}, null, 1));
