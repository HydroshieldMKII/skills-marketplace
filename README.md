# forge

A private Claude Code marketplace of custom skills.

## Install

```
/plugin marketplace add HydroshieldMKII/skills-marketplace
/plugin install forge@skills-marketplace
```

Requires git access to this private repo (`gh auth login && gh auth setup-git`). Update with `/plugin marketplace update skills-marketplace`.

## Skills

### `/forge:autobuild [fast|regular] <task>`

Builds a feature or a new project end to end:

**plan → plan review → implement → code review → design review → verify → report**

- **regular** forwards real design questions to you. **fast** decides everything and logs each choice.
- Pipeline depth scales with task size, and every optional step runs only when its trigger applies.
- Optional sonnet/opus agent tiering, with parallel agents scheduled from the plan's dependencies.
- Plans and review reports go to the project's `docs/` folder.

## Recommended plugins

autobuild orchestrates these plugins. If one is missing, its stage is skipped and reported.

| Plugin | Role |
|---|---|
| [egm](https://github.com/google/elephant-goldfish-model) | Plan standards and fresh-eyes plan review |
| [ponytail](https://github.com/DietrichGebert/ponytail) | Minimal code, code review, compaction |
| [impeccable](https://github.com/pbakaus/impeccable) | UI design, audit, polish |
| [emil](https://github.com/emilkowalski/skills) | Animation and motion review |
| [taste-skill](https://github.com/Leonxlnx/taste-skill) | Landing and marketing pages |
| [unslop](https://github.com/heydamir/unslop) | Removes the generic AI look |

```
/plugin marketplace add google/elephant-goldfish-model
/plugin marketplace add DietrichGebert/ponytail
/plugin marketplace add pbakaus/impeccable
/plugin marketplace add emilkowalski/skills
/plugin marketplace add Leonxlnx/taste-skill
/plugin marketplace add heydamir/unslop
/plugin install egm@egm
/plugin install ponytail@ponytail
/plugin install impeccable@impeccable
/plugin install emil@emilkowalski
/plugin install taste-skill@taste-skill
/plugin install unslop@heydamir
```

## Development

Add a skill at `skills/<name>/SKILL.md`. It is picked up automatically.

```
claude plugin validate .
claude plugin eval . --scaffold --allow-tools Write Edit Bash Agent
```

Evals are real, billed runs. On Windows, cases that need a shell are refused, because shell tools can't be sandboxed there.
