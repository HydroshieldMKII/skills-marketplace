import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, utimesSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

process.env.FORGE_STATE_DIR = mkdtempSync(join(tmpdir(), "run-state-"));
const { run } = await import("./run-state.mjs");

const bash = (id, command) =>
  run(["hook", "bash"], JSON.stringify({ session_id: id, tool_input: { command } }))?.hookSpecificOutput.permissionDecision;

const hook = (name, id, now) => run(["hook", name], JSON.stringify({ session_id: id }), now);

test("hooks do nothing without a run", () => {
  for (const name of ["stop", "ask", "edit", "prompt", "compact"]) assert.equal(hook(name, "none"), undefined);
});

test("a running fast run cannot stop or ask", () => {
  run(["set", "s1", "autobuild", "fast"]);
  assert.equal(hook("stop", "s1").decision, "block");
  assert.equal(hook("ask", "s1").hookSpecificOutput.permissionDecision, "deny");
  assert.match(hook("compact", "s1"), /fast mode/);
});

test("a regular run cannot stop between stages but may ask", () => {
  run(["set", "s2", "autobuild", "regular"]);
  assert.match(hook("stop", "s2").reason, /Regular mode/);
  assert.equal(hook("ask", "s2"), undefined);
});

test("wait allows the stop, and the user's answer resumes the run", () => {
  run(["set", "s3", "autobuild", "fast"]);
  run(["wait", "s3"]);
  assert.equal(hook("stop", "s3"), undefined);
  assert.equal(hook("ask", "s3"), undefined);
  hook("prompt", "s3");
  assert.equal(hook("stop", "s3").decision, "block");
});

test("done ends enforcement", () => {
  run(["set", "s4", "autobuild", "fast"]);
  run(["done", "s4"]);
  assert.equal(hook("stop", "s4"), undefined);
});

test("the fourth stop in a row goes through, and the count resets with time", () => {
  run(["set", "s5", "autobuild", "fast"]);
  for (const now of [1000, 2000, 3000]) assert.equal(hook("stop", "s5", now).decision, "block");
  assert.equal(hook("stop", "s5", 4000), undefined);
  assert.equal(hook("stop", "s5", 10_000_000).decision, "block");
});

test("rejects a bad mode and an unsubstituted session id", () => {
  assert.throws(() => run(["set", "s6", "autobuild", "quick"]));
  assert.throws(() => run(["set", "${CLAUDE_SESSION_ID}", "autobuild", "fast"]));
});

test("commit, push and pull request are refused unless the request allowed them", () => {
  assert.equal(bash("none", "git commit -m x"), undefined);
  run(["set", "s7", "autobuild", "fast"]);
  for (const command of ["git commit -m x", "cd app && git -C . commit -am x", "git push origin main", "gh pr create --fill"])
    assert.equal(bash("s7", command), "deny", command);
  for (const command of ["git status", "git stash push", "git log --grep=commit", "npm test"])
    assert.equal(bash("s7", command), undefined, command);
  for (const command of ["git commit-tree abc", "git stash push", "echo git committed"]) assert.equal(bash("s7", command), undefined, command);
  run(["set", "s7", "autobuild", "fast", "commit"]);
  assert.equal(bash("s7", "git commit -m x"), undefined);
  assert.equal(bash("s7", "git push"), "deny");
  assert.throws(() => run(["set", "s7", "autobuild", "fast", "deploy"]));
  assert.throws(() => run(["set", "s7", "autoplan", "fast"]));
});

test("an allowed push still needs a preflight, which only ship.mjs records", () => {
  run(["set", "s8", "ship", "fast", "commit", "push"]);
  assert.equal(bash("s8", "git push origin main"), "deny");
});

test("messages name the skill that is running", () => {
  run(["set", "s9", "autofix", "fast"]);
  assert.match(hook("stop", "s9").reason, /The autofix run \(fast mode\)/);
  assert.match(hook("compact", "s9"), /forge autofix run/);
});

test("a read-only run refuses file edits; other runs do not", () => {
  run(["set", "s10", "autoreview", "fast", "readonly"]);
  assert.equal(hook("edit", "s10").hookSpecificOutput.permissionDecision, "deny");
  run(["set", "s11", "autoreview", "fast"]);
  assert.equal(hook("edit", "s11"), undefined);
  assert.equal(hook("edit", "none"), undefined);
});

test("set sweeps run files older than a week and keeps recent ones", () => {
  const file = (id) => join(process.env.FORGE_STATE_DIR, `${id}.json`);
  run(["set", "old", "autofix", "fast"]);
  run(["set", "recent", "autofix", "fast"]);
  const tenDaysAgo = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000);
  utimesSync(file("old"), tenDaysAgo, tenDaysAgo);
  run(["set", "new", "ship", "fast", "commit"]);
  assert.equal(existsSync(file("old")), false);
  assert.equal(existsSync(file("recent")), true);
});
