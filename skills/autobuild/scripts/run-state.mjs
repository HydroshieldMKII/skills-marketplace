#!/usr/bin/env node
// Run state of an autobuild run, and the Claude Code hooks that enforce it.
//
// The skill calls:   run-state.mjs set <session> <fast|regular> [commit] [push] [pr]
//                    run-state.mjs wait <session>     (before a stop the contract allows)
//                    run-state.mjs done <session>     (before the final report)
// hooks/hooks.json calls:  run-state.mjs hook <stop|ask|bash|prompt|compact>   (event JSON on stdin)
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const dir = process.env.FORGE_AUTOBUILD_STATE_DIR || join(homedir(), ".claude", "forge-autobuild");
const file = (id) => join(dir, `${String(id).replace(/[^\w-]/g, "_")}.json`);
const self = `node "${fileURLToPath(import.meta.url)}"`;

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

const commands = (id) =>
  `Before a stop the contract allows (a hard-to-undo action, a pause the user asked for, or in regular mode a real decision question), run \`${self} wait ${id}\` and then stop. ` +
  `When the Stage 6 report is the only thing left, or the user abandoned the run, run \`${self} done ${id}\`.`;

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
      reason: `The autobuild run (${state.mode} mode) is not finished. ${rule} If you lost track, re-read progress.md. ${commands(id)}`,
    };
  },

  // AskUserQuestion: fast mode asks nothing once intake is over.
  ask({ session_id: id }) {
    const state = read(id);
    if (!state || state.status !== "running" || state.mode !== "fast") return;
    return {
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason: `Autobuild is in fast mode: pick the best option yourself and write it in the decisions log. ${commands(id)}`,
      },
    };
  },

  // Bash: commit, push and pull request only when the request allowed them.
  // Runs in subagents too, which is the point: a brief cannot enforce this.
  bash({ session_id: id, tool_input }) {
    const state = read(id);
    if (!state) return;
    const command = tool_input?.command || "";
    const git = command.match(/\bgit\b(?:\s+-\S+(?:\s+[^-\s]\S*)?)*\s+(commit|push)\b/)?.[1];
    const action = git || (/\bgh\s+pr\s+create\b/.test(command) ? "pr" : undefined);
    if (!action || state.allow?.includes(action)) return;
    return {
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason: `The request for this autobuild run did not allow "${action}". Leave the change uncommitted for the user to review and say so in the report.`,
      },
    };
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
      `An autobuild run is in progress in ${state.mode} mode. Re-read progress.md, plan.md and the autobuild SKILL.md before continuing` +
      (state.mode === "fast" ? ", and do not ask the user anything or stop between stages. " : ". ") +
      commands(id)
    );
  },
};

export function run(argv, stdin, now = Date.now()) {
  const [command, a, b, ...allow] = argv;
  if (command === "hook") return hooks[a]?.(JSON.parse(stdin || "{}"), now);
  if (!a || a.includes("$")) throw new Error("run-state: missing session id");
  if (command === "set") {
    if (b !== "fast" && b !== "regular") throw new Error("run-state: mode must be fast or regular");
    if (allow.some((x) => !["commit", "push", "pr"].includes(x))) throw new Error("run-state: allow only commit, push, pr");
    write(a, { mode: b, status: "running", allow });
  } else if (command === "wait") {
    const state = read(a);
    if (state) write(a, { ...state, status: "waiting" });
  } else if (command === "done") {
    rmSync(file(a), { force: true });
  } else {
    throw new Error("run-state: usage: set <session> <fast|regular> [commit] [push] [pr] | wait <session> | done <session>");
  }
  return `autobuild run state: ${command}`;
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
