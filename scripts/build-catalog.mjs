// catalog.json is the single list of simulations. This script:
//   1. checks that every page and ?tab= target in it really exists, and
//   2. writes catalog.js (window.ATLAS_CATALOG = ...) so index.html also works when opened as a file.
// Run:  node scripts/build-catalog.mjs          (build)
//       node scripts/build-catalog.mjs --check  (fail if catalog.js is out of date, for CI)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const catalog = JSON.parse(fs.readFileSync(path.join(root, "catalog.json"), "utf8"));
const problems = [];

for (const ch of catalog.chapters) {
  for (const key of ["class", "subject", "chapter", "keywords", "sims"]) {
    if (ch[key] === undefined) problems.push(`${ch.chapter || "?"}: missing "${key}"`);
  }
  for (const sim of ch.sims || []) {
    const file = path.join(root, sim.page);
    if (!fs.existsSync(file)) {
      problems.push(`${ch.chapter} / ${sim.label}: page not found: ${sim.page}`);
      continue;
    }
    if (sim.tab && !fs.readFileSync(file, "utf8").includes(`data-tab="${sim.tab}"`)) {
      problems.push(`${ch.chapter} / ${sim.label}: ${sim.page} has no tab "${sim.tab}"`);
    }
  }
}

if (problems.length) {
  console.error("catalog.json problems:\n - " + problems.join("\n - "));
  process.exit(1);
}

const js = "// Generated from catalog.json by scripts/build-catalog.mjs. Do not edit.\n" +
  "window.ATLAS_CATALOG = " + JSON.stringify(catalog) + ";\n";
const target = path.join(root, "catalog.js");

if (process.argv.includes("--check")) {
  const current = fs.existsSync(target) ? fs.readFileSync(target, "utf8") : "";
  if (current !== js) {
    console.error("catalog.js is out of date. Run: node scripts/build-catalog.mjs");
    process.exit(1);
  }
  console.log("catalog.js is up to date.");
} else {
  fs.writeFileSync(target, js);
  const sims = catalog.chapters.reduce((n, c) => n + c.sims.length, 0);
  console.log(`catalog.js written: ${catalog.chapters.length} chapters, ${sims} simulations, all links valid.`);
}
