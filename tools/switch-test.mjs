
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import puppeteer from "puppeteer-core";

const ROOT = path.resolve("dist");
const PORT = 4181;
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url ?? "/").split("?")[0]).replace(/^\/grindfesta/, "") || "/";
  let file = path.join(ROOT, urlPath === "/" ? "index.html" : urlPath);
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(ROOT, "index.html");
  res.writeHead(200, { "content-type": MIME[path.extname(file)] ?? "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(PORT, "127.0.0.1", r));

const browser = await puppeteer.launch({
  executablePath: "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  headless: "new",
  args: ["--no-sandbox", "--disable-gpu", "--window-size=1600,1000"],
});
const page = await browser.newPage();
await page.setViewport({ width: 1600, height: 1000 });
await page.goto("http://127.0.0.1:" + PORT + "/grindfesta/", { waitUntil: "networkidle2" });
await page.evaluate(() => localStorage.removeItem("grindfesta.language"));
await page.reload({ waitUntil: "networkidle2" });
await new Promise((r) => setTimeout(r, 2000));

const zhSample = (await page.evaluate(() => document.body.innerText)).split("\n").slice(2, 6);

await page.click("button.settings_trigger");
await new Promise((r) => setTimeout(r, 500));
const buttons = await page.$$eval("#settings-menu button", (els) => els.map((el) => el.textContent.trim()));
const enIndex = buttons.indexOf("EN");
if (enIndex < 0) throw new Error("EN button missing: " + JSON.stringify(buttons));
await Promise.all([
  page.waitForNavigation({ waitUntil: "networkidle2" }).catch(() => null),
  page.$$eval("#settings-menu button", (els, idx) => els[idx].click(), enIndex),
]);
await new Promise((r) => setTimeout(r, 2500));
const storedLang = await page.evaluate(() => localStorage.getItem("grindfesta.language"));
const enSample = (await page.evaluate(() => document.body.innerText)).split("\n").slice(2, 6);
await page.screenshot({ path: "i18n-work/screenshot-switched-en.png" });

await page.click("button.settings_trigger");
await new Promise((r) => setTimeout(r, 500));
const buttons2 = await page.$$eval("#settings-menu button", (els) => els.map((el) => el.textContent.trim()));
const zhIndex = buttons2.indexOf("中文");
await Promise.all([
  page.waitForNavigation({ waitUntil: "networkidle2" }).catch(() => null),
  page.$$eval("#settings-menu button", (els, idx) => els[idx].click(), zhIndex),
]);
await new Promise((r) => setTimeout(r, 2500));
const storedLang2 = await page.evaluate(() => localStorage.getItem("grindfesta.language"));
const zhSample2 = (await page.evaluate(() => document.body.innerText)).split("\n").slice(2, 6);

console.log(JSON.stringify({ zhSample, storedLang, enSample, storedLang2, zhSample2, settingsButtons: buttons }, null, 1));
await browser.close();
server.close();
