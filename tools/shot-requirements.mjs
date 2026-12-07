
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import puppeteer from "puppeteer-core";

const ROOT = path.resolve("dist");
const PORT = 4199;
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
save.run.location = "New Arcadia 641";
save.run.subLocation = "Southern main street — Department store — Tech store";
save.run.flags = { has_junk_wallet: "true", has_trendy_wallet: "true", has_handcrafted_wallet: "true" };
save.run.inventory = {
  narcadia641_zenny: { amount: 1, cooldown: 0 },
  small_battery: { amount: 10, cooldown: 0 },
  charged_battery: { amount: 10, cooldown: 0 },
  all_day_battery: { amount: 2, cooldown: 0 },
};

const browser = await puppeteer.launch({
  executablePath: "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  headless: "new",
  args: ["--no-sandbox", "--disable-gpu", "--window-size=1500,950"],
});
const page = await browser.newPage();
await page.setViewport({ width: 1500, height: 950 });
await page.evaluateOnNewDocument((raw) => {
  try {
    localStorage.setItem("save_0", raw);
    localStorage.setItem("grindfesta.language", "zh");
    localStorage.setItem("grindfesta.i18nDebug", "1");
  } catch (e) {}
}, JSON.stringify(save));
await page.goto("http://127.0.0.1:" + PORT + "/grindfesta/", { waitUntil: "networkidle2" });
await new Promise((r) => setTimeout(r, 2500));
const lines = (await page.evaluate(() => document.body.innerText)).split("\n").filter((l) => l.trim());
const misses = await page.evaluate(() => Array.from(window.__i18nMissing ?? []));
await page.screenshot({ path: "i18n-work/screenshot-requirements.png", clip: { x: 0, y: 0, width: 1425, height: 320 } });
console.log(JSON.stringify({ lines: lines.slice(14, 32), misses: misses.slice(0, 6) }, null, 1));
await browser.close();
server.close();
