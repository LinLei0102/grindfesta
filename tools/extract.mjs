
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

const out = [];
function push(file, line, kind, text) {
  out.push({ file: path.relative(ROOT, file).replace(/\\/g, "/"), line, kind, text });
}

function scanLiterals(src) {
  let i = 0, line = 1;
  const n = src.length;
  const marks = [];
  const BT = String.fromCharCode(96);
  while (i < n) {
    const c = src[i];
    if (c === "\n") { line++; i++; continue; }
    if (c === "/" && src[i + 1] === "/") { while (i < n && src[i] !== "\n") i++; continue; }
    if (c === "/" && src[i + 1] === "*") { i += 2; while (i < n && !(src[i] === "*" && src[i + 1] === "/")) { if (src[i] === "\n") line++; i++; } i += 2; continue; }
    if (c === '"' || c === "'" || c === BT) {
      const quote = c; const startLine = line; const start = i; i++;
      let text = ""; let hasSubst = false;
      while (i < n && src[i] !== quote) {
        if (src[i] === "\\") { text += src[i] + (src[i+1] ?? ""); i += 2; continue; }
        if (quote === BT && src[i] === "$D" && src[i+1] === "{") { hasSubst = true; let depth = 1; i += 2; while (i < n && depth > 0) { if (src[i] === "{") depth++; else if (src[i] === "}") depth--; if (src[i] === "\n") line++; i++; } text += "<SUBST>"; continue; }
        if (src[i] === "\n") line++;
        text += src[i]; i++;
      }
      i++;
      marks.push({ start, end: i, quote, text, line: startLine, hasSubst });
      continue;
    }
    i++;
  }
  return marks;
}

function isDisplayLike(s) {
  if (s.length < 2) return false;
  if (!/[A-Za-z]/.test(s)) return false;
  if (/^(https?:|\/|\.\/|\.\.\/)/.test(s)) return false;
  if (/^[a-z0-9_.\-\/]+$/.test(s)) return false;
  return true;
}

for (const file of files) {
  const src = fs.readFileSync(file, "utf8");
  const ext = path.extname(file);
  const marks = scanLiterals(src);
  const lines = src.split("\n");
  if (ext === ".svelte") {
    for (const m of marks) {
      if (!isDisplayLike(m.text)) continue;
      const before = src.slice(Math.max(0, m.start - 90), m.start);
      if (/class\s*=\s*["']?$/.test(before)) continue;
      if (/style\s*=\s*["']?$/.test(before)) continue;
      const attr = /(title|aria-label|placeholder|alt)\s*=\s*["']?\s*$/.test(before);
      push(file, m.line, attr ? "attr" : "svelte-literal", m.text);
    }
    lines.forEach((l, idx) => {
      const stripped = l.replace(/<[^>]*>/g, "\u0001");
      const parts = stripped.split("\u0001").map((s) => s.trim()).filter(Boolean);
      for (const p of parts) {
        if (/^[{}:;]/.test(p)) continue;
        if (!/[A-Za-z]/.test(p)) continue;
        if (/[$=>]|;|^\}|\)$/.test(p)) continue;
        push(file, idx + 1, "markup-text", p);
      }
    });
    continue;
  }
  for (const m of marks) {
    if (!isDisplayLike(m.text)) continue;
    const lineText = lines[m.line - 1] ?? "";
    const head = lineText.slice(0, Math.max(0, lineText.indexOf(m.text.slice(0, 10)))).trimEnd();
    let kind = "literal";
    if (/(title|flavourText|description|text|name|explanation|label)\s*:\s*$/.test(head)) kind = "field";
    else if (/(addLog|withLogEntry)\(\s*$/.test(head)) kind = "log";
    push(file, m.line, kind, m.text);
  }
}

const byText = new Map();
for (const e of out) {
  if (!byText.has(e.text)) byText.set(e.text, { text: e.text, kinds: new Set(), files: new Set(), count: 0 });
  const v = byText.get(e.text);
  v.count++; v.kinds.add(e.kind); v.files.add(e.file.split("/").slice(0, 3).join("/"));
}
const unique = [...byText.values()].map((v) => ({ text: v.text, count: v.count, kinds: [...v.kinds], files: [...v.files].slice(0, 3), len: v.text.length }));
unique.sort((a, b) => b.len - a.len);

fs.mkdirSync("i18n-work", { recursive: true });
fs.writeFileSync("i18n-work/candidates.json", JSON.stringify(unique, null, 1), "utf8");
fs.writeFileSync("i18n-work/raw.json", JSON.stringify(out, null, 1), "utf8");

const totalChars = unique.reduce((s, u) => s + u.len, 0);
const byKind = {};
for (const u of unique) for (const k of u.kinds) byKind[k] = (byKind[k] || 0) + 1;
const cats = { short: 0, medium: 0, long: 0 };
for (const u of unique) { if (u.len < 20) cats.short++; else if (u.len < 80) cats.medium++; else cats.long++; }
console.log(JSON.stringify({ files: files.length, occurrences: out.length, unique: unique.length, totalChars, byKind, cats }, null, 1));
