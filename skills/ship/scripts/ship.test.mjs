import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

process.env.FORGE_STATE_DIR = mkdtempSync(join(tmpdir(), "ship-state-"));
// The host's own git settings (identity, signing, hooks) must not leak into the tests.
process.env.GIT_CONFIG_GLOBAL = join(process.env.FORGE_STATE_DIR, "no-global-config");
process.env.GIT_CONFIG_NOSYSTEM = "1";
const { attributionLines, clean, isAssistant, isSensitiveFile, preflight, stripAttribution } = await import("./ship.mjs");
const { run: runState } = await import("../../autobuild/scripts/run-state.mjs");

const DEV = { name: "Dev Person", email: "dev@example.com" };
const BOT = { name: "Claude", email: "noreply@anthropic.com" };
const TRAILER = "Co-Authored-By: Claude <noreply@anthropic.com>";

const sh = (cwd, args, env) => execFileSync("git", args, { cwd, encoding: "utf8", env: { ...process.env, ...env } }).trim();

// A repository with one pushed commit by DEV, and `origin` as a bare remote beside it.
function repo({ config = DEV } = {}) {
  const root = mkdtempSync(join(tmpdir(), "ship-repo-"));
  const work = join(root, "work");
  sh(root, ["init", "-q", "--bare", "-b", "main", "origin.git"]);
  sh(root, ["init", "-q", "-b", "main", "work"]);
  sh(work, ["remote", "add", "origin", join(root, "origin.git")]);
  commit(work, "a.txt", "one\n", "app: first", DEV);
  sh(work, ["push", "-q", "-u", "origin", "main"]);
  if (config) {
    sh(work, ["config", "user.name", config.name]);
    sh(work, ["config", "user.email", config.email]);
  }
  return work;
}

function commit(work, file, content, message, who, date) {
  writeFileSync(join(work, file), content);
  sh(work, ["add", "--", file]);
  sh(work, ["-c", `user.name=${who.name}`, "-c", `user.email=${who.email}`, "commit", "-q", "-m", message], date ? { GIT_AUTHOR_DATE: date } : {});
  return sh(work, ["rev-parse", "HEAD"]);
}

const ids = (report) => report.findings.map((f) => f.id.replace(/:[0-9a-f]{7}$/, ""));

test("tells assistants from people", () => {
  assert.ok(isAssistant(BOT));
  assert.ok(isAssistant({ name: "dependabot[bot]", email: "x@users.noreply.github.com" }));
  assert.ok(!isAssistant(DEV));
  assert.ok(!isAssistant({ name: "Abbott Robotham", email: "abbott@example.com" }));
});

test("finds and strips attribution, and leaves ordinary mentions alone", () => {
  const message = `docs: Claude Code install steps\n\nExplains the setup.\n\n${TRAILER}\nClaude-Session: https://claude.ai/code/session_1\n🤖 Generated with Claude Code`;
  assert.equal(attributionLines(message).length, 3);
  assert.equal(stripAttribution(message), "docs: Claude Code install steps\n\nExplains the setup.");
  assert.deepEqual(attributionLines("fix: x\n\nCo-authored-by: Pat Human <pat@example.com>"), []);
});

test("knows a credentials file from an example", () => {
  for (const path of [".env", "config/.env.production", "deploy/key.pem", "home/id_rsa"]) assert.ok(isSensitiveFile(path), path);
  for (const path of [".env.example", "src/env.js", "docs/keys.md"]) assert.ok(!isSensitiveFile(path), path);
});

test("a clean unpushed commit passes, and the push hook then lets that HEAD through", () => {
  const work = repo();
  const head = commit(work, "a.txt", "two\n", "app: second", DEV);
  runState(["set", "p1", "ship", "fast", "commit", "push"]);
  const hook = () => runState(["hook", "bash"], JSON.stringify({ session_id: "p1", cwd: work, tool_input: { command: "git push origin main" } }));
  assert.equal(hook().hookSpecificOutput.permissionDecision, "deny");
  const report = preflight(work, { session: "p1" });
  assert.equal(report.ok, true);
  assert.equal(report.author.email, DEV.email);
  assert.equal(report.author.source, "git config");
  assert.equal(report.unpushed.length, 1);
  assert.equal(report.pushAllowedByHook, true);
  assert.equal(hook(), undefined);
  commit(work, "a.txt", "three\n", "app: third", DEV);
  assert.equal(hook().hookSpecificOutput.permissionDecision, "deny", "a new HEAD needs a new preflight");
  assert.notEqual(sh(work, ["rev-parse", "HEAD"]), head);
});

test("an assistant author, committer or trailer blocks", () => {
  const work = repo();
  commit(work, "a.txt", "two\n", `app: second\n\n${TRAILER}`, BOT);
  const report = preflight(work);
  assert.equal(report.ok, false);
  assert.deepEqual(ids(report).sort(), ["attribution", "author", "committer"]);
});

test("with an assistant in git config, a history with one human names the author", () => {
  const work = repo({ config: BOT });
  const report = preflight(work);
  assert.equal(report.gitConfig.assistant, true);
  assert.equal(report.author.email, DEV.email);
  assert.match(report.author.source, /only human author/);
});

test("with an assistant in git config and two humans in history, the author is unknown", () => {
  const work = repo({ config: BOT });
  commit(work, "b.txt", "x\n", "app: other", { name: "Pat Human", email: "pat@example.com" });
  const report = preflight(work);
  assert.equal(report.ok, false);
  assert.ok(ids(report).includes("author-unknown"));
  assert.equal(preflight(work, { author: "Dev Person <dev@example.com>" }).author.source, "the request");
});

test("a secret blocks without being repeated, and only the user's acceptance lifts it", () => {
  const work = repo();
  const key = "AKIA" + "IOSFODNN7EXAMPLE";
  commit(work, "config.js", `export const key = "${key}";\n`, "app: config", DEV);
  const report = preflight(work);
  assert.equal(report.ok, false);
  const finding = report.findings.find((f) => f.id === "secret:config.js:1");
  assert.ok(finding);
  assert.ok(!JSON.stringify(report).includes(key));
  assert.equal(preflight(work, { accept: ["secret:config.js:1"] }).ok, true);
});

test("a credentials file and a conflict marker block; an identity problem cannot be accepted", () => {
  const work = repo();
  commit(work, ".env", "A=1\n", "app: env", DEV);
  commit(work, "b.txt", "<<<<<<< HEAD\nx\n", "app: oops", BOT);
  const report = preflight(work, { accept: ["file:.env", "conflict:b.txt:1", "author:" + sh(work, ["rev-parse", "--short=7", "HEAD"])] });
  assert.equal(report.ok, false);
  assert.deepEqual(report.findings.filter((f) => f.accepted).map((f) => f.id).sort(), ["conflict:b.txt:1", "file:.env"]);
});

test("a branch behind its upstream blocks", () => {
  const work = repo();
  const other = mkdtempSync(join(tmpdir(), "ship-other-"));
  sh(other, ["clone", "-q", sh(work, ["remote", "get-url", "origin"]), "."]);
  commit(other, "c.txt", "x\n", "app: theirs", DEV);
  sh(other, ["push", "-q", "origin", "main"]);
  sh(work, ["fetch", "-q", "origin", "main"]);
  const report = preflight(work);
  assert.equal(report.repository.behind, 1);
  assert.ok(ids(report).includes("behind"));
});

test("a detached HEAD blocks", () => {
  const work = repo();
  sh(work, ["checkout", "-q", "--detach"]);
  assert.ok(ids(preflight(work)).includes("detached"));
});

test("a repository that merges through pull requests warns about a direct push to its default branch", () => {
  const work = repo();
  for (let i = 0; i < 6; i += 1) commit(work, "a.txt", `${i}\n`, `feat: thing ${i} (#${i + 1})`, DEV);
  sh(work, ["push", "-q", "origin", "main"]);
  commit(work, "a.txt", "direct\n", "feat: direct", DEV);
  const report = preflight(work);
  assert.equal(report.repository.pullRequestFlow, true);
  assert.equal(report.ok, true);
  assert.ok(ids(report).includes("direct-to-default"));
});

test("clean re-authors assistant commits, strips attribution, keeps dates and leaves good commits alone", () => {
  const work = repo({ config: BOT });
  const good = commit(work, "a.txt", "two\n", "app: by a person", DEV);
  commit(work, "a.txt", "three\n", `app: by an assistant\n\nBody stays.\n\n${TRAILER}`, BOT, "2020-01-02T03:04:05+00:00");
  writeFileSync(join(work, "a.txt"), "three\nuncommitted\n");
  const result = clean(work, { author: "Dev Person <dev@example.com>" });
  assert.equal(result.rewritten, 1);
  assert.equal(sh(work, ["rev-parse", "HEAD~1"]), good, "the commit before the first dirty one is untouched");
  assert.equal(sh(work, ["log", "-1", "--format=%an <%ae>|%cn <%ce>|%aI|%B"]).trim(), "Dev Person <dev@example.com>|Dev Person <dev@example.com>|2020-01-02T03:04:05+00:00|app: by an assistant\n\nBody stays.");
  assert.equal(sh(work, ["status", "--porcelain"]), "M a.txt", "uncommitted work survives the rewrite");
  assert.equal(preflight(work, { author: "Dev Person <dev@example.com>" }).ok, true);
});

test("clean refuses a commit that is already on a remote", () => {
  const work = repo();
  commit(work, "a.txt", "two\n", `app: pushed\n\n${TRAILER}`, BOT);
  sh(work, ["push", "-q", "origin", "main"]);
  assert.equal(clean(work, { author: "Dev Person <dev@example.com>" }).rewritten, 0);
  assert.throws(() => clean(work, { author: "Dev Person <dev@example.com>", base: "HEAD~1" }), /already on a remote/);
  assert.equal(clean(work, { author: "Dev Person <dev@example.com>", base: "HEAD~1", allowPushed: true }).rewritten, 1);
});

test("clean refuses an assistant as the author", () => {
  assert.throws(() => clean(repo(), { author: "Claude <noreply@anthropic.com>" }), /assistant identity/);
});
