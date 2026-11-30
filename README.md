# skills-marketplace

Private marketplace of custom and popular LLM coding skills.

## Install

```
/plugin marketplace add HydroshieldMKII/skills-marketplace
/plugin install forge@skills-marketplace
```

The repo is private, so the machine needs git access to it: run `gh auth login`, then `gh auth setup-git` so background update checks can authenticate too.

The plugin sets no `version`, so every push to `main` is an update. Pull it with `/plugin marketplace update skills-marketplace`.

## Skills

| Skill | What it does |
|---|---|
| `forge:autobuild` | Run it by typing `/forge:autobuild [fast or regular] <what to build>`; it does not start on its own. Builds a feature or a new project autonomously: plan, fresh-eyes plan review, implementation, code review and compaction, then design, motion and theme review. |

To add a skill, create `skills/<name>/SKILL.md`. It is picked up automatically.

## Plugins autobuild relies on

autobuild only orchestrates; the work is done by these plugins. A missing one means its stage is skipped and reported.

| Plugin | Marketplace repo | Used for |
|---|---|---|
| `egm` | `google/elephant-goldfish-model` | Plan standards and fresh-eyes plan review |
| `ponytail` | `DietrichGebert/ponytail` | Minimal implementation, code review, compaction |
| `impeccable` | `pbakaus/impeccable` | UI planning, audit, critique, polish |
| `emil` | `emilkowalski/skills` | Animation, gestures, motion review |
| `taste-skill` | `Leonxlnx/taste-skill` | Landing and marketing pages |
| `unslop` | `heydamir/unslop` | Removing the generic AI look |

It also uses these when present, each only when its trigger applies: `security-review` (risk-bearing changes), `engineering:testing-strategy` (large or risk-bearing work), `engineering:debug` (a check that keeps failing), and the graph-indexer plugin (changes to code other code relies on).

## Recommended plugins

Install the six plugins above for the full pipeline. They are not declared as hard dependencies: a plugin with an unresolvable dependency fails to load without an error, and autobuild already skips any stage whose plugin is missing.

```
/plugin marketplace add google/elephant-goldfish-model
/plugin marketplace add DietrichGebert/ponytail
/plugin marketplace add pbakaus/impeccable
/plugin marketplace add emilkowalski/skills
/plugin marketplace add Leonxlnx/taste-skill
/plugin marketplace add heydamir/unslop
```

## Tests

`evals/` holds three test cases for autobuild. With Claude Code 2.1.269 or later, from the repo root:
`claude plugin eval . --scaffold --allow-tools Write Edit Bash Agent`. These are real, billed runs.
On Windows the CLI refuses cases that grant a shell (no sandbox), so run `standard-feature-fast-mode` by hand or on macOS/Linux.
