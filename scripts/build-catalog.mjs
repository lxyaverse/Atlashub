// catalog.json is the single list of simulations. This script:
//   1. checks that every page and ?tab= target in it really exists, and
//   2. writes catalog.js (window.ATLAS_CATALOG = ...) so the pages also work when opened as a file.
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

// Every lab page in the root, for search and the lab library on the home page: [page, title, category, keywords].
const NOT_LABS = new Set(["index.html", "chapters.html", "viewer.html", "mixofall.html", "medicof all.html", "educationist.html",
  "clonmed_dashboard.html", "Math Lab Dashboard.html", "Physics Lab Dashboard.html"]);
const TITLES = { "Metabs.html": "Digital Crime Lab", "2d-vectors.html": "2D Vectors", "3d-nets.html": "3D Nets", "3d-planes.html": "3D Planes",
  "matrices-2d.html": "2D Matrices", "basics-of-newtons-laws.html": "Basics of Newton's Laws", "coulombs-law.html": "Coulomb's Law",
  "eulers-identity.html": "Euler's Identity", "galtons-board.html": "Galton's Board", "visualized-pi.html": "Visualized Pi",
  "blood system reboot recovery.html": "Blood System Reboot Recovery" };
const SMALL = new Set(["of", "and", "vs", "the", "to"]);

function labTitle(file) {
  if (TITLES[file]) return TITLES[file];
  const name = file.replace(/\.html$/, "").replace(/_s\b/g, "'s");
  if (/[A-Z]/.test(name)) return name;
  return name.split("-").map((w, i) => (i && SMALL.has(w) ? w : w[0].toUpperCase() + w.slice(1))).join(" ");
}

function labCategory(html) {
  const title = (html.match(/<title>([^<]*)/) || [, ""])[1];
  if (/^Math Lab/.test(title)) return "Math";
  if (/^Physics Lab|^Solar System|^States of Matter/.test(title)) return "Physics";
  return "Medical";
}

const keywords = {};
for (const ch of catalog.chapters) {
  for (const sim of ch.sims) {
    keywords[sim.page] = [keywords[sim.page], ch.chapter, sim.label, sim.keywords].filter(Boolean).join(" ").toLowerCase();
  }
}
const labs = fs.readdirSync(root)
  .filter((f) => f.endsWith(".html") && !NOT_LABS.has(f))
  .map((f) => [f, labTitle(f), labCategory(fs.readFileSync(path.join(root, f), "utf8")), [...new Set((keywords[f] || "").split(/\s+/))].join(" ")])
  .sort((a, b) => a[1].localeCompare(b[1], "en"));

const js = "// Generated from catalog.json by scripts/build-catalog.mjs. Do not edit.\n" +
  "window.ATLAS_CATALOG = " + JSON.stringify(catalog) + ";\n" +
  "window.ATLAS_LABS = " + JSON.stringify(labs) + ";\n";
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
  console.log(`catalog.js written: ${catalog.chapters.length} chapters, ${sims} simulations, ${labs.length} lab pages, all links valid.`);
}
