
import puppeteer from "puppeteer-core";
const browser = await puppeteer.launch({
  executablePath: "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  headless: "new",
  args: ["--no-sandbox", "--disable-gpu", "--window-size=1600,1000"],
});
const page = await browser.newPage();
await page.setViewport({ width: 1100, height: 700 });
await page.evaluateOnNewDocument(() => { try { localStorage.setItem("grindfesta.language", "zh"); } catch (e) {} });
await page.goto("http://127.0.0.1:5173/grindfesta/", { waitUntil: "networkidle2" });
await new Promise((r) => setTimeout(r, 2500));
await page.click("button.settings_trigger");
await new Promise((r) => setTimeout(r, 400));
await page.$$eval("#settings-menu button", (els) => {
  els.find((el) => (el.textContent ?? "").trim() === "导出存档")?.click();
});
await new Promise((r) => setTimeout(r, 700));
const buttons = await page.$$eval(".settings_dialog_actions button", (els) => els.map((e) => e.textContent.trim()));
const dialogWidth = await page.$eval(".settings_dialog", (el) => el.getBoundingClientRect().width);
await page.screenshot({ path: "i18n-work/screenshot-dev-export.png" });
console.log(JSON.stringify({ buttons, dialogWidth }, null, 1));
await browser.close();
