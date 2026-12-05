#!/usr/bin/env node
// Run state of a forge pipeline run (autobuild, autofix, autoreview, ship), and the
// Claude Code hooks that hold the run to its contract.
//
// A skill calls:
//   run-state.mjs set <session> <skill> <fast|regular> [commit] [push] [pr] [readonly]
//   run-state.mjs wait <session>     (before a stop the contract allows)
//   run-state.mjs done <session>     (before the final report)
// hooks/hooks.json calls:
//   run-state.mjs hook <stop|ask|bash|edit|prompt|compact>   (event JSON on stdin)
import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const dir = process.env.FORGE_STATE_DIR || join(homedir(), ".claude", "forge", "runs");
const file = (id) => join(dir, `${String(id).replace(/[^\w-]/g, "_")}.json`);
const self = `node "${fileURLToPath(import.meta.url)}"`;
const ship = `node "${fileURLToPath(new URL("../../ship/scripts/ship.mjs", import.meta.url))}"`;

const SKILLS = ["autobuild", "autofix", "autoreview", "ship"];
const FLAGS = ["commit", "push", "pr", "readonly"];

// A stop blocked this many times in a row is let through, so a model that
// cannot continue is never trapped.
const MAX_BLOCKS = 3;
const IN_A_ROW_MS = 120_000;

const read = (id) => {
  try {
    return JSON.parse(readFileSync(file(id), "utf8"));
  } catch {
    return undefined;
  }
};
const write = (id, state) => {
  mkdirSync(dir, { recursive: true });
  writeFileSync(file(id), JSON.stringify(state));
};

// A run that was paused or cut off never calls `done`. Its file is harmless (a
// session id is not reused) but would stay forever, so each `set` sweeps old ones.
const STALE_MS = 7 * 24 * 60 * 60 * 1000;
function sweep(now) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (name.endsWith(".json") && now - statSync(path).mtimeMs > STALE_MS) rmSync(path, { force: true });
  }
}

// Called by ship.mjs when a preflight passes: the push hook lets this HEAD through.
export function recordPreflight(id, head) {
  const state = read(id);
  if (state) write(id, { ...state, preflight: head });
  return Boolean(state);
}

const commands = (id) =>
  `Before a stop the contract allows (a hard-to-undo action, a pause the user asked for, a stop the skill lists, or in regular mode a real decision question), run \`${self} wait ${id}\` and then stop. ` +
  `When the final report is the only thing left, or the user abandoned the run, run \`${self} done ${id}\`.`;

const deny = (reason) => ({
  hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: reason },
});

const hooks = {
  // The model tried to end its turn.
  stop({ session_id: id }, now) {
    const state = read(id);
    if (!state || state.status !== "running") return;
    const blocks = now - (state.lastBlock || 0) < IN_A_ROW_MS ? (state.blocks || 0) + 1 : 1;
    if (blocks > MAX_BLOCKS) return;
    write(id, { ...state, blocks, lastBlock: now });
    const rule =
      state.mode === "fast"
        ? "Fast mode never waits for feedback: a status update or a finished stage is not a stopping point. Decide, log the choice, and start the next stage now."
        : "Regular mode stops only for a real decision question. A finished stage or a \"proceed?\" checkpoint is not one: start the next stage now.";
    return {
      decision: "block",
      reason: `The ${state.skill} run (${state.mode} mode) is not finished. ${rule} If you lost track, re-read the ${state.skill} SKILL.md and its progress file. ${commands(id)}`,
    };
  },

  // AskUserQuestion: fast mode asks nothing while the run is running.
  ask({ session_id: id }) {
    const state = read(id);
    if (!state || state.status !== "running" || state.mode !== "fast") return;
    return deny(`This ${state.skill} run is in fast mode: pick the best option yourself and log it. ${commands(id)}`);
  },

  // Bash: commit, push and pull request only when the request allowed them, and a
  // push only for a HEAD that passed preflight. Runs in subagents too, which is the
  // point: a brief cannot enforce this.
  bash({ session_id: id, tool_input, cwd }) {
    const state = read(id);
    if (!state) return;
    const command = tool_input?.command || "";
    const git = command.match(/\bgit\b(?:\s+-\S+(?:\s+[^-\s]\S*)?)*\s+(commit|push)(?=[\s;&|)]|$)/)?.[1];
    const action = git || (/\bgh\s+pr\s+create\b/.test(command) ? "pr" : undefined);
    if (!action) return;
    if (!state.allow?.includes(action))
      return deny(`The request for this ${state.skill} run did not allow "${action}". Leave the change as it is for the user and say so in the report.`);
    if (action !== "push") return;
    let head;
    try {
      head = execFileSync("git", ["rev-parse", "HEAD"], { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
    } catch {}
    if (head && state.preflight === head) return;
    return deny(
      `This push has not passed preflight. From the repository root, run \`${ship} preflight --session ${id}\`, fix what it reports, then push from that same directory without \`cd\` or \`-C\`.`,
    );
  },

  // Edit, Write, NotebookEdit: a read-only run changes no file.
  edit({ session_id: id }) {
    const state = read(id);
    if (state?.allow?.includes("readonly")) return deny(`This ${state.skill} run is read-only: report the finding instead of changing a file.`);
  },

  // The user answered: a waiting run is running again.
  prompt({ session_id: id }) {
    const state = read(id);
    if (state) write(id, { ...state, status: "running", blocks: 0 });
  },

  // After compaction the mode is the first thing to drop out of context.
  compact({ session_id: id }) {
    const state = read(id);
    if (!state) return;
    return (
      `A forge ${state.skill} run is in progress in ${state.mode} mode. Re-read the ${state.skill} SKILL.md and its progress file before continuing` +
      (state.mode === "fast" ? ", and do not ask the user anything or stop between stages. " : ". ") +
      commands(id)
    );
  },
};

export function run(argv, stdin, now = Date.now()) {
  const [command, a, ...rest] = argv;
  if (command === "hook") return hooks[a]?.(JSON.parse(stdin || "{}"), now);
  const usage = `run-state: usage: set <session> <${SKILLS.join("|")}> <fast|regular> [${FLAGS.join("] [")}] | wait <session> | done <session>`;
  if (!a || a.includes("$")) throw new Error("run-state: missing session id");
  if (command === "set") {
    const [skill, mode, ...allow] = rest;
    if (!SKILLS.includes(skill) || !["fast", "regular"].includes(mode) || allow.some((x) => !FLAGS.includes(x))) throw new Error(usage);
    write(a, { skill, mode, status: "running", allow });
    sweep(now);
  } else if (command === "wait") {
    const state = read(a);
    if (state) write(a, { ...state, status: "waiting" });
  } else if (command === "done") {
    rmSync(file(a), { force: true });
  } else {
    throw new Error(usage);
  }
  return `forge run state: ${command}`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    const isHook = process.argv[2] === "hook";
    const out = run(process.argv.slice(2), isHook ? readFileSync(0, "utf8") : "");
    if (out !== undefined) console.log(typeof out === "string" ? out : JSON.stringify(out));
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
