
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import puppeteer from "puppeteer-core";

const ROOT = path.resolve("dist");
const PORT = 4185;
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url ?? "/").split("?")[0]).replace(/^\/grindfesta/, "") || "/";
  let file = path.join(ROOT, urlPath === "/" ? "index.html" : urlPath);
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(ROOT, "index.html");
  res.writeHead(200, { "content-type": MIME[path.extname(file)] ?? "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(PORT, "127.0.0.1", r));

const junk = "i18n-work/junk-save.txt";
fs.writeFileSync(junk, "这不是存档", "utf8");

const browser = await puppeteer.launch({
  executablePath: "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  headless: "new",
  args: ["--no-sandbox", "--disable-gpu", "--window-size=1600,1000"],
});
const page = await browser.newPage();
await page.setViewport({ width: 1600, height: 1000 });
await page.evaluateOnNewDocument(() => { try { localStorage.setItem("grindfesta.language", "zh"); } catch (e) {} });
await page.goto("http://127.0.0.1:" + PORT + "/grindfesta/", { waitUntil: "networkidle2" });
await new Promise((r) => setTimeout(r, 2000));

await page.click("button.settings_trigger");
await new Promise((r) => setTimeout(r, 400));
await page.$$eval("#settings-menu button", (els) => {
  const hit = els.find((el) => (el.textContent ?? "").trim() === "导入存档");
  hit?.click();
});
await new Promise((r) => setTimeout(r, 500));
const input = await page.$(".settings_dialog input[type=file]");
await input.uploadFile(path.resolve(junk));
await new Promise((r) => setTimeout(r, 1000));
const errorText = await page.$eval(".settings_import_error", (el) => (el.textContent ?? "").trim());
const dialogTitle = await page.$eval("#settings-dialog-title", (el) => (el.textContent ?? "").trim());
const buttons = await page.$$eval(".settings_dialog_actions button", (els) => els.map((e) => e.textContent.trim()));
await page.screenshot({ path: "i18n-work/screenshot-save-import.png" });
console.log(JSON.stringify({ dialogTitle, buttons, errorText, stillOnPage: !page.isClosed() }, null, 1));
await browser.close();
server.close();
