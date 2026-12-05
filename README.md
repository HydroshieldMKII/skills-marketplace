# forge

Custom skills for Claude Code and Cline. Requires Node 18+.

## Install

**Claude Code**

```
/plugin marketplace add HydroshieldMKII/skills-marketplace
/plugin install forge@skills-marketplace
```

Update with `/plugin marketplace update skills-marketplace`.

**Cline**

```
git clone https://github.com/HydroshieldMKII/skills-marketplace.git
node skills-marketplace/scripts/install-cline.mjs
```

Re-run the script to update. It also installs the plugins below.

## Skills

| Skill | Does |
|---|---|
| `/forge:autobuild [fast\|regular] <task>` | Builds a feature or a new project: plan, plan review, implement, review, verify |
| `/forge:autofix [fast\|regular] <bug>` | Fixes a bug: reproduce, root cause, smallest fix, regression test, review, verify |
| `/forge:autoreview [fast\|regular\|report] [target]` | Reviews a change that already exists and fixes the defects it can prove |
| `/forge:ship [commit\|push\|pr]` | Commits, pushes and opens a pull request, with you as the only author |

- **fast** asks nothing and logs every choice. **regular** forwards real decisions to you. autobuild asks which one you want; the other three run fast unless you say otherwise.
- Nothing is committed or pushed unless your request allows it, and nothing ever carries AI attribution.
- In Claude Code, hooks enforce this: no stopping between stages, no questions in fast mode, no commit you did not allow, no push that has not passed ship's preflight.
- autobuild, autofix and autoreview can be undone: each snapshots the working tree first and reports the command that takes its changes back out.

**autobuild** scales its pipeline with the size of the task, can delegate to parallel subagents with a model picked per task, and writes its plan and review reports to the project's `docs/` folder.

**autofix** never patches a bug it could neither reproduce nor prove. When that happens it ends with what it tried and the evidence that would settle it.

**autoreview** reviews what the current branch adds, or the target you name: `uncommitted`, a path, a branch, a range or a pull request number. It reports only, and changes nothing, when you say `report` or when the target is not checked out.

**ship** takes the author from your request, then git config, then the history. It stops and asks before it guesses a name, ships a possible credential, pushes over failing checks, or forces anything.

In Cline there are no hooks, no model choice per subagent, and no bug or security review.

## Plugins

The skills hand their stages to these. If one is missing, the run uses an installed alternative or skips the stage, and says so in the report.

| Plugin | Role |
|---|---|
| [egm](https://github.com/google/elephant-goldfish-model) | Plan standards and fresh-eyes plan review |
| [ponytail](https://github.com/DietrichGebert/ponytail) | Minimal code, compaction review |
| [impeccable](https://github.com/pbakaus/impeccable) | UI design, motion, audit, polish |
| [taste-skill](https://github.com/Leonxlnx/taste-skill) | Landing and marketing pages |

```
/plugin marketplace add google/elephant-goldfish-model
/plugin marketplace add DietrichGebert/ponytail
/plugin marketplace add pbakaus/impeccable
/plugin marketplace add Leonxlnx/taste-skill
/plugin install egm@egm
/plugin install ponytail@ponytail
/plugin install impeccable@impeccable
/plugin install taste-skill@taste-skill
```

It also uses Claude Code's built-in `code-review`, `security-review` and `simplify`.

## Development

Add a skill at `skills/<name>/SKILL.md`. It is picked up automatically. `skills/autobuild` holds what the skills share: the hook script, the snapshot script, and the review and Cline references.

```
claude plugin validate .
claude plugin eval . --scaffold --allow-tools Write Edit Bash Agent
node --test scripts/*.test.mjs skills/*/scripts/*.test.mjs
```

Evals are real, billed runs.
