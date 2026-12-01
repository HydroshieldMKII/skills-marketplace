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
  In fast mode the only stops are the hard-to-undo actions below.

In both modes write every choice, whoever made it, in the decisions log of the
plan (for a handed-in plan, in `progress.md`; for a trivial change, in the
report; see Stage 0). The log is what makes fast mode safe: the user can overrule a choice in
one line afterwards.

- **Ask at intake only what changes what gets built** and neither the request
  nor the code settles it. One batch, together with the mode and
  delegation questions of Stage 0. In fast mode, assume and log instead.
- **With delegation on, you orchestrate and agents do the work**: see
  Stage 3, Delegation.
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
  `<docs dir>/progress.md`, together with the mode and delegation answers
  and the task board (Stage 3). Keep it out of `plan.md`: reviewers grade
  everything in the plan. If you lose track, re-read `progress.md`,
  `plan.md` and this file before continuing. Re-read Stages 5 and 6 before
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
- **A missing specialist is a skipped stage, not an improvised one.** If a
  plugin below is not installed, skip its stage and say so in the report.
  Imitating a reviewer from memory gives the user false confidence.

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
   types for `egm:`, `ponytail:`, `impeccable:`, `emil:`, `taste-skill:`,
   `unslop:`, `engineering:`, `anthropic-skills:` and `security-review`).

5. **Delegation and model tiering** (standard and large only): these runs
   are long, so ask the user, in the same batch as the mode question, whether
   to delegate work to tiered subagents. If the request already says, do not
   ask. A yes turns **delegation on** for the run. Give each delegated task
   the cheapest tier that can do it well, and pass `model` and `effort` on
   the Agent call:

   | Task | Model | Effort |
   |---|---|---|
   | Running a known command (tests, build, benchmark, collecting logs) | no agent: run it yourself in the background, output to a file, and read only the summary lines. A slow or noisy suite is not a reason for an agent | - |
   | A check run that needs more setup than one command (start a server, load a world) | haiku if the steps are spelled out, else sonnet | low |
   | A mechanical edit spelled out exactly: rename, remove a debug line, bump a value | haiku | low |
   | Searching or reading that needs judgement: finding callers, locating where behaviour lives | sonnet | low |
   | Implementing a phase the plan fully specifies, writing tests, docs | sonnet | medium |
   | Mechanical review passes (style, structure, audit checklists) | sonnet | medium |
   | Hard implementation: concurrency, data migration, security, tricky algorithms | opus | high |
   | Debugging a failing check or performance regression: find the root cause, then fix | sonnet (opus after it fails) | high |
   | Plan review (Stage 2) | opus for zoom-out, design and readiness in the full EGM review of large work; sonnet for every standard-depth review, including a large run's plan changes | high |
   | Planning, triage of findings, and orchestration | stay in the main session | - |

   Every agent pays a fresh start before it does anything: system prompt,
   tools, plugin hooks, and reading the files again. So give small jobs on
   the same files to one agent, and never start an agent for what one
   command does.

   Judge each task on its own difficulty, not its stage: a one-file phase in
   a large project is still a sonnet task. Haiku fits only work with no
   decisions in it; if the brief would have to say "figure out", "decide" or
   "investigate", it is a sonnet task at least. Escalate one tier (haiku,
   sonnet, opus) when an agent fails its check twice, rather than retrying it
   a third time; a debugging agent escalates after one failure, because it
   already follows a failed fix. When opus also fails, or a debugging pass
   finds no cause, mark the task failed on the board, carry on with what
   does not depend on it, and report it (in regular mode, ask the user).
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

The first time a stage needs `<egm-root>` or `<emil-root>`, resolve it from
`~/.claude/plugins/installed_plugins.json`: the `installPath` of `egm@egm` or
`emil@emilkowalski`. Never guess a cache version.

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
code is written. A re-run is optional and capped at one: do it only when
fixing a blocker changed the design, and only for the reviewer (or EGM
stage) that raised it.
A mechanical fix needs none. Reviewers always find something, and a second
round mostly finds taste.

## Stage 3 - Implement

### Delegation (when on)

The main session plans, writes briefs, dispatches, triages results, merges
and verifies. Anything open-ended goes to an agent: implementing,
debugging, investigating, instrumenting, profiling. "I already have the
context" is not an exception: put that context in the brief. A task that
blocks others gets an agent first, and every task that does not depend on
it starts alongside it.

You may do a task yourself only when it is quick: a few tool calls with a
known outcome, such as a one-line fix, a merge, or starting a check run in
the background. Even then, dispatch every ready agent first. If a quick
task grows into investigation, stop and hand it to an agent with what you
found.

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

**Split blocked work.** A task is rarely blocked as a whole. When you add one,
split off the parts that can start before its blocker clears, each as its
own row:

- **Check runs**: test suites, builds and benchmarks on code no writer is
  still changing. Run them yourself in the background: committed code from
  a separate checkout, uncommitted code in the shared tree while no writer
  is touching those files. Only the setup the Stage 0 table names goes to
  an agent.
- **Prep**: read-only research for a blocked task, only when it is next in
  line (its blocker should clear within the next result or two) and needs
  real research before work can start. When the blocker clears, continue
  that same agent as the builder (SendMessage) instead of starting a fresh
  one, so the reading is not paid twice; if the build needs its own
  worktree, start the prep agent in it and have it rebase after the merge.
  Never prep tasks further down the queue: the notes go stale, and a build
  agent reads what it needs anyway.
- **Order-only blocks**: an order the user states ("finish A and merge it,
  then B") is the order things merge, not the order work starts, unless
  they say B needs A's code. If B's files don't overlap A's, B starts now:
  in its own worktree from the base branch, rebased after A merges, when
  the user allowed commits; otherwise in the shared tree. If B needs A's
  code, only its prep starts now.

**The loop.** Run this before anything else in Stage 3, and again each time
an agent finishes:

1. **Update the board** from the result: mark tasks done or failed, add the
   tasks the result created, and unblock what it cleared.
2. **Dispatch every ready task**, up to 3 agents that write code and 5 in
   total. Reviewers, searchers, check runs and prep only read, so they
   share the remaining slots; check runs you start yourself take none.
   Pick each agent's tier from the Stage 0 table. Never wait for a whole
   batch.
3. **Idle check.** If a slot is still free while any task is blocked, look
   at each blocked row and ask what part of it can start now: real work
   only, under the rules above. Prep for a task that is not next in line,
   and a review of a brief that does not change the design, never count.
   Add that part as a row and dispatch it.
   Stop when every slot is full, or when nothing left can start without
   the blocker; then say on the board what you are waiting for. An empty
   slot costs nothing; an agent whose work is redone later costs twice.
4. **While agents run**, read results as they arrive, triage them, and write
   the next briefs. Only a quick task (see above) may fill
   the wait, and never one that could stop you from dispatching the moment
   a result arrives.

Keep writers apart. Tasks that touch the same files, or depend on each
other, run one after another. If the user allowed commits for this run, give
each writing agent its own git worktree and branch (the Agent tool's
`isolation: "worktree"`, or `git worktree add`), and merge each one yourself
after its check passes. Otherwise parallel writers share the tree and must
have disjoint file sets.

The caps exist because every agent shares one rate limit and you must read
every result; past them, throughput drops and review gets shallow. One agent
is right only after the idle check finds nothing else that can start.

**Brief.** An agent starts with no context, so every brief contains:

- the goal and why it matters;
- what you already know (findings, logs, suspects, dead ends);
- the exact files, branch or worktree;
- the check that proves it is done;
- the operating contract that applies (commit rules, no attribution,
  "ponytail full", project rules from the handoff);
- how to decide: a subagent cannot ask the user. In fast mode it makes
  the call and reports it. In regular mode it stops at any choice the plan
  does not settle and reports the question back, and you forward it;
- what to report back, in about 150 words: what changed, whether the check
  passed (only the failing lines if not), every decision it made (you add
  them to the decisions log), and anything it could not do. Anything longer
  goes in a file whose path it reports: every report stays in your context
  for the rest of the run.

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
   For each limit and error path the change adds, try it once with a
   realistic input well past the boundary, not one unit over: plan review
   reads the design and cannot see how the runtime really behaves.
   **Security** (risk-bearing work only): then run `security-review` on the
   compacted change and fix what it confirms. It reads the diff of the
   session's working directory, so if that is not the project, write the
   project's diff to a file and hand it that. It runs after compaction so it
   reads the code that will ship, and it is skipped otherwise because
   ponytail-review already covers ordinary safety.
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

Run the full test suite and build. If the suite is too slow to run whole and
graph-indexer is present, run `check_changes` and the tests it names instead,
and say so in the report. For UI, start the app and look at it (the
`run` skill, or the project's dev server and a browser). Then walk the
acceptance criteria (in `plan.md`, or wherever Stage 0 put them) and mark
each one pass, fail, or unverified.
A criterion you could not check is "unverified", never "pass".

## Stage 6 - Report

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
