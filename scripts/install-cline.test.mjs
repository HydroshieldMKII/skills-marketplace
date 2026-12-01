import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { installSkills, pruneSources, skillName } from "./install-cline.mjs";

test("reads the frontmatter name, which may differ from the folder", () => {
  assert.equal(skillName("---\nname: design-taste-frontend\ndescription: x\n---\nbody"), "design-taste-frontend");
  assert.equal(skillName('---\r\ndescription: >\r\n  multi\r\nname: "ponytail-review"\r\n---\r\n'), "ponytail-review");
});

test("returns undefined without a name or frontmatter", () => {
  assert.equal(skillName("---\ndescription: x\n---\n"), undefined);
  assert.equal(skillName("# no frontmatter\nname: x"), undefined);
});

const skill = (dir, name, body) => {
  mkdirSync(join(dir, name), { recursive: true });
  writeFileSync(join(dir, name, "SKILL.md"), `---\nname: ${name}\n---\n${body}`);
};
const dirs = () => {
  const root = mkdtempSync(join(tmpdir(), "forge-install-"));
  return [join(root, "from"), join(root, "to")];
};

test("never replaces a skill the user made, but updates its own", () => {
  const [from, to] = dirs();
  skill(from, "animate", "new");
  skill(from, "review", "new");
  skill(to, "animate", "mine");
  skill(to, "review", "old");

  const owned = new Map([["review", null]]); // saved by an older install, source unknown
  const installed = installSkills(from, to, owned, "test");

  assert.deepEqual(installed, ["review"]);
  assert.match(readFileSync(join(to, "animate", "SKILL.md"), "utf8"), /mine/);
  assert.match(readFileSync(join(to, "review", "SKILL.md"), "utf8"), /new/);
  assert.ok(!owned.has("animate"));
  assert.equal(owned.get("review"), "test");
});

test("removes its skills that are gone upstream, and never lets two sources share a name", () => {
  const [from, to] = dirs();
  skill(from, "review", "from b");
  skill(from, "fresh", "from b");
  skill(to, "review", "from a");
  skill(to, "old", "stale");
  skill(to, "kept", "other source");

  skill(to, "legacy", "source unknown");

  const owned = new Map([["review", "a"], ["old", "b"], ["kept", "c"], ["legacy", null]]);
  const installed = installSkills(from, to, owned, "b");

  assert.deepEqual(installed, ["fresh"]);
  assert.match(readFileSync(join(to, "review", "SKILL.md"), "utf8"), /from a/);
  assert.ok(!existsSync(join(to, "old")));
  assert.ok(existsSync(join(to, "kept")) && existsSync(join(to, "legacy")));
  assert.deepEqual([...owned.keys()].sort(), ["fresh", "kept", "legacy", "review"]);
});

test("removes nothing after an unclean or empty read", () => {
  const [from, to] = dirs();
  skill(from, "good", "x");
  mkdirSync(join(from, "broken"));
  writeFileSync(join(from, "broken", "SKILL.md"), "no frontmatter");
  skill(to, "broken", "installed earlier");

  const owned = new Map([["broken", "b"]]);
  assert.deepEqual(installSkills(from, to, owned, "b"), ["good"]);
  assert.ok(existsSync(join(to, "broken")));

  const [empty, to2] = dirs();
  mkdirSync(empty, { recursive: true });
  skill(to2, "mine", "x");
  const owned2 = new Map([["mine", "b"]]);
  assert.deepEqual(installSkills(empty, to2, owned2, "b"), []);
  assert.ok(existsSync(join(to2, "mine")) && owned2.has("mine"));
});

test("takes only the listed skill folders, and drops the skills of a removed source", () => {
  const [from, to] = dirs();
  skill(from, "debug", "x");
  skill(from, "standup", "x");
  skill(to, "animate", "from a removed source");
  skill(to, "legacy", "source unknown");

  const owned = new Map([["animate", "emil"], ["legacy", null]]);
  assert.deepEqual(installSkills(from, to, owned, "engineering", ["debug"]), ["debug"]);
  assert.ok(!existsSync(join(to, "standup")));

  pruneSources(to, owned, ["forge", "engineering"]);
  assert.ok(!existsSync(join(to, "animate")) && existsSync(join(to, "legacy")));
  assert.deepEqual([...owned.keys()].sort(), ["debug", "legacy"]);
});
