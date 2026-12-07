
import puppeteer from "puppeteer-core";
const browser = await puppeteer.launch({
  executablePath: "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  headless: "new",
  args: ["--no-sandbox", "--disable-gpu", "--window-size=1400,900"],
});
const page = await browser.newPage();
await page.setViewport({ width: 1400, height: 900 });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
await page.goto("https://linlei0102.github.io/grindfesta/", { waitUntil: "networkidle2", timeout: 60000 });
await new Promise((r) => setTimeout(r, 3000));
const title = await page.title();
const text = (await page.evaluate(() => document.body.innerText)).split("\n").filter((l) => l.trim());
await page.click("button.settings_trigger");
await new Promise((r) => setTimeout(r, 500));
const menu = await page.$$eval("#settings-menu button", (els) => els.map((e) => e.textContent.trim()));
await page.$$eval("#settings-menu button", (els) => els.find((el) => el.textContent.trim() === "导出存档")?.click());
await new Promise((r) => setTimeout(r, 800));
const exportButtons = await page.$$eval(".settings_dialog_actions button", (els) => els.map((e) => e.textContent.trim()));
await page.screenshot({ path: "i18n-work/screenshot-live.png" });
const latin = text.filter((l) => /[A-Za-z]{3,}/.test(l) && !/^(Grindfesta|MAX|EN|Shift)/.test(l.trim()) && !/https?:/.test(l));
console.log(JSON.stringify({ title, firstLines: text.slice(0, 10), menu, exportButtons, latinLines: latin.slice(0, 10), errors: errors.slice(0, 5) }, null, 1));
await browser.close();
