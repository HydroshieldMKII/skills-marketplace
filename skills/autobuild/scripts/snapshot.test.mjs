import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { run } from "./snapshot.mjs";

const env = { ...process.env, GIT_CONFIG_GLOBAL: join(tmpdir(), "no-global-config"), GIT_CONFIG_NOSYSTEM: "1" };
const sh = (cwd, args, input) => execFileSync("git", args, { cwd, encoding: "utf8", env, input });

function repo() {
  const work = mkdtempSync(join(tmpdir(), "snapshot-"));
  sh(work, ["init", "-q", "-b", "main"]);
  writeFileSync(join(work, "tracked.txt"), "one\n");
  writeFileSync(join(work, ".gitignore"), "ignored.log\n");
  sh(work, ["add", "-A"]);
  sh(work, ["-c", "user.name=dev", "-c", "user.email=dev@example.com", "commit", "-q", "-m", "base"]);
  return work;
}

test("a snapshot holds uncommitted and untracked files and touches nothing", () => {
  const work = repo();
  writeFileSync(join(work, "tracked.txt"), "one\nmine\n");
  writeFileSync(join(work, "untracked.txt"), "new\n");
  writeFileSync(join(work, "ignored.log"), "noise\n");
  const status = sh(work, ["status", "--porcelain"]);
  const tree = run(["save"], work);
  assert.match(tree, /^[0-9a-f]{40}$/);
  assert.equal(sh(work, ["status", "--porcelain"]), status);
  assert.equal(sh(work, ["stash", "list"]), "");
  assert.deepEqual(sh(work, ["ls-tree", "-r", "--name-only", tree]).trim().split("\n"), [".gitignore", "tracked.txt", "untracked.txt"]);
  assert.equal(run(["changed", tree], work), "");
});

test("changed and diff show only what happened after the snapshot, and the diff undoes it", () => {
  const work = repo();
  writeFileSync(join(work, "tracked.txt"), "one\nmine\n");
  writeFileSync(join(work, "doomed.txt"), "user file\n");
  const tree = run(["save"], work);
  writeFileSync(join(work, "tracked.txt"), "one\nmine\nreview edit\n");
  writeFileSync(join(work, "added.txt"), "by the run\n");
  rmSync(join(work, "doomed.txt"));
  assert.deepEqual(run(["changed", tree], work).split("\n"), ["A\tadded.txt", "D\tdoomed.txt", "M\ttracked.txt"]);
  assert.match(run(["diff", tree, "tracked.txt"], work), /\+review edit/);
  sh(work, ["apply", "-R"], run(["diff", tree], work) + "\n");
  assert.equal(readFileSync(join(work, "tracked.txt"), "utf8"), "one\nmine\n");
  assert.equal(readFileSync(join(work, "doomed.txt"), "utf8"), "user file\n");
  assert.equal(run(["changed", tree], work), "");
});

test("works in a repository with no commit yet, and rejects a bad tree id", () => {
  const work = mkdtempSync(join(tmpdir(), "snapshot-empty-"));
  sh(work, ["init", "-q"]);
  writeFileSync(join(work, "a.txt"), "x\n");
  assert.match(run(["save"], work), /^[0-9a-f]{40}$/);
  assert.throws(() => run(["diff", "HEAD"], work), /usage/);
});
