import test from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { installSkills, skillName } from "./install-cline.mjs";

test("reads the frontmatter name, which may differ from the folder", () => {
  assert.equal(skillName("---\nname: design-taste-frontend\ndescription: x\n---\nbody"), "design-taste-frontend");
  assert.equal(skillName('---\r\ndescription: >\r\n  multi\r\nname: "ponytail-review"\r\n---\r\n'), "ponytail-review");
});

test("returns undefined without a name or frontmatter", () => {
  assert.equal(skillName("---\ndescription: x\n---\n"), undefined);
  assert.equal(skillName("# no frontmatter\nname: x"), undefined);
});

test("never replaces a skill the user made, but updates its own", () => {
  const root = mkdtempSync(join(tmpdir(), "forge-install-"));
  const from = join(root, "from");
  const to = join(root, "to");
  const skill = (dir, name, body) => {
    mkdirSync(join(dir, name), { recursive: true });
    writeFileSync(join(dir, name, "SKILL.md"), `---\nname: ${name}\n---\n${body}`);
  };
  skill(from, "animate", "new");
  skill(from, "review", "new");
  skill(to, "animate", "mine");
  skill(to, "review", "old");

  const owned = new Set(["review"]);
  const installed = installSkills(from, to, owned, "test");

  assert.deepEqual(installed, ["review"]);
  assert.match(readFileSync(join(to, "animate", "SKILL.md"), "utf8"), /mine/);
  assert.match(readFileSync(join(to, "review", "SKILL.md"), "utf8"), /new/);
  assert.ok(!owned.has("animate"));
});
