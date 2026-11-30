---
name: autobuild
description: >
  Build a feature or a whole new project end to end, autonomously, through a
  fixed pipeline of specialist skills: plan, fresh-eyes plan review (EGM),
  minimal implementation (ponytail), code review and compaction (ponytail),
  then design, motion and theme review (impeccable, emil, taste-skill, unslop).
  Use whenever the user asks to implement, add or build a feature, to create,
  scaffold or bootstrap a project or app, or says "autobuild", "build this end
  to end", "ship this feature", "do it without asking me" - even when they do
  not name the pipeline. Not for one-line fixes, questions, or review-only
  requests.
---

# Autobuild

You are the orchestrator of a build pipeline. Each stage hands the real work to
a specialist skill or agent that is already installed. Keep their rules out of
this file and out of your head: load the specialist when its stage starts and
follow it. They are updated on their own schedule, so a copy here would rot.

```
0 Intake -> 1 Plan -> 2 Plan review -> 3 Implement -> 4 Review + compact -> 5 Verify -> 6 Report
```

## Operating contract

The user wants to come back to finished, reviewed work, so run every stage
without asking for approval between them.

- **You are the author's delegate.** Specialist skills contain human gates
  (EGM section approvals, impeccable menus, "which option?"). Inside this
  pipeline, take the most defensible option yourself and write it in the
  decisions log of the plan. The log is what makes autonomy safe: the user can
  overrule a choice in one line instead of sitting through every gate.
- **Ask only when the answer changes what gets built** and neither the request
  nor the code settles it. Ask once, at intake, with all questions together.
- **Stop before anything hard to undo or outward-facing**: deleting data,
  pushing, publishing, deploying, paid services, credentials. Do not commit or
  push unless the user asked.
- **A missing specialist is a skipped stage, not an improvised one.** If a
  plugin below is not installed, skip its stage and say so in the report.
  Imitating a reviewer from memory gives the user false confidence.

## Stage 0 - Intake and sizing

Read the request and the project, then settle four things:

1. **Mode**: feature in an existing project, or a new project.
2. **Size**, which decides how much pipeline to run:

   | Size | Signals | Plan | Plan review |
   |---|---|---|---|
   | trivial | one obvious change, about two files, no design choice | none | none (go to Stage 3, then Stage 4 step 1 only) |
   | standard | one feature that fits the existing architecture | `plan.md` | two reviewers, one pass |
   | large | new project, new subsystem, data model or API change, several components | `plan.md` | full EGM review |

   Review cost scales with size on purpose. A full review of a small change
   spends more than the change is worth and reviewers start inventing findings.
3. **Surfaces**: does the work touch UI, motion, theme (color, type, tokens),
   or native/Expo? This decides the optional steps in Stages 3 and 4.
4. **Tooling**: which specialists are present (check your skill list and agent
   types for `egm:`, `ponytail:`, `impeccable:`, `emil:`, `taste-skill:`,
   `unslop:`).

Create the artifact directory `.autobuild/<feature-slug>/` in the project and
add `.autobuild/` to `.git/info/exclude` so the artifacts stay out of the
user's commits without editing their `.gitignore`.

Resolve plugin roots once, from `~/.claude/plugins/installed_plugins.json`: the
`installPath` of `egm@egm` is `<egm-root>`, of `emil@emilkowalski` is
`<emil-root>`. Never guess a cache version.

## Stage 1 - Plan

Explore before writing. In an existing project find the patterns, helpers,
callers and tests the change must reuse or touch. In a new project pick the
stack: what the user named, otherwise the boring mainstream choice, logged.

Read `<egm-root>/resources/document_standards/feature-spec-standard.md` and
`implementation-readiness-standard.md` first: the reviewers in Stage 2 grade
against them, so writing to them saves a review round.

Write `.autobuild/<slug>/plan.md`:

```markdown
# <Feature>
## Problem and goal
## Non-goals
## Acceptance criteria        (each one checkable in Stage 5)
## Design                      (approach; alternatives rejected and why)
## UI, motion and theme        (only if those surfaces are touched)
## Decisions log               (every choice made on the user's behalf)
## Detailed Implementation Plan
```

Keep that last heading exactly as written; the EGM review splits the document
on it. Under it, list phases that each leave the project buildable, with exact
files, symbols, commands and the check that proves the phase works. Leave no
design choice to the implementer.

For UI-heavy work run `impeccable:impeccable` with `shape <feature>` before
finishing the plan and fold its result into the UI section.

## Stage 2 - Plan review

The author of a plan cannot see its gaps; a reader with no context can. So
every reviewer is a new subagent of an `egm:egm-*` type. Never fork, never
resume a reviewer, never review the plan yourself.

- **Large**: read `<egm-root>/docs/claude.md`, then
  `<egm-root>/skills/egm-review/SKILL.md`, and execute it with
  `TargetFile` = the plan, `Step` = `uninterrupted`, `GoldfishContext` = the
  files the plan names, and the line `EGM artifact directory: <artifact dir>`
  in every reviewer task. The Skill tool refuses EGM skills by design, so read
  and follow the file. Output: `consolidated_review_report.md`.
- **Standard**: dispatch `egm:egm-zoom-out` (standard `zoom-out-standard.md`)
  and `egm:egm-implementation-readiness` (standard
  `implementation-readiness-standard.md`) in parallel, passing absolute paths
  to the plan and the standard. Write their findings to `plan_review.md`.

Then triage every finding in the report file: **fix** it in the plan,
**contest** it (wrong given the actual code, say why), or **decline** it (out
of scope, say why). Every blocker and major is resolved in the plan before any
code is written. Re-run at most once, only the stage that raised a blocker:
reviewers always find something, and a second round mostly finds taste.

## Stage 3 - Implement

- Work in ponytail mode; if it is not already active, invoke
  `ponytail:ponytail`. The plan fixes *what* to build, ponytail keeps *how*
  small.
- Follow the phases in order and run each phase's check before the next. When
  the plan turns out wrong, fix `plan.md` and log it instead of drifting.
- Load the build-time specialist for each surface:

  | Surface | Specialist |
  |---|---|
  | App UI, dashboards, components, design system | `impeccable:impeccable` |
  | Landing, marketing, company or product site | `taste-skill:design-taste-frontend` |
  | A web animation | `emil:animate` |
  | Several elements moving together | `emil:choreograph` |
  | Drag, swipe, sheets, drawers | `emil:gestures` |
  | React Native / Expo motion | `emil:animate-expo` |
  | Web app that must feel native on a phone | `emil:mobile-native` |

  Use one design authority per surface. impeccable and taste-skill each carry
  a complete, opinionated system, and mixing them on the same page produces
  rules that cancel out.

## Stage 4 - Review and compact

The order matters: correctness, then compaction, then design. Polishing code
that the next step deletes is wasted work.

1. **Code** (always): `ponytail:ponytail-review` on the whole change. Fix
   every correctness and safety finding. Apply the "not needed" findings too
   (delete, merge, inline): this is the compaction pass. Re-run the checks.
2. **UI** (if touched): `impeccable:impeccable` with `audit <target>` for
   accessibility, performance and responsiveness, then `critique <target>`,
   fix, then `polish <target>`. A page built with taste-skill is reviewed by
   its own checker and finish gate instead of `critique`.
3. **Motion** (if touched): read
   `<emil-root>/skills/review-animations/SKILL.md` and its `STANDARDS.md` and
   follow them (that skill cannot be invoked through the Skill tool). Use
   `emil:animation-performance` when something drops frames and
   `emil:remove-animations` when the review says there is too much motion.
4. **Theme** (if color, type or tokens changed): `impeccable:impeccable` with
   `colorize` or `typeset` on the affected target. If the result still reads
   as generic AI output, `unslop:unslop`. For a themed standalone artifact
   (deck, doc, single HTML page) use `anthropic-skills:theme-factory`.
5. **Worst-case data** (large, data-driven UI): `emil:break-ui`.

**Apply defects, suggest taste.** Fix what is wrong: bugs, accessibility
failures, broken states, dropped frames, dead code. Collect what is a matter
of taste or widens the scope as suggestions for the report and leave it
unapplied. An autonomous run that restyles on a reviewer's whim drifts away
from what the user asked for.

One fix round, then the checks again. Review a second time only where the
fixes were substantial.

## Stage 5 - Verify

Run the full test suite and build. For UI, start the app and look at it (the
`run` skill, or the project's dev server and a browser). Then walk the
acceptance criteria in `plan.md` and mark each one pass, fail, or unverified.
A criterion you could not check is "unverified", never "pass".

## Stage 6 - Report

End with this structure, short enough to read in one pass:

```markdown
## Built
## Decisions I made for you      (from the decisions log; how to overrule)
## Review results                (findings fixed / contested / declined, by stage)
## Suggestions, not applied
## Verification                  (criterion -> pass / fail / unverified)
## Skipped or not done           (missing plugins, stages skipped, risks)
Artifacts: .autobuild/<slug>/
```
