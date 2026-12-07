
import { execSync } from "node:child_process";
import fs from "node:fs";

const REPO = process.env.DEPLOY_REPO ?? "https://github.com/LinLei0102/grindfesta.git";
const BRANCH = "gh-pages";

function run(command, options = {}) {
  console.log("$ " + command);
  execSync(command, { stdio: "inherit", ...options });
}

run("npx vite build");
fs.writeFileSync("dist/.nojekyll", "");

run("git init -q", { cwd: "dist" });
run("git checkout -q -B " + BRANCH, { cwd: "dist" });
run("git add -A", { cwd: "dist" });
const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
run(
  'git -c user.name=LinLei0102 -c user.email=876990765@qq.com commit -q -m "deploy: ' + stamp + '"',
  { cwd: "dist" },
);
run("git push -f " + REPO + " " + BRANCH, { cwd: "dist" });
console.log("deployed to gh-pages");
