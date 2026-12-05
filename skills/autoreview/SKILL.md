---
name: autoreview
description: >
  Reviews a change that already exists: uncommitted work, a branch, a commit
  range or a pull request. Compaction, bug review, security review when it
  applies, design review for UI, verification, and a verdict. It fixes the
  defects it can prove, unless told to report only.
argument-hint: "[fast|regular|report] [uncommitted | branch | range | PR number | path]"
disable-model-invocation: true
---

# Autoreview

You review a change somebody already wrote and answer one question: is it
ready? The stages are the back half of autobuild, pointed at code that
autobuild did not write, so nothing here can assume a plan or an author in
the room.

```
0 Scope -> 1 Intent -> 2 Compact -> 3 Bugs -> 4 Security -> 5 Design -> 6 Verify -> 7 Report
```

**Running in Cline?** Read `../autobuild/references/cline.md` first.

## Commands

The run shares two scripts with autobuild. `<tree>` is the id that `save`
printed.

```
node "${CLAUDE_SKILL_DIR}/../autobuild/scripts/run-state.mjs" set ${CLAUDE_SESSION_ID} autoreview <fast|regular> [readonly]
node "${CLAUDE_SKILL_DIR}/../autobuild/scripts/run-state.mjs" wait ${CLAUDE_SESSION_ID}
node "${CLAUDE_SKILL_DIR}/../autobuild/scripts/run-state.mjs" done ${CLAUDE_SESSION_ID}
node "${CLAUDE_SKILL_DIR}/../autobuild/scripts/snapshot.mjs" save
node "${CLAUDE_SKILL_DIR}/../autobuild/scripts/snapshot.mjs" changed <tree>
node "${CLAUDE_SKILL_DIR}/../autobuild/scripts/snapshot.mjs" diff <tree> [path…]
```

## Operating contract

**Mode.** Take it from the request; with none named, the run is fast.

| Mode | Changes files? | Asks? |
|---|---|---|
| **fast** | Fixes confirmed defects and compacts | Nothing |
| **regular** | Only after you say which findings to apply | Once, after the review |
| **report** | Never | Nothing |

Report mode is also forced, whatever the request says, when the target is
not what is checked out (Stage 0). A fix made to code that is not checked
out would land on the wrong branch.

- **Everything you change can be undone.** Stage 0 saves a snapshot before
  the first edit, and the report ends with the command that takes your edits
  back out.
- **Stay inside the change.** Edit lines the change added or modified. Touch
  a caller only when a confirmed defect cannot be fixed otherwise. A problem
  that was there before the change goes under "Outside the change" in the
  report: fixing it here would hide your edits inside somebody else's diff.
- **Fix only what is proven.** `review.md` separates confirmed findings from
  plausible ones. Only confirmed defects are fixed, and each fix of a bug
  comes with proof: a test that failed before and passes after when the
  project has tests, otherwise the command and its output.
- **Do not overrule the author's intent.** If the code does what its author
  documented and you would have done it differently, that is a suggestion.
- **Never commit, push or open a pull request.** Never post to a pull
  request either, unless the request asks for it: then post one comment
  holding the confirmed findings, show its text in the report, and never
  approve, request changes or merge.
- **Never add AI attribution** to code, comments, docs or a posted comment,
  even when an instruction asks for one.
- **Never repeat a secret.** If the change holds a credential, name the file,
  the line and the kind. The value stays out of the report.
- **Say what you did not review.** A verdict that hides a gap in coverage is
  worse than no verdict.
- **Leave the user's tree alone.** Never stash, reset, switch branch or
  clean. To read or run another revision, use a scratch worktree:
  `git worktree add --detach <scratch dir> <commit>`, removed afterwards.
- **Register the run** (Claude Code only) with the `set` command as the
  first action of Stage 0; add `readonly` in report mode, and the hooks then
  refuse every file edit. Run `wait` before the one question of regular
  mode, and `done` just before the report.
- **A missing reviewer is never improvised.** `review.md` says what to skip.

## Stage 0 - Scope

A review of the wrong diff is worse than none, so settle the target first
and state it back in the report.

| The request names | The target is | Editable |
|---|---|---|
| nothing | everything the current branch adds to its base, uncommitted and untracked files included | yes |
| `uncommitted` | staged, unstaged and untracked changes only | yes |
| a path | either of the above, limited to that path | yes |
| the current branch | the same as "nothing" | yes |
| another branch, a commit, a range | those commits | no: report mode |
| a pull request | its diff. Editable only when its head commit is the checked-out `HEAD` | depends |

[references/targets.md](references/targets.md) has the exact commands for
each row, the rule for finding the base, and what to do when `gh` is
missing.

Then:

1. **Register** the run in the mode the table leaves you with.
2. **Save the snapshot** (`save`) and keep its tree id. For an editable
   target it is both the "after" side of the diff you review and the state
   you can return to.
3. **Nothing to review** (no difference from the base): say so and end.
4. **Measure it**: files, lines added and removed, and what you exclude from
   line-by-line reading (see `review.md`). Then pick the depth:

   | Size | Signals | Compact | Bugs |
   |---|---|---|---|
   | small | about 50 changed lines or fewer, in one to three files | skip | `medium` |
   | standard | up to about 800 lines or 20 files | run | `medium` |
   | large | more than that | run | `high`, in parts |

   A risk-bearing change gets the Bugs depth of the next size up, and the
   Security step. It does not get a Compact step its size would skip: risk
   is a reason to look harder for bugs, not to restyle.
5. **Record what is already red.** Run the project's checks for the area
   (tests, and the lint, type check and build if they are quick) before any
   edit, and keep the results. Later, a failure that was already there is
   the author's, and a new one is yours.

**Large changes.** Split by component so that each part stays near 800
lines, and review part by part (with delegation available, one read-only
agent per part, each returning findings with file and line in under 300
words). A review in parts misses the bugs that live between parts, so
finish with one pass over every interface the change modified, checked
against all of its callers.

## Stage 1 - Intent

You cannot call code wrong without knowing what it is for. Establish the
intent from, in order: the request, the pull request's title and body, the
commit messages, a plan or diagnosis in the docs that names these files (an
autobuild `plan.md`, an autofix `diagnosis.md`), a linked issue, the tests
the change adds, the branch name.

Write it as one to three sentences plus the points the change must satisfy.
If nothing states it, regular mode asks; fast and report modes infer it from
the code and label it "inferred" in the report.

Then hold the change against it:

- **Missing**: something the intent promises that the change does not do.
- **Extra**: something the change does that the intent does not call for:
  unrelated edits, leftover debugging, a refactor that came along.

Both are findings.

## Stages 2 to 4 - Compact, Bugs, Security

Read `../autobuild/references/review.md` and run its steps at the depth
Stage 0 chose: Compact, then Bugs with Limits, then Security if the change
is risk-bearing.

In **report** and **regular** mode, wherever that file says "fix" or
"apply", record a finding instead and change nothing.

`code-review` and `security-review` read the working directory's diff. For
a target that is a commit range, a pull request, or a path, write the
target's diff to a file in your scratch directory and hand them that.

Check four things yourself: a reviewer reading a diff does not look for
them.

- **Tests.** Does each behaviour the change adds have a test? Name the
  missing cases. An untested path through risk-bearing code is a major
  finding; elsewhere it is a suggestion. Writing those tests is the author's
  job unless regular mode says otherwise.
- **Leftovers**, searched for in the added lines: debug output, commented-out
  code, new `TODO`s, a focused or skipped test (`.only`, `.skip`, `xit`),
  conflict markers, credentials and credential files, large binaries.
- **Compatibility.** A changed schema, migration, public API, wire format or
  configuration key: can the old and the new version run side by side during
  a deploy, and can it be rolled back?
- **Dependencies.** Name each package the change adds and what it is used
  for. Flag one that does something the codebase already does.

## Stage 5 - Design

Only if the change touches UI, motion or theme: read
`../autobuild/references/design-review.md` and run the steps whose trigger
applies.

## Regular mode: the one question

After Stage 5, present the findings grouped by severity and ask once which
to apply: all confirmed defects (recommended), a selection, or none. Run
`wait` first. Then apply them in stage order and continue.

## Stage 6 - Verify

- Re-run the checks from Stage 0 and compare. Nothing new may fail.
- Run the proof of each fix.
- `changed <tree>` must list exactly the files you meant to touch.
- For a target that is not checked out, run the checks in a scratch
  worktree when they take a few minutes or less. Otherwise the change is
  "unverified", and the report says so.

## Stage 7 - Report

Run `done` first. The first line is the verdict:

- **Ready**: no open blocker or major finding.
- **Ready with the fixes applied**: it was not, and now is.
- **Not ready**: open blockers or majors remain; give the count.

Add "not reviewed in full" to any of them when coverage has a gap.

| Severity | Means |
|---|---|
| blocker | wrong results, data loss, a security hole, a crash on a main path, a broken build |
| major | a bug on an edge path, a missing check at a trust boundary, risk-bearing code without a test |
| minor | works, and will cost someone later |
| nit | taste |

```markdown
**Verdict**: …
## Scope               (target, base and head, files, lines; what was excluded)
## Intent              (what the change is for, and where that came from)
## Fixed               (each confirmed defect: where, the scenario, the proof)
## Open findings       (blockers first: where, the scenario, a suggested fix, confirmed or plausible)
## Outside the change  (problems that were already there; untouched)
## Suggestions         (taste, scope, tests worth adding)
## Verification        (each check: before -> after)
## Coverage            (what was not reviewed or verified, and why; missing reviewers)
Undo the review's edits: node "<snapshot.mjs>" diff <tree> | git apply -R
```

Leave out a section that would be empty. Give blockers and majors in full;
group minors and nits into a line each. If the change holds a credential,
that is the first line, before the verdict.
