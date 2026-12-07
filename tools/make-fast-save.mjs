import fs from "node:fs";
const save = JSON.parse(fs.readFileSync("i18n-work/save-endgame.json", "utf8"));
save.run.currentEnergy = 0.05;
save.run.energyDecayRate = 50;
fs.writeFileSync("i18n-work/save-endrun-fast.json", JSON.stringify(save), "utf8");
console.log("ok");
