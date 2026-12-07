
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import puppeteer from "puppeteer-core";

const ROOT = path.resolve("dist");
const PORT = 4189;
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png" };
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

async function visit(label, mutate) {
  const save = JSON.parse(JSON.stringify(base));
  if (mutate) mutate(save);
  await page.evaluateOnNewDocument(
    (raw) => {
      try {
        localStorage.setItem("save_0", raw);
        localStorage.setItem("grindfesta.language", "zh");
        localStorage.setItem("grindfesta.i18nDebug", "1");
      } catch (e) {}
    },
    JSON.stringify(save),
  );
  await page.goto("http://127.0.0.1:" + PORT + "/grindfesta/", { waitUntil: "domcontentloaded" });
  await new Promise((r) => setTimeout(r, 1200));
  const misses = await page.evaluate(() => {
    const raw = window.__i18nMissing;
    if (!raw) return [];
    return Array.from(raw);
  });
  return { label, misses };
}

const results = [];
const tasks = [];
for (const [locationKey, subs] of Object.entries(map.sublocations)) {
  const locationName = map.locations[locationKey];
  for (const sub of Object.values(subs)) {
    tasks.push({ label: locationKey + " / " + sub, location: locationName, sub });
  }
}

for (const task of tasks) {
  results.push(
    await visit(task.label, (save) => {
      save.run.location = task.location;
      save.run.subLocation = task.sub;
    }),
  );
}

// extra views
results.push(await visit("endrun", (save) => {
  save.run.currentEnergy = 0.05;
  save.run.energyDecayRate = 50;
}));
results.push(await visit("retracing", (save) => {
  save.run.mainViewRoute = "retracing";
}));
results.push(
  await visit("endrun-route-with-hints", (save) => {
    save.run.mainViewRoute = "endRun";
    save.global.reached_milestones = save.global.reached_milestones.slice(0, 3);
    save.run.milestoneEntries = save.run.milestoneEntries.slice(0, 3);
    save.global.loop = 6;
  }),
);

const misses = new Set();
for (const r of results) for (const m of r.misses) misses.add(m);
const list = [...misses].filter((m) => /[A-Za-z]{2,}/.test(m));
fs.writeFileSync("i18n-work/miss-list.json", JSON.stringify({ views: results.length, misses: list }, null, 1), "utf8");
console.log(JSON.stringify({ views: results.length, uniqueMisses: list.length, sample: list.slice(0, 40), errors: errors.slice(0, 5) }, null, 1));

await browser.close();
server.close();
