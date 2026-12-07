
import fs from "node:fs";

function keys(file, varName, valuePattern) {
  const src = fs.readFileSync(file, "utf8");
  const start = src.indexOf("export const " + varName);
  const body = src.slice(start);
  const ids = [];
  const seen = new Set();
  const re = new RegExp("^  ([A-Za-z0-9_]+): " + valuePattern, "gm");
  for (const m of body.matchAll(re)) {
    if (seen.has(m[1])) continue;
    seen.add(m[1]);
    ids.push(m[1]);
  }
  return ids;
}

const knowledgeIds = keys("src/gameData/knowledge.ts", "knowledge", "\"");
const milestoneIds = keys("src/gameData/milestones.ts", "milestones", "\\{");
const achievementIds = keys("src/gameData/achievements.ts", "achievements", "\\{");
const itemIds = keys("src/gameData/items.ts", "items", "\\{");

const stats = { exploration: 20, perception: 20, social: 20, engineering: 20, survival: 20, magic: 20 };
const inventory = Object.fromEntries(itemIds.map((id) => [id, { amount: 5, cooldown: 0 }]));

const save = {
  latestMigration: null,
  global: {
    stats,
    energyDecayRate: 0.1,
    maxEnergy: 100,
    presistentActionProgress: [],
    loop: 6,
    knowledge: knowledgeIds,
    reached_milestones: milestoneIds,
    unlocked_achievements: achievementIds,
    last_run_milestone_entries: [],
    previous_run_milestone_entries: [],
    completedActionHistory: [],
    retraceConfigs: [{ id: "default-retrace-config", name: "Default", actions: [] }],
    activeRetraceConfigId: "default-retrace-config",
  },
  run: {
    retraceIdx: null,
    actionQueue: [],
    activeQueuedAction: null,
    mainViewRoute: "actions",
    action: null,
    logEntries: [
      { ts: 12, text: "You're free to browse and pick up whatever you might need" },
      { ts: 40, text: "You hear faint sirens in distance" },
      { ts: 88, text: "Seems like there is nothing left in this bin. Probably should look around the store?" },
    ],
    milestoneEntries: milestoneIds.slice(0, 8).map((id, index) => ({ ts: index * 30, id })),
    newlyUnlockedAchievements: [],
    murmurCooldowns: {},
    actionProgress: {},
    achievementModifiers: { retracingSpeed: 1 },
    timeSpent: 987654,
    stats,
    initialStats: { exploration: 0, perception: 0, social: 0, engineering: 0, survival: 0, magic: 0 },
    maxEnergy: 100,
    flags: {},
    energyDecayRate: 0.05,
    currentEnergy: 100,
    location: "New Arcadia 641",
    subLocation: "Southern main street",
    inventory,
    inventoryCapacity: 10,
  },
};

fs.mkdirSync("i18n-work", { recursive: true });
fs.writeFileSync("i18n-work/save-endgame.json", JSON.stringify(save), "utf8");
console.log(JSON.stringify({ knowledge: knowledgeIds.length, milestones: milestoneIds.length, achievements: achievementIds.length, items: itemIds.length }));
