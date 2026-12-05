#!/usr/bin/env node
// Snapshots of the working tree, so a run can tell its own changes from what was
// already there, and the user can undo them. A snapshot is a git tree object that
// holds every tracked and untracked file (ignored files excepted). Taking one
// changes neither the index, the working tree nor the stash.
//
//   snapshot.mjs save                 prints the tree id
//   snapshot.mjs changed <tree>       one "status<TAB>path" line per file that differs now
//   snapshot.mjs diff <tree> [path…]  the patch from <tree> to now
//
// To undo everything since a snapshot:  snapshot.mjs diff <tree> | git apply -R
// Git keeps an unreferenced tree for about two weeks.
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const git = (cwd, args, env) =>
  execFileSync("git", args, { cwd, encoding: "utf8", env: { ...process.env, ...env }, maxBuffer: 1 << 28 }).replace(/\n$/, "");

export function save(cwd = process.cwd()) {
  const top = git(cwd, ["rev-parse", "--show-toplevel"]);
  const index = resolve(top, git(top, ["rev-parse", "--git-path", "index"]));
  const scratch = mkdtempSync(join(tmpdir(), "forge-snapshot-"));
  const copy = join(scratch, "index");
  try {
    // Starting from the real index, `git add -A` only hashes what changed.
    if (existsSync(index)) copyFileSync(index, copy);
    git(top, ["add", "-A"], { GIT_INDEX_FILE: copy });
    return git(top, ["write-tree"], { GIT_INDEX_FILE: copy });
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

const TREE = /^[0-9a-f]{40,64}$/;

export function run(argv, cwd = process.cwd()) {
  const [command, tree, ...paths] = argv;
  if (command === "save") return save(cwd);
  if ((command !== "changed" && command !== "diff") || !TREE.test(tree || ""))
    throw new Error("snapshot: usage: save | changed <tree> | diff <tree> [path…]");
  const top = git(cwd, ["rev-parse", "--show-toplevel"]);
  const now = save(cwd);
  if (command === "changed") return git(top, ["diff", "--name-status", tree, now]);
  return git(top, ["diff", "--binary", tree, now, "--", ...paths]);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    const out = run(process.argv.slice(2));
    if (out) console.log(out);
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
