# skills-marketplace

Private marketplace of custom and popular LLM coding skills.

## Install

```
/plugin marketplace add HydroshieldMKII/skills-marketplace
/plugin install hydro@skills-marketplace
```

The repo is private, so the machine needs git access to it (for example `gh auth login`).

## Skills

| Skill | What it does |
|---|---|
| `hydro:autobuild` | Builds a feature or a new project autonomously: plan, fresh-eyes plan review, implementation, code review and compaction, then design, motion and theme review. |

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
