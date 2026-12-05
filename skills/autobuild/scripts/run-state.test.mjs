import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

process.env.FORGE_AUTOBUILD_STATE_DIR = mkdtempSync(join(tmpdir(), "run-state-"));
const { run } = await import("./run-state.mjs");

const hook = (name, id, now) => run(["hook", name], JSON.stringify({ session_id: id }), now);

test("hooks do nothing without a run", () => {
  for (const name of ["stop", "ask", "prompt", "compact"]) assert.equal(hook(name, "none"), undefined);
});

test("a running fast run cannot stop or ask", () => {
  run(["set", "s1", "fast"]);
  assert.equal(hook("stop", "s1").decision, "block");
  assert.equal(hook("ask", "s1").hookSpecificOutput.permissionDecision, "deny");
  assert.match(hook("compact", "s1"), /fast mode/);
});

test("a regular run cannot stop between stages but may ask", () => {
  run(["set", "s2", "regular"]);
  assert.match(hook("stop", "s2").reason, /Regular mode/);
  assert.equal(hook("ask", "s2"), undefined);
});

test("wait allows the stop, and the user's answer resumes the run", () => {
  run(["set", "s3", "fast"]);
  run(["wait", "s3"]);
  assert.equal(hook("stop", "s3"), undefined);
  assert.equal(hook("ask", "s3"), undefined);
  hook("prompt", "s3");
  assert.equal(hook("stop", "s3").decision, "block");
});

test("done ends enforcement", () => {
  run(["set", "s4", "fast"]);
  run(["done", "s4"]);
  assert.equal(hook("stop", "s4"), undefined);
});

test("the fourth stop in a row goes through, and the count resets with time", () => {
  run(["set", "s5", "fast"]);
  for (const now of [1000, 2000, 3000]) assert.equal(hook("stop", "s5", now).decision, "block");
  assert.equal(hook("stop", "s5", 4000), undefined);
  assert.equal(hook("stop", "s5", 10_000_000).decision, "block");
});

test("rejects a bad mode and an unsubstituted session id", () => {
  assert.throws(() => run(["set", "s6", "quick"]));
  assert.throws(() => run(["set", "${CLAUDE_SESSION_ID}", "fast"]));
});
