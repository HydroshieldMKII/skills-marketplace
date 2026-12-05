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

## `/forge:autobuild [fast|regular] <task>`

Builds a feature or a new project end to end:

**plan → plan review → implement → compact → code review → design review → verify → report**

- **fast** asks nothing and logs every choice it makes. **regular** forwards real design questions to you.
- Pipeline depth scales with task size.
- Optional delegation to parallel subagents, with a model picked per task.
- Plans and review reports go to the project's `docs/` folder.
- Never commits or pushes unless your request allows it, and never adds AI attribution.
- In Claude Code, hooks enforce the above: no stopping between stages, no questions in fast mode, no commit you did not allow.

In Cline there are no hooks, no model choice per subagent, and no bug or security review.

## Plugins

autobuild hands each stage to one of these. If one is missing, it uses an installed alternative or skips the stage, and says so in the report.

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

Add a skill at `skills/<name>/SKILL.md`. It is picked up automatically.

```
claude plugin validate .
claude plugin eval . --scaffold --allow-tools Write Edit Bash Agent
node --test scripts/install-cline.test.mjs skills/autobuild/scripts/run-state.test.mjs
```

Evals are real, billed runs.
