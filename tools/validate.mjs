
import fs from "node:fs";
import path from "node:path";
const EN = "i18n-work/en", ZH = "i18n-work/zh";
const enFiles = fs.readdirSync(EN).filter(f => f.endsWith(".json"));
const report = { files: 0, missingFiles: [], missingKeys: [], extraKeys: [], untranslated: [], latinOnly: [], total: 0 };
for (const file of enFiles) {
  const en = JSON.parse(fs.readFileSync(path.join(EN, file), "utf8"));
  const zhPath = path.join(ZH, file);
  if (!fs.existsSync(zhPath)) { report.missingFiles.push({ file, keys: en.length }); continue; }
  const zh = JSON.parse(fs.readFileSync(zhPath, "utf8"));
  report.files++;
  for (const key of en) {
    report.total++;
    if (!(key in zh)) { report.missingKeys.push({ file, key }); continue; }
    const val = zh[key];
    if (typeof val !== "string" || !val.trim()) { report.untranslated.push({ file, key }); continue; }
    if (val === key) { report.untranslated.push({ file, key, same: true }); continue; }
    if (!/[\u4e00-\u9fff]/.test(val)) report.latinOnly.push({ file, key, val });
  }
  for (const key of Object.keys(zh)) if (!en.includes(key)) report.extraKeys.push({ file, key });
}
console.log(JSON.stringify({
  files: report.files, total: report.total,
  missingFiles: report.missingFiles,
  missingKeys: report.missingKeys.slice(0, 20), missingKeyCount: report.missingKeys.length,
  untranslated: report.untranslated.slice(0, 20), untranslatedCount: report.untranslated.length,
  latinOnly: report.latinOnly.slice(0, 20), latinOnlyCount: report.latinOnly.length,
  extraKeyCount: report.extraKeys.length,
}, null, 1));
