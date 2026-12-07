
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
      const lineStart = src.lastIndexOf("\n", i) + 1;
      const prev = src.slice(lineStart, i).trim();
      if (prev === "" || /[=(,:!&|?+\[\]{};\-*%<>]$/.test(prev)) {
        let j = i + 1, closed = false;
        while (j < n && src[j] !== "\n") { if (src[j] === "\\") { j += 2; continue; } if (src[j] === "/") { closed = true; break; } j++; }
        if (closed) { i = j + 1; continue; }
      }
    }
    if (c === '"' || c === "'" || c === BT) {
      const quote = c, startLine = line, start = i; i++;
      let text = "";
      let placeholders = 0;
      let closedQuote = false;
      while (i < n) {
        if (src[i] === "\\") { text += src[i] + (src[i + 1] ?? ""); i += 2; continue; }
        if (quote === BT && src[i] === "$D" && src[i + 1] === "{") {
          let depth = 1; i += 2;
          while (i < n && depth > 0) { if (src[i] === "{") depth++; else if (src[i] === "}") depth--; if (src[i] === "\n") line++; i++; }
          text += "{__" + placeholders + "__}";
          placeholders++;
          continue;
        }
        if (src[i] === quote) { closedQuote = true; break; }
        if (src[i] === "\n" && quote !== BT) break;
        if (src[i] === "\n") line++;
        text += src[i]; i++;
      }
      if (closedQuote) { i++; marks.push({ start, end: i, text, line: startLine, placeholders }); }
    }
    i++;
  }
  return marks;
}

function isDisplayText(t) {
  if (!t) return false;
  if (t.length < 2 || t.length > 600) return false;
  if (t.includes("\n")) return false;
  if (!/[A-Za-z]{2,}/.test(t)) return false;
  if (/^(https?:|\/|\.\/|\.\.\/|#)/.test(t)) return false;
  if (/^[a-z0-9_.\-\/]+$/.test(t)) return false;
  if (/[{}]/.test(t.replace(/\{__\d+__\}/g, ""))) return false;
  if (/=>|\(\)|\bfunction\b|\bconst\b|\breturn\b/.test(t)) return false;
  if (/(rgb\(|var\(--|linear-gradient|display:|opacity:|animation:|transition:|grid-template)/i.test(t)) return false;
  return true;
}

const perFile = new Map();
for (const file of files) {
  const rel = path.relative(ROOT, file).replace(/\\/g, "/");
  if (rel.startsWith("src/i18n")) continue;
  const src = fs.readFileSync(file, "utf8");
  const set = new Set();
  for (const m of scanLiterals(src)) {
    if (!isDisplayText(m.text)) continue;
    set.add(m.text.replace(/\s+/g, " ").trim());
  }
  if (set.size) perFile.set(rel, [...set].sort());
}

fs.mkdirSync("i18n-work/en3", { recursive: true });
for (const old of fs.readdirSync("i18n-work/en3")) fs.unlinkSync(path.join("i18n-work/en3", old));
let total = 0;
for (const [rel, list] of perFile) {
  const name = rel.replace(/^src\//, "").replace(/\//g, "__").replace(/\.(ts|svelte)$/, "") + ".json";
  fs.writeFileSync(path.join("i18n-work/en3", name), JSON.stringify(list, null, 1), "utf8");
  total += list.length;
}
console.log(JSON.stringify({ files: perFile.size, total }, null, 1));
