#!/usr/bin/env node
// Reproducible setup for the design toolchain this project relies on.
//
//   node scripts/setup.mjs            clone missing vendor repos, sync skills, validate
//   node scripts/setup.mjs --sync     only re-copy skills from vendor/ into .claude/skills/
//   node scripts/setup.mjs --validate only run Hallmark's reference and theme checks
//
// Source of truth is vendor/<repo> (gitignored, shallow clones). The copies in
// .claude/skills/ are what Claude Code loads; re-run --sync after `git pull` in a vendor repo.

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const VENDOR = path.join(ROOT, "vendor");
const SKILLS = path.join(ROOT, ".claude", "skills");

const REPOS = {
  hallmark: "https://github.com/nutlope/hallmark",
  astryx: "https://github.com/meta/astryx",
  hairline: "https://github.com/lucasmarkes/hairline",
  "magic-mcp": "https://github.com/21st-dev/magic-mcp",
  unslop: "https://github.com/heydamir/unslop",
};

// skill name -> [vendor source dir, options]
const SKILL_SOURCES = {
  hallmark: ["hallmark/skills/hallmark", { skipTests: true }],
  unslop: ["unslop/skills/unslop", {}],
  "hairline-create": ["hairline/skills/hairline-create", {}],
  "hairline-adopt": ["hairline/skills/hairline-adopt", {}],
  "21st-ui": ["magic-mcp/skills/21st-ui", {}],
  // astryx is NOT copied from vendor: the Astryx CLI writes the project-aware skill
  // itself as .claude/skills/astryx-project (see astryxSkill below).
};

const args = new Set(process.argv.slice(2));
const run = (cmd, argv, opts = {}) => execFileSync(cmd, argv, { stdio: "inherit", ...opts });

function copyDir(src, dest, { skipTests } = {}) {
  fs.mkdirSync(dest, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    if ([".DS_Store", "node_modules", "fixtures", ".hallmark"].includes(e.name)) continue;
    if (skipTests && e.name.endsWith(".test.mjs")) continue;
    if (e.isSymbolicLink()) continue;
    const s = path.join(src, e.name);
    const d = path.join(dest, e.name);
    e.isDirectory() ? copyDir(s, d, { skipTests }) : fs.copyFileSync(s, d);
  }
}

function clone() {
  fs.mkdirSync(VENDOR, { recursive: true });
  for (const [name, url] of Object.entries(REPOS)) {
    const dir = path.join(VENDOR, name);
    if (fs.existsSync(path.join(dir, ".git"))) { console.log(`vendor/${name}: present`); continue; }
    console.log(`vendor/${name}: cloning ${url}`);
    run("git", ["clone", "--depth", "1", url, dir]);
  }
}

function sync() {
  for (const [skill, [src, opts]] of Object.entries(SKILL_SOURCES)) {
    const from = path.join(VENDOR, src);
    if (!fs.existsSync(from)) { console.log(`skill ${skill}: source missing (${src}); run without --sync to clone`); continue; }
    const to = path.join(SKILLS, skill);
    fs.rmSync(to, { recursive: true, force: true });
    copyDir(from, to, opts);
    const n = fs.readdirSync(to, { recursive: true }).length;
    console.log(`skill ${skill}: synced (${n} entries)`);
  }
}

function astryxSkill() {
  const cli = path.join(ROOT, "node_modules", "@astryxdesign", "cli");
  if (!fs.existsSync(cli)) { console.log("astryx-project skill: run `npm install` then `npx astryx init --to skills`"); return; }
  run("npx", ["astryx", "init", "--to", "skills"], { shell: true });
}

function validate() {
  const scripts = path.join(SKILLS, "hallmark", "scripts");
  const themesDir = path.join(SKILLS, "hallmark", "references", "themes");
  const themes = fs.readdirSync(themesDir).filter((f) => f.endsWith(".md")).map((f) => path.join(themesDir, f));
  run(process.execPath, [path.join(scripts, "refcheck.mjs"), "--errors"]);
  run(process.execPath, [path.join(scripts, "theme.mjs"), "validate", ...themes], { stdio: ["ignore", "ignore", "inherit"] });
  console.log(`hallmark: refcheck clean, ${themes.length} themes valid`);
}

if (args.has("--validate")) { validate(); process.exit(0); }
if (args.has("--sync")) { sync(); astryxSkill(); process.exit(0); }
clone();
sync();
astryxSkill();
validate();
console.log(`
Done. Remaining manual steps:
  1. npm install                       (puppeteer-core, Astryx CLI/core, React 19)
  2. copy .env.example to .env and set API_KEY_21ST (free key: https://21st.dev/mcp)
  3. start a new Claude Code session so the skills, hook and MCP server load
`);
