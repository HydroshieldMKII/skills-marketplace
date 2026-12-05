# forge

A marketplace of custom skills for Claude Code and Cline.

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

This installs the forge skills and the recommended plugins' skills into `~/.cline/skills`. Re-run it to update. Requires Node 18+.

## Skills

### `/forge:autobuild [fast|regular] <task>`

Builds a feature or a new project end to end:

**plan → plan review → implement → code review → design review → verify → report**

- **regular** forwards real design questions to you. **fast** decides everything and logs each choice.
- In Claude Code, plugin hooks hold the run to its mode: it cannot stop between stages, fast mode cannot prompt you, and the mode survives compaction. Needs Node 18+.
- Pipeline depth scales with task size, and every optional step runs only when its trigger applies.
- Optional delegation: the main agent orchestrates while haiku, sonnet or opus subagents, picked per task, work in parallel from the plan's dependencies.
- Plans and review reports go to the project's `docs/` folder.
- Never commits or pushes unless your request allows it for that run, and never adds AI attribution.

In Cline, fresh-eyes plan review needs subagents (Cline CLI or Desktop, not the VS Code extension). The mode hooks, model tiering and Claude Code's built-in reviews (the security review, and the code review that stands in for a missing ponytail) are not available there.

## Recommended plugins

autobuild orchestrates these plugins. If one is missing, autobuild asks before it starts whether to continue without it, then uses an installed alternative where one exists, or skips that stage and reports it.

| Plugin | Role |
|---|---|
| [egm](https://github.com/google/elephant-goldfish-model) | Plan standards and fresh-eyes plan review |
| [ponytail](https://github.com/DietrichGebert/ponytail) | Minimal code, code review, compaction |
| [impeccable](https://github.com/pbakaus/impeccable) | UI design, motion, audit, polish |
| [taste-skill](https://github.com/Leonxlnx/taste-skill) | Landing and marketing pages |
| [unslop](https://github.com/heydamir/unslop) | Removes the generic AI look |

In Claude Code, install them with the commands below. In Cline, the install script fetches them for you.

```
/plugin marketplace add google/elephant-goldfish-model
/plugin marketplace add DietrichGebert/ponytail
/plugin marketplace add pbakaus/impeccable
/plugin marketplace add Leonxlnx/taste-skill
/plugin marketplace add heydamir/unslop
/plugin install egm@egm
/plugin install ponytail@ponytail
/plugin install impeccable@impeccable
/plugin install taste-skill@taste-skill
/plugin install unslop@heydamir
```

autobuild also uses these when they are present. Install them from the Claude plugin directory; the built-in ones ship with Claude Code. In Cline, the install script fetches the engineering and theme-factory skills.

| Plugin | Role |
|---|---|
| [engineering](https://github.com/anthropics/knowledge-work-plugins) | Test strategy for large work, root-cause debugging |
| [graph-indexer](https://github.com/maquinatech/graph-indexer) | Change impact before planning, picking the tests to run |
| `anthropic-skills:theme-factory` | Theme for a standalone deck, doc or page |
| `security-review` (built in) | Security review of risk-bearing changes |
| `code-review`, `simplify` (built in) | Code review and compaction when ponytail is missing |

## Development

Add a skill at `skills/<name>/SKILL.md`. It is picked up automatically.

```
claude plugin validate .
claude plugin eval . --scaffold --allow-tools Write Edit Bash Agent
node --test scripts/
```

Evals are real, billed runs. On Windows, cases that need a shell are refused, because shell tools can't be sandboxed there.
