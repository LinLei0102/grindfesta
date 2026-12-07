
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import puppeteer from "puppeteer-core";

const ROOT = path.resolve("dist");
const PORT = 4193;
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url ?? "/").split("?")[0]).replace(/^\/grindfesta/, "") || "/";
  let file = path.join(ROOT, urlPath === "/" ? "index.html" : urlPath);
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(ROOT, "index.html");
  res.writeHead(200, { "content-type": MIME[path.extname(file)] ?? "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(PORT, "127.0.0.1", r));

const base = JSON.parse(fs.readFileSync("i18n-work/save-endgame.json", "utf8"));
const map = JSON.parse(fs.readFileSync("i18n-work/sublocations.json", "utf8"));

const browser = await puppeteer.launch({
  executablePath: "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  headless: "new",
  args: ["--no-sandbox", "--disable-gpu", "--window-size=1500,950"],
});
const page = await browser.newPage();
await page.setViewport({ width: 1500, height: 950 });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));

const save = JSON.parse(JSON.stringify(base));
save.run.inventory = {};
save.run.currentEnergy = 100;
save.run.maxEnergy = 100;
save.run.energyDecayRate = 0.0001;

await page.evaluateOnNewDocument((raw) => {
  try {
    localStorage.setItem("save_0", raw);
    localStorage.setItem("grindfesta.language", "zh");
    localStorage.setItem("grindfesta.i18nDebug", "1");
    localStorage.setItem("grindfesta.i18nDebugSeen", "");
  } catch (e) {}
}, JSON.stringify(save));

await page.goto("http://127.0.0.1:" + PORT + "/grindfesta/", { waitUntil: "domcontentloaded" });
await new Promise((r) => setTimeout(r, 2000));

const targets = [];
for (const [locationKey, subs] of Object.entries(map.sublocations)) {
  for (const sub of Object.values(subs)) targets.push({ location: map.locations[locationKey], sub });
}

const allMisses = new Set();
const visited = [];
const started = Date.now();
let targetIndex = 0;

while (Date.now() - started < 150000 && targetIndex < targets.length) {
  const target = targets[targetIndex++];
  visited.push(target.sub);
  // jump to the location by patching localStorage save then reloading
  await page.evaluate((loc, sub) => {
    const raw = localStorage.getItem("save_0");
    const save = JSON.parse(raw);
    save.run.location = loc;
    save.run.subLocation = sub;
    save.run.currentEnergy = 100;
    localStorage.setItem("save_0", JSON.stringify(save));
  }, target.location, target.sub);
  await page.reload({ waitUntil: "domcontentloaded" });
  await new Promise((r) => setTimeout(r, 900));

  for (let round = 0; round < 6; round++) {
    // click a play button on any action card
    const clicked = await page.evaluate(() => {
      const cards = Array.from(document.querySelectorAll(".action_card"));
      if (!cards.length) return 0;
      const card = cards[Math.floor(Math.random() * cards.length)];
      const buttons = card.querySelectorAll("button");
      const play = buttons[1] ?? buttons[0];
      if (!play || play.disabled) return 0;
      play.click();
      return 1;
    });
    await new Promise((r) => setTimeout(r, 700));
    const misses = await page.evaluate(() => Array.from(window.__i18nMissing ?? []));
    for (const m of misses) allMisses.add(m);
    if (!clicked) break;
  }
}

const list = [...allMisses].filter((m) => /[A-Za-z]{2,}/.test(m));
fs.writeFileSync("i18n-work/miss-play.json", JSON.stringify({ views: visited.length, misses: list }, null, 1), "utf8");
console.log(JSON.stringify({ views: visited.length, uniqueMisses: list.length, sample: list.slice(0, 50), errors: errors.slice(0, 5) }, null, 1));

await browser.close();
server.close();
