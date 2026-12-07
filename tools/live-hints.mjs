
import fs from "node:fs";
import puppeteer from "puppeteer-core";

const save = JSON.parse(fs.readFileSync("i18n-work/save-endgame.json", "utf8"));
save.run.mainViewRoute = "endRun";
save.global.reached_milestones = save.global.reached_milestones.slice(0, 3);
save.run.milestoneEntries = save.run.milestoneEntries.slice(0, 3);
save.global.loop = 6;
save.run.logEntries = [{ ts: 3, text: "Some freak wants to get ancient bones for his personal collection. " }];

const browser = await puppeteer.launch({
  executablePath: "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  headless: "new",
  args: ["--no-sandbox", "--disable-gpu", "--window-size=1500,950"],
});
const page = await browser.newPage();
await page.setViewport({ width: 1500, height: 950 });
await page.evaluateOnNewDocument((raw) => {
  try { localStorage.setItem("save_0", raw); localStorage.setItem("grindfesta.language", "zh"); } catch (e) {}
}, JSON.stringify(save));
await page.goto("https://linlei0102.github.io/grindfesta/", { waitUntil: "networkidle2", timeout: 60000 });
await new Promise((r) => setTimeout(r, 3500));
const text = await page.evaluate(() => document.body.innerText);
const lines = text.split("\n").filter((l) => l.trim());
const hintLines = lines.filter((l) => l.includes("…"));
const logLine = lines.find((l) => l.includes("远古骨头"));
const latin = lines.filter((l) => /[A-Za-z]{3,}/.test(l) && !/^(MAX|EN|Shift|Grindfesta)/.test(l.trim()));
console.log(JSON.stringify({ hints: hintLines.slice(0, 4), logLine, latin: latin.slice(0, 5) }, null, 1));
await browser.close();
