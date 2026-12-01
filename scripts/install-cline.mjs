#!/usr/bin/env node
// Installs this repo's skills and the recommended specialist skills into Cline's global skills folder.
// Usage: node scripts/install-cline.mjs   (re-run to update)
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// name -> [GitHub repo, folder holding its skills, the only skill folders to take (default: all)].
// egm is read in place by autobuild, so nothing is copied.
const specialists = {
  egm: ["google/elephant-goldfish-model", null],
  ponytail: ["DietrichGebert/ponytail", "skills"],
  impeccable: ["pbakaus/impeccable", ".agents/skills"], // its host-neutral build
  "taste-skill": ["Leonxlnx/taste-skill", "skills"],
  unslop: ["heydamir/unslop", "skills"],
  engineering: ["anthropics/knowledge-work-plugins", "engineering/skills", ["debug", "testing-strategy"]],
  "anthropic-skills": ["anthropics/skills", "skills", ["theme-factory"]],
};

// Cline requires a skill's folder name to equal its frontmatter name.
export function skillName(skillMd) {
  const frontmatter = skillMd.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const name = frontmatter?.[1].match(/^name:\s*["']?([\w.-]+)["']?\s*$/m);
  return name?.[1];
}

// Copies each skill folder into toDir. `owned` maps each folder this installer created to
// its source (null if unknown). Only owned folders are replaced or removed; a skill the user
// made themselves is skipped, never deleted. A name another source already owns is skipped,
// and this source's skills that are gone upstream are removed, but only after a clean read
// that found at least one skill. Entries with a null source are never removed.
export function installSkills(fromDir, toDir, owned, source, only) {
  const installed = [];
  if (!existsSync(fromDir)) return installed;
  let clean = true;
  for (const entry of readdirSync(fromDir, { withFileTypes: true })) {
    const skillMd = join(fromDir, entry.name, "SKILL.md");
    if (!existsSync(skillMd) || (only && !only.includes(entry.name))) continue;
    const name = entry.isDirectory() && skillName(readFileSync(skillMd, "utf8"));
    if (!name) {
      console.warn(`  skipped ${source}/${entry.name}: not a folder, or no name in SKILL.md`);
      clean = false;
      continue;
    }
    const target = join(toDir, name);
    if (existsSync(target) && !owned.has(name)) {
      console.warn(`  skipped ${name}: ${target} already exists and was not installed by forge`);
      continue;
    }
    const owner = owned.get(name);
    if (owner && owner !== source) {
      console.warn(`  skipped ${source}/${name}: already installed from ${owner}`);
      continue;
    }
    owned.set(name, source); // before copying, so a copy that fails halfway is still ours to replace
    rmSync(target, { recursive: true, force: true });
    cpSync(join(fromDir, entry.name), target, { recursive: true });
    installed.push(name);
  }
  if (!clean || installed.length === 0) return installed;
  for (const [name, owner] of owned) {
    if (owner !== source || installed.includes(name)) continue;
    rmSync(join(toDir, name), { recursive: true, force: true });
    owned.delete(name);
    console.log(`  removed ${name}: no longer in ${source}`);
  }
  return installed;
}

// Removes the skills of a source forge no longer installs. Entries with a null source are kept.
export function pruneSources(toDir, owned, sources) {
  for (const [name, owner] of owned) {
    if (!owner || sources.includes(owner)) continue;
    rmSync(join(toDir, name), { recursive: true, force: true });
    owned.delete(name);
    console.log(`  removed ${name}: forge no longer installs ${owner}`);
  }
}

function main() {
  const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
  const clineDir = join(homedir(), ".cline");
  const skillsDir = join(clineDir, "skills");
  const vendorDir = join(clineDir, "forge");
  const ownedFile = join(vendorDir, "installed-skills.json");
  mkdirSync(skillsDir, { recursive: true });
  mkdirSync(vendorDir, { recursive: true });
  // shortcut: skills installed before this list existed count as the user's and are skipped;
  // delete those folders once and re-run to let forge manage them.
  // An older install saved a plain list of names, with no source.
  const saved = existsSync(ownedFile) ? JSON.parse(readFileSync(ownedFile, "utf8")) : {};
  const owned = new Map(Array.isArray(saved) ? saved.map((n) => [n, null]) : Object.entries(saved));
  // Saved on exit, crashes included, so a skill copied before a failure stays owned.
  // shortcut: Ctrl+C mid-copy skips this, leaving that skill unowned; delete its folder and re-run.
  process.on("exit", () =>
    writeFileSync(ownedFile, JSON.stringify(Object.fromEntries([...owned].sort()), null, 2) + "\n"));

  console.log(`forge: ${installSkills(join(repoRoot, "skills"), skillsDir, owned, "forge").length} skill(s)`);

  pruneSources(skillsDir, owned, ["forge", ...Object.keys(specialists)]);

  for (const [name, [repo, skillsSubdir, only]] of Object.entries(specialists)) {
    const dest = join(vendorDir, name);
    try {
      if (existsSync(join(dest, ".git"))) {
        execFileSync("git", ["-C", dest, "pull", "--ff-only", "--quiet"], { stdio: "inherit" });
      } else {
        rmSync(dest, { recursive: true, force: true });
        execFileSync("git", ["clone", "--depth", "1", "--quiet", "-c", "core.longpaths=true",
          `https://github.com/${repo}.git`, dest], { stdio: "inherit" });
      }
    } catch {
      console.warn(`${name}: could not fetch ${repo}; autobuild will skip its stages`);
      continue;
    }
    const n = skillsSubdir
      ? `${installSkills(join(dest, skillsSubdir), skillsDir, owned, name, only).length} skill(s)`
      : "read in place";
    console.log(`${name}: ${n}`);
  }
  console.log(`\nInstalled to ${skillsDir}. Restart Cline or open a new task to load them.`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
