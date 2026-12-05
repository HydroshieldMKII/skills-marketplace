# Running autobuild in Cline

SKILL.md is written for Claude Code. Everything in it applies in Cline,
including the operating contract, with these substitutions.

## Tools

| SKILL.md says | In Cline |
|---|---|
| invoke a skill such as `ponytail:ponytail-review` | load it with the `skills` tool by its bare name: `ponytail-review`. Drop the `plugin:` prefix everywhere. |
| Agent tool, subagent of a given type | `spawn_agent` (see Reviewers below) |
| ask the user | `ask_question` |
| `~/.claude/plugins/installed_plugins.json` | not used: see Plugin roots |
| "Register the run" and `run-state.mjs` | not used: Cline has no hooks, so the mode rests on the operating contract alone |

## Plugin roots

`scripts/install-cline.mjs` clones the specialist repositories into
`~/.cline/forge/`. Use this path:

- `<egm-root>` = `~/.cline/forge/egm`

If a folder is missing, the user has not run the installer: treat that
specialist as missing.

## Reviewers

Cline has no EGM agent types. Start each reviewer with `spawn_agent` and give
it only this task, so it reads the plan with fresh eyes:

> You are a read-only reviewer. Do not edit files or run commands that
> change files. Read your persona at `<egm-root>/agents/<persona>.md` and the
> standard at `<egm-root>/resources/document_standards/<standard>.md`, then
> review `<plan path>` against them. Return your findings as text, each with
> a severity.

| SKILL.md agent type | `<persona>` |
|---|---|
| `egm:egm-zoom-out` | `zoom_out` |
| `egm:egm-implementation-readiness` | `implementation_readiness` |
| `egm:egm-comprehension` | `comprehension` |
| `egm:egm-design` | `design_critic` |
| `egm:egm-structural` | `structural` |
| `egm:egm-style` | `style` |
| `egm:egm-codebase-details` | `codebase_details` |
| `egm:egm-inventive-catalyst` | `inventive_catalyst` |

For large work, follow `<egm-root>/skills/egm-review/SKILL.md` the same way,
and `<egm-root>/skills/egm-review-loop/SKILL.md` when SKILL.md calls for a
loop, using `spawn_agent` wherever they say to spawn a reviewer. Never review the
plan yourself.

Subagents exist only in the Cline CLI and Cline Desktop. In the VS Code or
JetBrains extension:

- skip Stage 2 and say so in the report: a review in the same context is
  not a fresh-eyes review;
- do not ask the delegation question, and keep delegation off.

## Delegation and parallel agents

Cline cannot choose a model per subagent. Still ask the delegation question,
without the model part; a yes turns delegation on and every rule in
`delegation.md` (next to this file) applies, with `spawn_agent` and the
session's model for every agent. In its tier table, ignore the Model and
Effort columns, but keep the rows that say no agent or main session. Without the Agent tool's worktree isolation, use `git worktree add`
when the user allowed commits. A finished agent cannot be continued, so
have a prep agent write its notes to a file and hand that file to the
builder. A running agent cannot be messaged either: when pausing, let
writers finish, or mark them "state unknown, inspect its files".

Approving a `spawn_agent` call approves everything that subagent does, so
give each agent exact files and the operating contract in its brief.
Subagents get no MCP tools, so run graph-indexer checks yourself.

## Plan and Act modes

Stages 0 to 2 work in Plan mode. Stage 3 onward needs Act mode. If you are
still in Plan mode when Stage 3 starts, ask the user to switch, in both
pipeline modes, because you cannot switch yourself.

## Not available in Cline

`security-review`, `code-review`, `simplify` and the `run` skill are Claude
Code features. Treat them as missing specialists:

- **Security review:** skip it and list it under "Skipped or not done".
- **`code-review` and `simplify`:** when ponytail is missing, skip the
  code review and the compaction pass, run the rest of Stage 4 step 1, and
  open the report with that.
- **Running the app:** use the project's own dev-server command.

Load `engineering:debug`, `engineering:testing-strategy` and
`anthropic-skills:theme-factory` as `debug`, `testing-strategy` and
`theme-factory`.
