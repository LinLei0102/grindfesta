
import fs from "node:fs";
import puppeteer from "puppeteer-core";
const save = JSON.parse(fs.readFileSync("i18n-work/save-endgame.json", "utf8"));
save.run.logEntries = [
  { ts: 3, text: "Some freak wants to get ancient bones for his personal collection. " },
  { ts: 9, text: "Thanks to your hard work, you're now climbing up corporate ranks  in Rapid. More opportunities await — just work harder!" },
];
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
const lines = (await page.evaluate(() => document.body.innerText)).split("\n").filter((l) => l.trim());
console.log(JSON.stringify({
  bone: lines.filter((l) => l.includes("远古骨头")),
  rapid: lines.filter((l) => l.includes("迅达")),
  latin: lines.filter((l) => /[A-Za-z]{3,}/.test(l) && !/^(MAX|EN|Shift|Grindfesta)/.test(l.trim())).slice(0, 5),
}, null, 1));
await browser.close();
