# Missing specialists

## Problem and goal

autobuild hands each stage to a specialist plugin (egm, ponytail, impeccable,
taste-skill, unslop, engineering, theme-factory, security-review). A user
may run it with only some of them installed.

Today `skills/autobuild/SKILL.md` has one rule for that case: "A missing
specialist is a skipped stage, not an improvised one", listed in the final
report. That rule is safe but leaves four holes:

1. The user learns what was skipped only in the final report, after the run
   is paid for. Nothing at intake says "egm is missing, this plan will not
   be reviewed".
2. Without ponytail there is no code review at all, and Stage 4 skips the
   security review of ordinary work "because ponytail-review already covers
   ordinary safety", which is then false.
3. Some stages have an installed alternative that the rule ignores:
   impeccable can build a landing page when taste-skill is missing, and
   Claude Code ships `code-review` and `simplify`.
4. "Skip the stage" has no meaning for `engineering:debug`: a failing check
   cannot be skipped.

Goal: a run with missing specialists says so before it starts, uses an
installed alternative where one exists, and states exactly what it lost.

## Non-goals

- No new plugin dependency and no change to the recommended list.
- No change to `scripts/install-cline.mjs`: it already warns when a fetch
  fails. Its warning "autobuild will skip its stages" stays, knowingly
  approximate: it is exact for every specialist it fetches except ponytail
  and taste-skill.
- No new eval case. The eval harness runs with the user's installed
  plugins and has no way to remove one, so a case could only tell the model
  "pretend egm is missing", which tests obedience, not detection.
- No substitute plan reviewer for egm. Nothing else installed reviews a
  plan with fresh eyes; a generic subagent told to "review this plan" is
  the imitation the current rule forbids.

## Acceptance criteria

1. Stage 0 of `SKILL.md` holds one table with a row for every specialist
   the Tooling check names: `egm`, `ponytail`, `impeccable`, `taste-skill`,
   `unslop`, `anthropic-skills:theme-factory`,
   `engineering:testing-strategy`, `engineering:debug`, `security-review`.
   The Tooling check also looks for `code-review` and `simplify`.
2. Every substitute in that table is either another specialist from the
   same list or a skill built into Claude Code (`code-review`, `simplify`,
   `security-review`). None is "do the review yourself".
3. `SKILL.md` says the user is told what is missing before Stage 1 and
   asked continue-or-stop in the intake batch, in both modes. Exception:
   the trivial path says it in the report.
4. The resumability rule lists the missing specialists and their
   substitutes among the things kept in `progress.md`.
5. Stage 6 says the report opens with a line naming a plan review or code
   review that the run lost to a missing specialist. Stage 4
   step 1 no longer names ponytail-review as the only reviewer, or as the
   reason security review is skipped.
6. `references/cline.md` says `code-review` and `simplify` do not exist in
   Cline.
7. `README.md` no longer says a missing plugin's stage is simply skipped,
   and lists `code-review` and `simplify` among what autobuild uses.
8. `node --test scripts/` still passes 6 of 6, `SKILL.md` stays under 400
   lines, and
   `git grep -n "skipped stage, not an improvised" -- skills README.md`
   finds nothing.
9. A real run with a specialist missing follows the table. Checkable only
   by a billed eval or a manual run; expected to stay "unverified" here.

## Design

One table in Stage 0, next to the Tooling check that detects what is
missing, maps each missing specialist to what the run does instead. The
operating contract's rule changes from "skip" to "use the alternative
Stage 0 names, otherwise skip, never improvise". The table's result is
written to `progress.md` so Stage 4 still knows it after a compaction.

Substitutes, and why each is not improvisation:

- **ponytail** -> Claude Code's built-in `code-review` (the review) and
  `simplify` (the compaction pass). Both are in the live skill list of the
  session that wrote this plan. Each is skipped if absent; the rest of
  Stage 4 step 1 (re-run of checks, boundary trials, security review of
  risk-bearing work) does not depend on ponytail and stays.
- **taste-skill** -> impeccable, whose own description covers landing
  pages.
- **impeccable** -> no substitute. Landing pages already go to
  taste-skill; other UI is built without a design specialist and its
  review steps are skipped.
- **engineering:testing-strategy** -> the rule Stage 1 already has for
  standard work: write the test list yourself.
- **engineering:debug** -> the same step without the skill: whoever
  debugs (the main session, or the debugging agent with delegation on)
  reproduces and names the cause before patching. It is a work step, not
  a review, so it gives no false confidence.
- **egm, unslop, theme-factory, security-review** -> no substitute; skip.

Alternatives rejected:

- **Refuse to run when a core specialist (egm, ponytail) is missing.**
  Safest, but it makes the skill unusable until five plugins are
  installed, and a reviewed-by-nobody build that says so is still useful.
  The intake question in regular mode gives the user the same stop.
- **Put the table in `references/missing.md`, read only when something is
  missing.** Saves about 15 lines per healthy run, but a run that fails to
  open the file falls back to silent skipping, the exact failure this
  change removes. `delegation.md` was worth splitting at 110 lines; this
  is not.
- **A generic fresh subagent as plan reviewer when egm is missing.**
  Rejected under Non-goals: it imitates a reviewer without its standards.
- **Leave the rule alone and only add the intake notice.** Fixes hole 1
  but keeps a zero-review run when ponytail is missing, although two
  built-in reviewers are sitting unused.

Risks and limits:

- `code-review` and `simplify` are Claude Code built-ins. Their names or
  behaviour can change; if either is absent the table says to skip the
  step, so the failure mode is the old behaviour, not a crash.
- In Cline they do not exist. Cline with a failed ponytail fetch gets no
  code review; `cline.md` says so and the report's first line states it.
- The table adds about 20 lines to a file that is read on every run.
- Behaviour is instruction text. Without an eval, criterion 9 is
  unverified.

## Decisions log

| # | Decision | By | Why |
|---|---|---|---|
| 1 | Mode: fast | user | intake answer |
| 2 | Delegation: off | user | intake answer |
| 3 | Scope: missing specialists only, not the whole skill | user | intake answer |
| 4 | Size: standard, two reviewers, one pass | autobuild | one feature in the existing skill, three files |
| 5 | Table inline in Stage 0, not a separate reference file | autobuild | see Alternatives |
| 6 | Security review stays risk-bearing only, even without ponytail (reversed after review finding Z3) | autobuild | `code-review` restores a correctness reviewer; a third pass on every change breaks "review cost scales with size" |
| 7 | No substitute for egm | autobuild | nothing installed reviews a plan with fresh eyes |
| 8 | No new eval case | autobuild | harness cannot remove a plugin |
| 9 | Docs in `docs/missing-specialists/` | autobuild | repo has no docs tree |
| 10 | No second review round | autobuild | fixes clarify the design and remove a rule; none adds a mechanism |
| 11 | Installer warning text left as is (finding R10) | autobuild | see Non-goals |
| 13 | The continue-or-stop question is asked in both modes | user | request after the run |
| 12 | After code review: impeccable row names the commands to skip instead of step numbers; report rule tied to missing specialists and moved below the template | autobuild | the row looped when taste-skill was missing too; the rule fired on healthy resumed runs and split the template from its lead-in |

## Detailed Implementation Plan

Line endings: the working copy uses CRLF. Keep each file's existing line
endings.

### Phase 1 - SKILL.md

Depends on: none
Files: skills/autobuild/SKILL.md

Five replacements.

1a. In "Operating contract", replace the bullet that starts
`- **A missing specialist is a skipped stage, not an improvised one.**`
(three lines) with:

```
- **A missing specialist is never improvised.** If a plugin below is not
  installed, do what the Stage 0 table says for it: use the installed
  alternative, or skip its stage. Imitating a reviewer from memory gives
  the user false confidence.
```

1b. In the "Keep the run resumable" bullet, replace these two lines

```
  `<docs dir>/progress.md`, together with the mode and delegation answers
  and the task board (Stage 3). Keep it out of `plan.md`: reviewers grade
```

with

```
  `<docs dir>/progress.md`, together with the mode and delegation answers,
  the missing specialists and what replaces each, and the task board
  (Stage 3). Keep it out of `plan.md`: reviewers grade
```

1c. In Stage 0, replace item 4 (three lines, from `4. **Tooling**` to
`` `security-review`). ``) with:

```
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
```

The blank line that follows item 4 today stays.

1d. At the end of Stage 6, after the code block that ends with
`Documents: <docs dir>`, add a blank line and this paragraph:

```
If this run lost its plan review or its code review to a missing
specialist, say so in the first line of the report, before `## Built`.
```

1e. In Stage 4 step 1, replace the line

```
1. **Code** (always): `ponytail:ponytail-review` on the whole change. A
```

with

```
1. **Code** (always): `ponytail:ponytail-review`, or its Stage 0 stand-in,
   on the whole change. A
```

and, at the end of the same step, replace
`   ponytail-review already covers ordinary safety.` with
`   the code review already covers ordinary safety.`

Check: `git grep -n "skipped stage, not an improvised" -- skills README.md`
prints nothing;
`grep -c "" skills/autobuild/SKILL.md` is under 400; the nine names of
criterion 1 each appear in the new table.

### Phase 2 - Cline reference and README

Depends on: none
Files: skills/autobuild/references/cline.md, README.md

2a. In `references/cline.md`, section "Not available in Cline", replace

```
`security-review` and the `run` skill are Claude Code features. Treat them
as missing specialists:

- **Security review:** skip it and list it under "Skipped or not done".
- **Running the app:** use the project's own dev-server command.
```

with

```
`security-review`, `code-review`, `simplify` and the `run` skill are Claude
Code features. Treat them as missing specialists:

- **Security review:** skip it and list it under "Skipped or not done".
- **`code-review` and `simplify`:** they only matter when ponytail is
  missing. Then the code review and the compaction pass are skipped, the
  rest of Stage 4 step 1 still applies, and the report opens with that.
- **Running the app:** use the project's own dev-server command.
```

2b. In `README.md`, replace the sentence
`If one is missing, its stage is skipped and reported.` with
`If one is missing, autobuild tells you before it starts, uses an installed alternative where one exists, and otherwise skips that stage and reports it.`

2c. In `README.md`, replace
`Model tiering and Claude Code's built-in security review are not available there.`
with
`Model tiering and Claude Code's built-in reviews (the security review, and the code review that stands in for a missing ponytail) are not available there.`

2d. In `README.md`, in the second plugin table, add this row after the
`security-review` row:

```
| `code-review`, `simplify` (built in) | Code review and compaction when ponytail is missing |
```

Check: `node --test scripts/` reports 6 pass, 0 fail;
`git grep -n "its stage is skipped and reported" -- skills README.md`
prints nothing.

### Test plan

- Text checks named in each phase.
- Scenario read-through of the changed `SKILL.md`, one per table row:
  (a) egm missing, large work; (b) ponytail missing, non-risk work;
  (c) ponytail and `code-review` both missing; (c2) taste-skill and
  impeccable both missing, landing page; (d) taste-skill missing,
  landing page; (e) impeccable missing, dashboard; (f) engineering
  missing, a check fails twice; (g) everything installed. For each,
  the text must name one action per stage with no contradiction between
  the table and the stage that the row points to.
- No automated behaviour test (see Non-goals).
