#!/usr/bin/env node
// Installs this repo's skills and the recommended specialist skills into Cline's global skills folder.
// Usage: node scripts/install-cline.mjs   (re-run to update)
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const clineDir = join(homedir(), ".cline");
const skillsDir = join(clineDir, "skills");
const vendorDir = join(clineDir, "forge");

// name -> [GitHub repo, folder holding its skills]. egm is read in place by autobuild, so nothing is copied.
const specialists = {
  egm: ["google/elephant-goldfish-model", null],
  ponytail: ["DietrichGebert/ponytail", "skills"],
  impeccable: ["pbakaus/impeccable", ".agents/skills"], // its host-neutral build
  emil: ["emilkowalski/skills", "skills"],
  "taste-skill": ["Leonxlnx/taste-skill", "skills"],
  unslop: ["heydamir/unslop", "skills"],
};

// Cline requires a skill's folder name to equal its frontmatter name.
export function skillName(skillMd) {
  const frontmatter = skillMd.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const name = frontmatter?.[1].match(/^name:\s*["']?([\w.-]+)["']?\s*$/m);
  return name?.[1];
}

function installSkills(fromSkillsDir, source) {
  if (!existsSync(fromSkillsDir)) return 0;
  let count = 0;
  for (const entry of readdirSync(fromSkillsDir, { withFileTypes: true })) {
    const skillMd = join(fromSkillsDir, entry.name, "SKILL.md");
    if (!entry.isDirectory() || !existsSync(skillMd)) continue;
    const name = skillName(readFileSync(skillMd, "utf8"));
    if (!name) {
      console.warn(`  skipped ${source}/${entry.name}: no name in SKILL.md`);
      continue;
    }
    const target = join(skillsDir, name);
    rmSync(target, { recursive: true, force: true });
    cpSync(join(fromSkillsDir, entry.name), target, { recursive: true });
    count++;
  }
  return count;
}

function main() {
  mkdirSync(skillsDir, { recursive: true });
  mkdirSync(vendorDir, { recursive: true });
  console.log(`forge: ${installSkills(join(repoRoot, "skills"), "forge")} skill(s)`);

  for (const [name, [repo, skillsSubdir]] of Object.entries(specialists)) {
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
    const n = skillsSubdir ? `${installSkills(join(dest, skillsSubdir), name)} skill(s)` : "read in place";
    console.log(`${name}: ${n}`);
  }
  console.log(`\nInstalled to ${skillsDir}. Restart Cline or open a new task to load them.`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
