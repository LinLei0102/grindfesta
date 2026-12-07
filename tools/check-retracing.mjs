
import fs from "node:fs";
import puppeteer from "puppeteer-core";

const seed = fs.readFileSync(process.env.SAVE_FILE ?? "i18n-work/save-endrun-fast.json", "utf8");
const browser = await puppeteer.launch({
  executablePath: "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  headless: "new",
  args: ["--no-sandbox", "--disable-gpu", "--window-size=1600,1000"],
});
const page = await browser.newPage();
await page.setViewport({ width: 1600, height: 1000 });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
await page.evaluateOnNewDocument((raw) => {
  try { localStorage.setItem("save_0", raw); localStorage.setItem("grindfesta.language", "zh"); } catch (e) {}
}, seed);
await page.goto("http://127.0.0.1:5173/grindfesta/", { waitUntil: "networkidle2" });
await new Promise((r) => setTimeout(r, 3000));

await page.evaluate(() => {
  const card = document.querySelector(".action_card");
  const buttons = card ? card.querySelectorAll("button") : [];
  (buttons[1] ?? buttons[0])?.click();
});
let reached = false;
for (let i = 0; i < 60 && !reached; i++) {
  await new Promise((r) => setTimeout(r, 1000));
  reached = await page.evaluate(() => Boolean(document.querySelector('[data-testid="start-next-loop"]')));
}
console.log("endrun reached:", reached);

const hasRetraceButton = await page.evaluate(() => Boolean(document.querySelector('[data-testid="setup-retracing"]')));
console.log("retracing choice present:", hasRetraceButton);
if (hasRetraceButton) {
  await page.click('[data-testid="setup-retracing"]');
  await new Promise((r) => setTimeout(r, 2500));
}
const text = await page.evaluate(() => document.body.innerText);
fs.writeFileSync("i18n-work/dom-retracing-view.txt", text, "utf8");
await page.screenshot({ path: "i18n-work/screenshot-retracing-view.png" });
const lines = text.split("\n").filter((l) => l.trim());
const latin = lines.filter((l) => /[A-Za-z]{2,}/.test(l) && !/^(MAX|EN|Grindfesta)/.test(l.trim()) && !/\d\d:\d\d/.test(l));
console.log(JSON.stringify({ firstLines: lines.slice(0, 25), latinLines: latin.slice(0, 20), errorCount: errors.length, errors: errors.slice(0, 5) }, null, 1));
await browser.close();
