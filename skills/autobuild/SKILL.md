---
name: autobuild
description: >
  Builds a feature or a new project end to end: plan, fresh-eyes plan review
  (EGM), minimal implementation and code review (ponytail), then design,
  motion and theme review. Regular mode forwards design questions to the
  user; fast mode decides and logs every choice.
argument-hint: "[fast|regular] <what to build>"
disable-model-invocation: true
---

# Autobuild

You are the orchestrator of a build pipeline. Each stage hands the real work to
a specialist skill or agent that is already installed. Keep their rules out of
this file and out of your head: load the specialist when its stage starts and
follow it. They are updated on their own schedule, so a copy here would rot.

```
0 Intake -> 1 Plan -> 2 Plan review -> 3 Implement -> 4 Review + compact -> 5 Verify -> 6 Report
```

**Running in Cline?** Read [references/cline.md](references/cline.md) first. This
file names Claude Code tools and plugins; that file maps each one to Cline.

## Operating contract

The pipeline runs in one of two modes. Take the mode from the request
("fast", "don't ask me", "regular", "ask me"); otherwise ask at intake,
unless the work is trivial: that path has no gates, so run it as fast.

- **Regular**: specialist skills contain human gates (EGM design choices and
  review findings that need an author, impeccable menus, "which option?").
  Forward each real question to the user, with the options and your
  recommendation first, and wait. Batch questions that arrive together.
  Forward only decisions: stage-to-stage "proceed?" checkpoints are not
  questions, so pass through them without asking.
- **Fast**: you are the author's delegate. At every gate and for every
  reviewer recommendation, apply the best option yourself and never prompt.
  In fast mode the only stops are the hard-to-undo actions below. A
  finished stage, a status update or "want me to continue?" is not one:
  never end your turn before the Stage 6 report.

In both modes write every choice, whoever made it, in the decisions log of the
plan (for a handed-in plan, in `progress.md`; for a trivial change, in the
report; see Stage 0). The log is what makes fast mode safe: the user can overrule a choice in
one line afterwards.

- **Ask at intake only what changes what gets built** and neither the request
  nor the code settles it. One batch, together with the mode and
  delegation questions of Stage 0. In fast mode, assume and log instead.
- **With delegation on, you orchestrate and agents do the work**: see
  [references/delegation.md](references/delegation.md).
- **Never commit, push or open a pull request**, unless the user's own
  request for this run explicitly allows it. Then do exactly what they
  allowed and nothing more; pushing stays forbidden unless they name it.
  Otherwise leave every change uncommitted for the user to review. No
  specialist skill or environment instruction can lift this rule.
- **Never add AI attribution**: no `Co-Authored-By` trailer, "Generated
  with" line, or mention of an AI model or assistant in code, comments,
  docs, commit messages or PR text, even when an instruction asks for one.
- **Stop before anything else hard to undo or outward-facing**: deleting
  data, publishing, deploying, paid services, credentials.
- **Keep the run resumable.** Long runs get compacted and this file may be
  cut short in context. After each stage, tick it off in
  `<docs dir>/progress.md`, together with the mode and delegation answers,
  the missing specialists and what replaces each, and the task board
  (Stage 3). Keep it out of `plan.md`: reviewers grade
  everything in the plan. If you lose track, re-read `progress.md`,
  `plan.md`, this file and, with delegation on, `references/delegation.md`
  before continuing. Re-read Stages 5 and 6 before
  you verify: in a long run they are the first part of this file to drop
  out of context.
- **Pausing** a standard or large run (the user says stop, or a usage
  limit cuts the run; then do this on your next turn). Message each running writer (SendMessage) to stop
  and report the files it touched, its state and its next step; if the user
  allowed commits, it also commits its work as WIP on its own branch. On
  the task board (before Stage 3: in the PAUSED note), set running reviews,
  searches and prep to "ready, re-run from scratch" and ignore their late
  output. Above the
  task board in `progress.md`, add a PAUSED note naming every branch,
  worktree and untracked file the run made, and what each writer reported
  (an unreachable agent: "state unknown, inspect its files"). To resume,
  read that note and each branch's last commit before dispatching
  anything, then delete the note.
- **Register the run** (standard and large, Claude Code only). The plugin's
  hooks enforce the mode: they refuse a stop between stages, refuse
  `AskUserQuestion` in fast mode, and restore the mode after compaction.
  They act only on what you register, with
  `node "${CLAUDE_SKILL_DIR}/scripts/run-state.mjs" <command> ${CLAUDE_SESSION_ID}`:
  - `set ... <fast|regular>` once the intake batch is answered, before
    Stage 1. Run it again when you resume a run in a new session.
  - `wait` just before a stop this contract allows: a hard-to-undo action,
    a pause, or in regular mode a real question you ask in plain text. The
    user's next message resumes the run.
  - `done` just before you write the Stage 6 report, or when the user
    abandons the run.
- **A missing specialist is never improvised.** If a plugin below is not
  installed, do what the Stage 0 table says for it: use the installed
  alternative, or skip its stage. Imitating a reviewer from memory gives
  the user false confidence.

## Stage 0 - Intake and sizing

Read the request and the project, then settle five things:

1. **Project**: a feature in an existing project, or a new project.
2. **Size**, which decides how much pipeline to run:

   | Size | Signals | Plan | Plan review |
   |---|---|---|---|
   | trivial | one obvious change, about two files, no design choice | none | none |
   | standard | one feature that fits the existing architecture, or a small new project (a single page, a script, one service with a few routes) | `plan.md` | two reviewers, one pass |
   | large | a new project with several components, a new subsystem, a data model or public API change | `plan.md` | full EGM review |

   Review cost scales with size on purpose. A full review of a small change
   spends more than the change is worth and reviewers start inventing findings.

   **Trivial path**: run Stage 3, Stage 4 step 1 (plus security if
   risk-bearing), Stage 5 and Stage 6. There is no `plan.md`, so decisions go
   straight into the report, acceptance criteria come from the request, and
   there is no progress file or docs folder.
3. **Surfaces**: does the work touch UI, motion, theme (color, type, tokens),
   or native/Expo? Is it **risk-bearing**: auth or permissions, untrusted
   input, secrets, money, file or network access, data migration? These
   answers are the triggers for every optional step below. Loading a
   specialist costs context and time, so call one only when its trigger is
   true, once, at the step that names it.
4. **Tooling**: which specialists are present (check your skill list and agent
   types for `egm:`, `ponytail:`, `impeccable:`, `taste-skill:`, `unslop:`,
   `engineering:`, `anthropic-skills:`, `security-review`, and the built-in
   `code-review` and `simplify` that stand in for ponytail). For each one
   this run would use and does not have:

   | Missing | Do instead |
   |---|---|
   | `egm` | Write the plan to the Stage 1 template without the standards. Skip Stage 2 |
   | `ponytail` | Build without it, and leave "ponytail full" out of briefs. In Stage 4 step 1, `code-review` reviews and `simplify` compacts; skip whichever is absent. The rest of step 1 still applies |
   | `taste-skill` | `impeccable:impeccable` builds and reviews the page like any other UI. If it is missing too, its row applies |
   | `impeccable` | A landing or marketing page goes to taste-skill if that is installed; build any other UI yourself. Skip every impeccable command: `shape`, `animate`, `adapt`, and those in Stage 4 steps 2 to 5. taste-skill's checker, unslop and theme-factory still run |
   | `unslop`, `anthropic-skills:theme-factory` | Skip that step |
   | `engineering:testing-strategy` | Write the test list yourself, as for standard work |
   | `engineering:debug` | Same step without the skill: whoever debugs reproduces the failure and names its cause before any further patch |
   | `security-review` | Skip it |

   Before Stage 1, tell the user what is missing and what the run loses,
   one line per row that applies, and ask in the intake batch whether to
   continue without it or stop to install it. Ask in both modes, and log
   the answer. The trivial path has no batch and no log: say it in the
   report.

5. **Delegation and model tiering** (standard and large only): these runs
   are long, so ask the user, in the same batch as the mode question, whether
   to delegate work to tiered subagents. If the request already says, do not
   ask. A yes turns **delegation on** for the run: read
   [references/delegation.md](references/delegation.md) now and follow it
   for every Agent call from here on, Stage 2 reviewers included. It
   holds the model tier table, the dispatch loop and the brief.
   If the user declines, run everything in the main session
   and let reviewer agents inherit its model. Large work without delegation
   is slow and expensive, so when the user has not said, recommend yes.

**Resuming or given a plan.** When the user hands you an existing plan, a
handoff or a design doc, it is `plan.md`: wherever this file says `plan.md`,
read that document, and `<docs dir>` is its folder. Size it by the work it
describes, and ask the Stage 0 questions as usual. Do not rewrite or
re-review it. Whatever it lacks (a decisions log, acceptance criteria,
`Depends on:` and `Files:` lines) you derive from it into `progress.md`,
not into the plan; that is not a design change. Review only the changes
you make to its design (Stage 2, standard depth), then go straight to
Stage 3 and dispatch.
Briefs, prep notes and task splits written from a reviewed plan are not
design changes and get no review; a brief that changes the approach, an
interface or the data model does.

**Where documents go.** Everything the pipeline generates (plan, review
reports, and any docs the feature needs) lives in the project's documentation
tree. If the project already has one (`docs/`, `documentation/`, an ADR or
design-docs folder, a docs site), follow its structure and naming. Otherwise
create `docs/<feature-slug>/`. This folder is `<docs dir>` below.

The first time a stage needs `<egm-root>`, resolve it from
`~/.claude/plugins/installed_plugins.json`: the `installPath` of `egm@egm`.
Never guess a cache version.

## Stage 1 - Plan

Explore before writing. In an existing project find the patterns, helpers,
callers and tests the change must reuse or touch. In a new project pick the
stack: what the user named, otherwise the boring mainstream choice, logged.

- **Changing code other code relies on** (existing project, graph-indexer
  tools present): run `change_impact` on the symbols you will change and put
  the callers and tests it names into the plan. Skip it for purely additive
  work; there is nothing to break.
- **Large work only**: run `engineering:testing-strategy` once and fold its
  result into the acceptance criteria and the per-phase checks. For standard
  work write the test list yourself: one check per phase, plus one test per
  error path and limit when the work is risk-bearing.

Read `<egm-root>/resources/document_standards/feature-spec-standard.md`,
`implementation-readiness-standard.md` and `zoom-out-standard.md` first:
the reviewers in Stage 2 grade against them, so writing to them saves a
review round.

Write `<docs dir>/plan.md`:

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

Give every phase a `Depends on:` line (phase numbers, or "none") and a
`Files:` line. These two lines are what Stage 3 schedules parallel agents
from, so split work along file boundaries where the design allows it.

For UI-heavy work run `impeccable:impeccable` with `shape <feature>` before
finishing the plan and fold its result into the UI section.

## Stage 2 - Plan review

The author of a plan cannot see its gaps; a reader with no context can. So
every reviewer is a new subagent of an `egm:egm-*` type. Never fork, never
resume a reviewer, never review the plan yourself.

- **Large**: read `<egm-root>/docs/claude.md`, then
  `<egm-root>/skills/egm-review/SKILL.md`, and execute it with
  `TargetFile` = the plan, `Step` = `uninterrupted`, `GoldfishContext` = the
  files the plan names, and the line `EGM artifact directory: <docs dir>`
  in every reviewer task. The Skill tool refuses EGM skills by design, so read
  and follow the file. Output: `consolidated_review_report.md`. With
  delegation on, pass `model` on every reviewer: opus for zoom-out, design and implementation readiness,
  sonnet for the others. `GoldfishContext` holds the files the plan changes,
  not every file it mentions; reviewers open the rest themselves.
- **Standard**: dispatch `egm:egm-zoom-out` (standard `zoom-out-standard.md`)
  and `egm:egm-implementation-readiness` (standard
  `implementation-readiness-standard.md`) in parallel (on sonnet with
  delegation on; otherwise they inherit the session model), passing absolute paths
  to the plan and the standard. Write their findings to `plan_review.md`.

Then triage every finding. In regular mode, forward the ones that need an
author decision; in fast mode, decide them all yourself. **Fix** it in the
plan, **contest** it (wrong given the actual code, say why), or **decline** it (out
of scope, say why). Every blocker and major is resolved in the plan before any
code is written.

**One pass, a re-run, or a loop.** The single pass above is the default.
Reviewers always find something, and a second round mostly finds taste, so
spend more only where a plan mistake would be expensive:

- **Mechanical fix**: no re-run.
- **Fixing a blocker changed the design**: re-run once, only the stage or
  reviewer that raised it.
- **Loop**, only when both hold: the work is high-stakes (a data migration,
  an auth or permission model, a public API or wire format, money,
  concurrency or consistency), *and* a blocker in that area changed the
  design. Then read `<egm-root>/skills/egm-review-loop/SKILL.md` and run it
  on that section only (`SemanticTarget`), with the reviewers that raised
  the blocker, capped at 3 rounds (EGM's default is 5). Its "run another
  round?" gate is a checkpoint, so pass through it; forward only real
  decisions in regular mode. At the cap or on churn, fast mode accepts and
  lists the open findings in the report, and regular mode asks the user.

Write why you re-ran or looped in the decisions log. A loop without that
justification is a cost the user did not agree to.

## Stage 3 - Implement

**With delegation on**, [references/delegation.md](references/delegation.md)
governs this stage: who does the work, splitting blocked work, the
dispatch loop and briefs. If it is no longer in context, read it again
before dispatching anything.

**The task board.** Keep every task in a table at the top of
`<docs dir>/progress.md`, and update it each time you dispatch, an agent
reports, or a new task appears:

```markdown
| Task | Kind | Status | Blocked by | Agent (tier) | Worktree / branch |
|---|---|---|---|---|---|
| P1 fix slow sync job | debug | running | - | sonnet/high | wt-p1 |
| P1 regression runs | check | ready | - | background (you) | wt-p1-check |
| P3 prep notes | prep | running | - | sonnet/medium | - |
| P3 implement | build | blocked | P1 merge (needs its code) | - | - |
```

Status is one of ready, running, blocked, done or failed. A blocked task
always names exactly what blocks it. Tasks come from the plan's phases and
from anything the run uncovers: a failing check, a regression to diagnose,
a fix a reviewer asked for. Debugging and investigation are tasks like any
other.

With delegation off, keep the same board and work through it one task at a
time in the main session.

### Building

- Work in ponytail full mode; if it is not already active, invoke
  `ponytail:ponytail`. The plan fixes *what* to build, ponytail keeps *how*
  small. Delegated implementation agents may not inherit the mode, so state
  "ponytail full" in their task.
- **Who wins when ponytail and another specialist disagree.** Ponytail is
  often active for the whole session, and its "smallest version" instinct
  cuts things the other specialists require. So:
  - Ponytail governs code: structure, dependencies, abstractions, line count.
  - The design specialist governs what the user sees on its surface: states,
    motion, visual detail, accessibility. Build those in full, with the
    least code that delivers them.
  - Validation at a trust boundary, error handling that prevents data loss,
    and accessibility stay, even when a reviewer calls them scope to cut.
    Specify them precisely instead of dropping them.
  - The plan is written to the EGM standards in full. Ponytail informs only
    its non-goals; a thin plan fails review and costs a round.
- Run each phase's check before anything that depends on it. When the plan
  turns out wrong, fix `plan.md` and log it instead of drifting.
- When a check still fails after one honest fix attempt, stop guessing.
  With delegation on, dispatch a debugging agent (sonnet, high; opus if it
  fails) whose brief
  says to use `engineering:debug`; with it off, run that skill yourself. A
  third blind patch usually hides the cause instead of removing it.
- Load the build-time specialist for each surface:

  | Surface | Specialist |
  |---|---|
  | App UI, dashboards, components, design system | `impeccable:impeccable` |
  | Landing, marketing, company or product site | `taste-skill:design-taste-frontend` |
  | Animation, transitions, gestures (outside a taste-skill page) | `impeccable:impeccable` with `animate <target>` |
  | Web app that must feel native on a phone | `impeccable:impeccable` with `adapt <target>` |

  Use one design authority per surface. impeccable and taste-skill each carry
  a complete, opinionated system, and mixing them on the same page produces
  rules that cancel out.

## Stage 4 - Review and compact

The order matters: correctness, then compaction, then design. Polishing code
that the next step deletes is wasted work.

1. **Code** (always): `ponytail:ponytail-review`, or its Stage 0 stand-in,
   on the whole change. Name every file the run created in the request
   (`git status --short`, or the plan's `Files:` lines): a diff does not
   show untracked files. Fix
   every correctness and safety finding. Apply the "not needed" findings too
   (delete, merge, inline): this is the compaction pass. Then search for
   existing files that this change left with no references (a module the
   new code replaced, with its tests and fixtures) and delete them: a
   review of the diff does not look for them. Re-run the checks.
   For each limit and error path the change adds, try it once with a
   realistic input well past the boundary, not one unit over: plan review
   reads the design and cannot see how the runtime really behaves.
   **Security** (risk-bearing work only): then run `security-review` on the
   compacted change and fix what it confirms. It reads the diff of the
   session's working directory, so if that is not the project, write the
   project's diff to a file and hand it that. Name the untracked files to
   it as well, as above. It runs after compaction so it
   reads the code that will ship, and it is skipped otherwise because
   the code review already covers ordinary safety.
2. **UI** (if touched): `impeccable:impeccable` with `audit <target>` for
   accessibility, performance and responsiveness, then `critique <target>`,
   fix, then `polish <target>`. A page built with taste-skill is reviewed by
   its own checker and finish gate instead of `critique`.
3. **Motion** (if touched): `impeccable:impeccable` with
   `optimize <target>` when something drops frames, and `quieter <target>`
   when a review says there is too much motion. Do not review motion again:
   step 2's `audit` and Stage 3's `animate` cover it.
4. **Theme** (if color, type or tokens changed): `impeccable:impeccable` with
   `colorize` or `typeset` on the affected target. If the result still reads
   as generic AI output, `unslop:unslop`. For a themed standalone artifact
   (deck, doc, single HTML page) use `anthropic-skills:theme-factory`.
5. **Worst-case data** (large, data-driven UI): `impeccable:impeccable` with
   `harden <target>`.

**Apply defects, suggest taste.** Fix what is wrong: bugs, accessibility
failures, broken states, dropped frames, dead code. Collect what is a matter
of taste or widens the scope as suggestions for the report and leave it
unapplied. An autonomous run that restyles on a reviewer's whim drifts away
from what the user asked for.

One fix round, then the checks again. Review a second time only where the
fixes were substantial.

## Stage 5 - Verify

Run the full test suite and build. If the suite is too slow to run whole and
graph-indexer is present, run `check_changes` and the tests it names instead,
and say so in the report. For UI, start the app and look at it (the
`run` skill, or the project's dev server and a browser). Then walk the
acceptance criteria (in `plan.md`, or wherever Stage 0 put them) and mark
each one pass, fail, or unverified.
A criterion you could not check is "unverified", never "pass".

## Stage 6 - Report

Run `done` (see "Register the run") first, or the stop after the report is
refused.

End with this structure, short enough to read in one pass. Leave out any
section that would be empty; a trivial change gets a few lines, not a form:

```markdown
## Built
## Decisions I made for you      (from the decisions log; how to overrule)
## Review results                (findings fixed / contested / declined, by stage)
## Suggestions, not applied
## Verification                  (criterion -> pass / fail / unverified)
## Skipped or not done           (missing plugins, stages skipped, risks)
Documents: <docs dir>
```

If this run lost its plan review or its code review to a missing
specialist, say so in the first line of the report, before `## Built`.
