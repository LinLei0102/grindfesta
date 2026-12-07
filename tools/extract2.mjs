
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const files = [];
function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === "node_modules" || e.name === "dist" || e.name === ".git") continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.(ts|svelte)$/.test(e.name)) files.push(p);
  }
}
walk(path.join(ROOT, "src"));

const BT = String.fromCharCode(96);
function scanLiterals(src) {
  let i = 0, line = 1, n = src.length;
  const marks = [];
  while (i < n) {
    const c = src[i];
    if (c === "\n") { line++; i++; continue; }
    if (c === "/" && src[i + 1] === "/") { while (i < n && src[i] !== "\n") i++; continue; }
    if (c === "/" && src[i + 1] === "*") { i += 2; while (i < n && !(src[i] === "*" && src[i + 1] === "/")) { if (src[i] === "\n") line++; i++; } i += 2; continue; }
    if (c === "/") {
      const prev = src.slice(Math.max(0, i - 1), i);
      if (/[=(,:!&|?+\[\]{};]/.test(prev) || /^\s*$/.test(src.slice(src.lastIndexOf("\n", i) + 1, i))) {
        // possible regex literal - skip to matching slash on same line
        let j = i + 1, closed = false;
        while (j < n && src[j] !== "\n") { if (src[j] === "\\") { j += 2; continue; } if (src[j] === "/") { closed = true; break; } j++; }
        if (closed) { i = j + 1; continue; }
      }
    }
    if (c === '"' || c === "'" || c === BT) {
      const quote = c, startLine = line, start = i; i++;
      let text = "";
      let closedQuote = false;
      while (i < n) {
        if (src[i] === "\\") { text += src[i] + (src[i + 1] ?? ""); i += 2; continue; }
        if (quote === BT && src[i] === "$D" && src[i + 1] === "{") {
          let depth = 1; i += 2;
          while (i < n && depth > 0) { if (src[i] === "{") depth++; else if (src[i] === "}") depth--; if (src[i] === "\n") line++; i++; }
          text += "$PH}"; continue;
        }
        if (src[i] === quote) { closedQuote = true; break; }
        if (src[i] === "\n" && quote !== BT) break;
        if (src[i] === "\n") line++;
        text += src[i]; i++;
      }
      if (closedQuote) { i++; marks.push({ start, end: i, text, line: startLine }); }
      continue;
    }
    i++;
  }
  return marks;
}

const TS_KEEP = /[A-Za-z]/;
function isDisplayText(s) {
  if (!s) return false;
  const t = s.trim();
  if (t.length < 2 || t.length > 400) return false;
  if (t.includes("\n")) return false;
  if (!TS_KEEP.test(t)) return false;
  if (/^(https?:|\/|\.\/|\.\.\/|#)/.test(t)) return false;
  if (/^[a-z0-9_.\-\/]+$/.test(t)) return false;
  if (/^[A-Za-z0-9_-]+\((?:[^()]*)\)$/.test(t)) return false;
  if (/[;{}]|=>|\(\)/.test(t)) return false;
  if (/\b(function|const|let|return|import|export)\b/.test(t)) return false;
  if (/(rgb\(|var\(--|px\b|rem\b|rgba\(|linear-gradient|display:|opacity|animation:|transition:|grid-|flex)/i.test(t) && !/^[A-Z]/.test(t)) return false;
  if (/^[0-9a-f]{3,8}$/i.test(t)) return false;
  if (/^[\d\s.,:%-]+$/.test(t)) return false;
  return true;
}

const perFile = new Map();
for (const file of files) {
  const rel = path.relative(ROOT, file).replace(/\\/g, "/");
  const src = fs.readFileSync(file, "utf8");
  const marks = scanLiterals(src);
  const set = new Set();
  const isSvelte = file.endsWith(".svelte");
  for (const m of marks) {
    if (!isDisplayText(m.text)) continue;
    const before = src.slice(Math.max(0, m.start - 12), m.start);
    if (isSvelte && /(class|style)\s*=\s*["']?$/.test(before)) continue;
    set.add(m.text.trim().replace(/\s+/g, " "));
  }
  if (isSvelte) {
    const lines = src.split("\n");
    let inStyle = false, inScript = false;
    for (const line of lines) {
      if (/<style/.test(line)) inStyle = true;
      if (/<\/style>/.test(line)) { inStyle = false; continue; }
      if (/<script/.test(line)) inScript = true;
      if (/<\/script>/.test(line)) { inScript = false; continue; }
      if (inStyle || inScript) continue;
      const stripped = line.replace(/<[^>]*>/g, "\u0001");
      for (const part of stripped.split("\u0001")) {
        const p = part.trim();
        if (!p || !/[A-Za-z]/.test(p)) continue;
        if (/[{}]|=>|\$/.test(p)) continue;
        set.add(p.replace(/\s+/g, " "));
      }
    }
  }
  if (set.size) perFile.set(rel, [...set].sort());
}

fs.mkdirSync("i18n-work/en", { recursive: true });
let total = 0, chars = 0;
const summary = [];
for (const [rel, list] of perFile) {
  const name = rel.replace(/^src\//, "").replace(/\//g, "__").replace(/\.(ts|svelte)$/, "") + ".json";
  fs.writeFileSync(path.join("i18n-work/en", name), JSON.stringify(list, null, 1), "utf8");
  total += list.length; chars += list.reduce((s, x) => s + x.length, 0);
  summary.push({ file: rel, out: "i18n-work/en/" + name, strings: list.length, chars: list.reduce((s, x) => s + x.length, 0) });
}
summary.sort((a, b) => b.chars - a.chars);
fs.writeFileSync("i18n-work/summary.json", JSON.stringify(summary, null, 1), "utf8");
console.log(JSON.stringify({ files: summary.length, totalStrings: total, totalChars: chars }, null, 1));
console.log(summary.slice(0, 45).map((s) => s.chars + "ch " + s.strings + "str " + s.file).join("\n"));
