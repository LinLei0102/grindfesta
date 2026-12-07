
import fs from "node:fs";
import puppeteer from "puppeteer-core";
const save = JSON.parse(fs.readFileSync("i18n-work/save-endgame.json", "utf8"));
save.run.location = "New Arcadia 641";
save.run.subLocation = "Southern main street — Department store — Tech store";
save.run.flags = { has_junk_wallet: "true", has_trendy_wallet: "true", has_handcrafted_wallet: "true" };
save.run.inventory = { narcadia641_zenny: { amount: 20, cooldown: 0 }, small_battery: { amount: 0, cooldown: 0 }, charged_battery: { amount: 0, cooldown: 0 } };
save.run.logEntries = [{ ts: 5, text: "There are two elevators. One reaches the top level; the other goes to City Hall. The line for City Hall is noticeably longer. Almost no one goes to the top." }];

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
await page.screenshot({ path: "i18n-work/screenshot-live-deptstore.png" });
const latin = lines.filter((l) => /[A-Za-z]{3,}/.test(l) && !/^(MAX|EN|Shift|Grindfesta)/.test(l.trim()));
console.log(JSON.stringify({ sample: lines.slice(14, 30), latinLines: latin.slice(0, 8) }, null, 1));
await browser.close();
