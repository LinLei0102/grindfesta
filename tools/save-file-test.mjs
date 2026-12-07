
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import puppeteer from "puppeteer-core";

const ROOT = path.resolve("dist");
const PORT = 4183;
const DOWNLOADS = path.join(os.tmpdir(), "grindfesta-downloads");
fs.rmSync(DOWNLOADS, { recursive: true, force: true });
fs.mkdirSync(DOWNLOADS, { recursive: true });

const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url ?? "/").split("?")[0]).replace(/^\/grindfesta/, "") || "/";
  let file = path.join(ROOT, urlPath === "/" ? "index.html" : urlPath);
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(ROOT, "index.html");
  res.writeHead(200, { "content-type": MIME[path.extname(file)] ?? "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(PORT, "127.0.0.1", r));

const seed = fs.readFileSync("i18n-work/save-endgame.json", "utf8");
const browser = await puppeteer.launch({
  executablePath: "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  headless: "new",
  args: ["--no-sandbox", "--disable-gpu", "--window-size=1600,1000"],
});
const page = await browser.newPage();
await page.setViewport({ width: 1600, height: 1000 });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
const client = await page.createCDPSession();
await client.send("Browser.setDownloadBehavior", { behavior: "allow", downloadPath: DOWNLOADS, eventsEnabled: true });

await page.evaluateOnNewDocument(
  (raw, lang) => {
    try { localStorage.setItem("save_0", raw); localStorage.setItem("grindfesta.language", lang); } catch (e) {}
  },
  seed,
  "zh",
);
await page.goto("http://127.0.0.1:" + PORT + "/grindfesta/", { waitUntil: "networkidle2" });
await new Promise((r) => setTimeout(r, 2500));

async function clickMenuLabel(label) {
  return page.$$eval("#settings-menu button", (els, target) => {
    const hit = els.find((el) => (el.textContent ?? "").trim() === target);
    if (!hit) return false;
    hit.click();
    return true;
  }, label);
}

await page.click("button.settings_trigger");
await new Promise((r) => setTimeout(r, 400));
const exportOpened = await clickMenuLabel("导出存档");
await new Promise((r) => setTimeout(r, 600));
const exportButtons = await page.$$eval(".settings_dialog_actions button", (els) => els.map((e) => e.textContent.trim()));
const downloaded = await page.$$eval(".settings_dialog_actions button", (els) => {
  const hit = els.find((el) => (el.textContent ?? "").includes("下载存档文件"));
  if (!hit) return false;
  hit.click();
  return true;
});

let savePath = null;
for (let i = 0; i < 40 && !savePath; i++) {
  await new Promise((r) => setTimeout(r, 250));
  const files = fs.readdirSync(DOWNLOADS).filter((f) => f.endsWith(".txt"));
  if (files.length) savePath = path.join(DOWNLOADS, files[0]);
}
const fileText = savePath ? fs.readFileSync(savePath, "utf8") : "";
let decoded = null;
try { decoded = JSON.parse(Buffer.from(fileText.trim(), "base64").toString("utf8")); } catch (e) {}
const exportedShape = decoded ? { hasGlobal: !!decoded.global, hasRun: !!decoded.run, loop: decoded.global?.loop, energy: decoded.run?.currentEnergy } : null;

// close dialog, open import dialog, upload the downloaded file
await page.keyboard.press("Escape");
await new Promise((r) => setTimeout(r, 400));
await page.click("button.settings_trigger");
await new Promise((r) => setTimeout(r, 400));
const importOpened = await clickMenuLabel("导入存档");
await new Promise((r) => setTimeout(r, 600));
const input = await page.$(".settings_dialog input[type=file]");
let importWorked = false;
if (input && savePath) {
  const nav = page.waitForNavigation({ waitUntil: "networkidle2", timeout: 15000 }).catch(() => null);
  await input.uploadFile(savePath);
  await nav;
  await new Promise((r) => setTimeout(r, 2000));
  importWorked = await page.evaluate(() => {
    const raw = localStorage.getItem("save_0");
    if (!raw) return false;
    try {
      const save = JSON.parse(raw);
      return save?.global?.loop === 6 && Object.keys(save?.run?.inventory ?? {}).length > 20;
    } catch (e) { return false; }
  });
}

console.log(JSON.stringify({
  exportOpened, importOpened, exportButtons, downloaded,
  saveFile: savePath ? path.basename(savePath) : null,
  saveFileBytes: fileText.length,
  exportedShape,
  importWorked,
  errors: errors.slice(0, 5),
}, null, 1));
await browser.close();
server.close();
