import fs from "node:fs";
const save = JSON.parse(fs.readFileSync("i18n-work/save-endgame.json", "utf8"));
save.run.mainViewRoute = "retracing";
fs.writeFileSync("i18n-work/save-retracing.json", JSON.stringify(save), "utf8");
console.log("ok");
