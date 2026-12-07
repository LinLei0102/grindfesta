
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import puppeteer from "puppeteer-core";

const ROOT = path.resolve("dist");
const PORT = Number(process.env.PORT ?? 4179);
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".json": "application/json" };

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url ?? "/").split("?")[0]);
  const relative = urlPath.replace(/^\/grindfesta/, "") || "/";
  let file = path.join(ROOT, relative === "/" ? "index.html" : relative);
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(ROOT, "index.html");
  res.writeHead(200, { "content-type": MIME[path.extname(file)] ?? "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});
await new Promise((resolve) => server.listen(PORT, "127.0.0.1", resolve));

const saveFile = process.env.SAVE_FILE;
const LANGUAGE = process.env.LANG_CODE ?? "zh";
const TRY_END_RUN = process.env.TRY_END_RUN === "1";
const seed = saveFile && fs.existsSync(saveFile) ? fs.readFileSync(saveFile, "utf8") : null;

const browser = await puppeteer.launch({
  executablePath: "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  headless: "new",
  args: ["--no-sandbox", "--disable-gpu", "--window-size=1600,1000"],
});
const page = await browser.newPage();
await page.setViewport({ width: 1600, height: 1000 });
const consoleErrors = [];
page.on("pageerror", (err) => consoleErrors.push(String(err)));
page.on("console", (msg) => { if (msg.type() === "error") consoleErrors.push(msg.text()); });

await page.evaluateOnNewDocument(
  (raw, lang) => {
    try {
      if (raw) localStorage.setItem("save_0", raw);
      localStorage.setItem("grindfesta.language", lang);
    } catch (error) {}
  },
  seed,
  LANGUAGE,
);

const latin = /[A-Za-z]{2,}/;
const ALLOW = [/^Grindfesta/, /^MAX$/, /^EN$/, /^\d/, /^x\d/, /^https?:/, /Zenny/, /^\.\.\./, /Shift/];
function suspicious(text) {
  const trimmed = text.replace(/\s+/g, " ").trim();
  if (!trimmed || trimmed.length < 2) return null;
  if (!latin.test(trimmed)) return null;
  if (ALLOW.some((re) => re.test(trimmed))) return null;
  return trimmed;
}

async function collectSnapshot(label) {
  const data = await page.evaluate(() => {
    const out = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const parent = node.parentElement;
      if (!parent) continue;
      const tag = parent.tagName.toLowerCase();
      if (tag === "script" || tag === "style" || tag === "svg" || tag === "title") continue;
      const style = getComputedStyle(parent);
      if (style.display === "none" || style.visibility === "hidden") continue;
      const text = node.textContent ?? "";
      if (text.trim()) out.push({ kind: "text", text: text.trim(), tag, html: parent.outerHTML.slice(0, 200) });
    }
    for (const el of document.querySelectorAll("[title], [aria-label], [placeholder]")) {
      for (const attr of ["title", "aria-label", "placeholder"]) {
        const value = el.getAttribute(attr);
        if (value && value.trim()) out.push({ kind: attr, text: value.trim(), tag: el.tagName.toLowerCase() });
      }
    }
    return out;
  });
  const bad = [];
  const seen = new Set();
  for (const item of data) {
    const hit = suspicious(item.text);
    if (!hit) continue;
    const key = item.kind + "|" + hit;
    if (seen.has(key)) continue;
    seen.add(key);
    bad.push({ ...item, text: hit });
  }
  return { label, total: data.length, suspicious: bad };
}

const snapshots = [];
await page.goto("http://127.0.0.1:" + PORT + "/grindfesta/", { waitUntil: "networkidle2" });
await new Promise((r) => setTimeout(r, 2500));
snapshots.push(await collectSnapshot("main"));
fs.writeFileSync("i18n-work/dom-main-" + LANGUAGE + ".txt", await page.evaluate(() => document.body.innerText), "utf8");
await page.screenshot({ path: "i18n-work/screenshot-" + LANGUAGE + ".png" });

try {
  await page.click("button.settings_trigger");
  await new Promise((r) => setTimeout(r, 600));
  snapshots.push(await collectSnapshot("settings"));
  await page.keyboard.press("Escape");
} catch (error) {
  consoleErrors.push("settings-click-failed: " + error.message);
}

if (TRY_END_RUN) {
  await page.evaluate(() => {
    const card = document.querySelector(".action_card");
    const buttons = card ? card.querySelectorAll("button") : [];
    (buttons[1] ?? buttons[0])?.click();
  });
  let reached = false;
  for (let i = 0; i < 120 && !reached; i++) {
    await new Promise((r) => setTimeout(r, 1000));
    reached = await page.evaluate(() => Boolean(document.querySelector('[data-testid="start-next-loop"]')));
  }
  snapshots.push(await collectSnapshot("endrun-" + (reached ? "reached" : "timeout")));
  if (reached) {
    try {
      await page.click('[data-testid="setup-retracing"]');
      await new Promise((r) => setTimeout(r, 1500));
      snapshots.push(await collectSnapshot("retracing"));
      fs.writeFileSync("i18n-work/dom-retracing-" + LANGUAGE + ".txt", await page.evaluate(() => document.body.innerText), "utf8");
      await page.screenshot({ path: "i18n-work/screenshot-retracing-" + LANGUAGE + ".png" });
    } catch (error) {
      consoleErrors.push("retracing-open-failed: " + error.message);
    }
  }
  fs.writeFileSync("i18n-work/dom-endrun-" + LANGUAGE + ".txt", await page.evaluate(() => document.body.innerText), "utf8");
  await page.screenshot({ path: "i18n-work/screenshot-endrun-" + LANGUAGE + ".png" });
}

const summary = snapshots.map((s) => ({ label: s.label, scanned: s.total, suspicious: s.suspicious.length }));
const allBad = [];
for (const s of snapshots) for (const b of s.suspicious) allBad.push({ view: s.label, ...b });
fs.writeFileSync("i18n-work/scan-result.json", JSON.stringify({ summary, allBad, consoleErrors }, null, 1), "utf8");
console.log(JSON.stringify({ summary, sampleSuspicious: allBad.slice(0, 40), consoleErrors: consoleErrors.slice(0, 10) }, null, 1));

await browser.close();
server.close();
