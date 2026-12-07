
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import puppeteer from "puppeteer-core";

const ROOT = path.resolve("dist");
const PORT = 4191;
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url ?? "/").split("?")[0]).replace(/^\/grindfesta/, "") || "/";
  let file = path.join(ROOT, urlPath === "/" ? "index.html" : urlPath);
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(ROOT, "index.html");
  res.writeHead(200, { "content-type": MIME[path.extname(file)] ?? "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(PORT, "127.0.0.1", r));

const save = JSON.parse(fs.readFileSync("i18n-work/save-endgame.json", "utf8"));
save.run.logEntries.push({ ts: 999, text: "ZZZ english probe sentence" });

const browser = await puppeteer.launch({
  executablePath: "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  headless: "new",
  args: ["--no-sandbox", "--disable-gpu"],
});
const page = await browser.newPage();
await page.setViewport({ width: 1400, height: 900 });
await page.evaluateOnNewDocument((raw) => {
  try {
    localStorage.setItem("save_0", raw);
    localStorage.setItem("grindfesta.language", "zh");
    localStorage.setItem("grindfesta.i18nDebug", "1");
  } catch (e) {}
}, JSON.stringify(save));
await page.goto("http://127.0.0.1:" + PORT + "/grindfesta/", { waitUntil: "domcontentloaded" });
await new Promise((r) => setTimeout(r, 1800));
const probe = await page.evaluate(() => ({
  hasHook: Boolean(window.__i18nMissing),
  isSet: window.__i18nMissing instanceof Set,
  list: Array.from(window.__i18nMissing ?? []),
  bodyHasProbe: document.body.innerText.includes("ZZZ english probe sentence"),
}));
console.log(JSON.stringify(probe, null, 1));
await browser.close();
server.close();
