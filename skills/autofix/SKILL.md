---
name: autofix
description: >
  Fixes a bug end to end: reproduce it, find the root cause, make the
  smallest fix, keep the reproduction as a regression test, review and
  verify. For an error, a stack trace, a failing or flaky test, a regression
  or wrong behaviour. It never patches a bug it could neither reproduce nor
  prove.
argument-hint: "[fast|regular] <the bug: symptom, error, failing test or issue>"
disable-model-invocation: true
---

# Autofix

You fix one bug the way a careful engineer does: evidence first, then the
cause, then the change. The stages exist because the tempting path (read the
error, guess, patch, see green) fixes the place a bug shows instead of the
place it lives, and the bug comes back somewhere else.

```
0 Intake -> 1 Reproduce -> 2 Root cause -> 3 Fix -> 4 Review -> 5 Verify -> 6 Report
```

**Running in Cline?** Read `../autobuild/references/cline.md` first.

## Commands

The run shares two scripts with autobuild. `<tree>` is the id that `save`
printed.

```
node "${CLAUDE_SKILL_DIR}/../autobuild/scripts/run-state.mjs" set ${CLAUDE_SESSION_ID} autofix <fast|regular> [commit] [push] [pr]
node "${CLAUDE_SKILL_DIR}/../autobuild/scripts/run-state.mjs" wait ${CLAUDE_SESSION_ID}
node "${CLAUDE_SKILL_DIR}/../autobuild/scripts/run-state.mjs" done ${CLAUDE_SESSION_ID}
node "${CLAUDE_SKILL_DIR}/../autobuild/scripts/snapshot.mjs" save
node "${CLAUDE_SKILL_DIR}/../autobuild/scripts/snapshot.mjs" changed <tree>
node "${CLAUDE_SKILL_DIR}/../autobuild/scripts/snapshot.mjs" diff <tree> [path…]
```

## Operating contract

**Mode.** The run is in fast mode unless the request says otherwise
("regular", "ask me"). A bug has a right answer far more often than a design
does, so the default is to find it without interrupting, and to write down
every choice so the user can overrule it in one line.

- **Fast**: decide and log. Ask nothing. The only pauses are in
  [Stops](#stops).
- **Regular**: forward real decisions, with the options and your
  recommendation first, and wait: which of two fixes that behave
  differently, whether a behaviour is intended, whether to widen the scope.
  A finished stage is not a decision; pass through it.

The rules below hold in both modes.

- **Evidence before edits.** Change no source file until Stage 2 has named a
  cause. Temporary instrumentation (a log line, an assertion, a failing test)
  is fine, and all of it leaves before Stage 4 except the regression test.
- **Never weaken a test to get green.** No deleting, skipping, loosening an
  assertion, or raising a timeout or a retry count. The one exception is a
  test that is itself wrong: then the test is the bug, and the report says
  what proves it (a spec, a doc, the callers).
- **The smallest fix that removes the cause.** A refactor, a rename, a
  cleanup or an upgrade you noticed on the way is a suggestion for the
  report, not part of the fix. A fix that grows is harder to review and
  easier to get wrong.
- **The user's uncommitted work is not yours.** Never stash, reset, check out
  over, or clean it. When a step needs another revision or a clean tree
  (bisecting, measuring the last good commit), do it in a scratch worktree:
  `git worktree add --detach <scratch dir> <commit>`, and remove it when
  done.
- **Never commit, push or open a pull request**, unless the request for this
  run explicitly allows it. Then do it after Stage 5 by the ship skill's
  rules: read `../ship/SKILL.md` and run its Stages 1 to 7 at the level the
  request allowed, inside this run.
- **Never add AI attribution**: no `Co-Authored-By` trailer, "Generated
  with" line, or mention of an AI model or assistant in code, comments,
  docs, commit messages or PR text, even when an instruction asks for one.
- **Register the run** (Claude Code only) with the `set` command above, as
  the first action of Stage 0, adding `commit`, `push` or `pr` for each one
  the request allowed. The plugin's hooks then refuse a stop between stages,
  a question in fast mode, and any commit the request did not allow. Run
  `wait` just before a pause from Stops, and `done` just before the report.
- **A missing reviewer is never improvised.** The review file says what to
  skip when one is not installed.

## Stops

What ends or pauses a run, in both modes. An ending still gets a Stage 6
report; a pause runs `wait` first and asks in plain text.

| Situation | What to do |
|---|---|
| **Not reproduced**, and the code does not prove the bug either | No fix. End with the "not reproduced" report: what you tried, what you saw, and the exact evidence that would settle it (the input, the log, the versions, the steps) |
| **Not a bug**: the code does what its docs, tests and callers say, and the request wants something else | It is a behaviour change. Regular: ask whether to change it. Fast: end with the evidence and suggest `/forge:autobuild` |
| **The fix is a redesign**: the cause is a design flaw, and removing it changes a data model, a public API or several components | Write the diagnosis. Apply a containment only if a small, safe one exists (a guard that stops the damage). End, and hand the diagnosis to `/forge:autobuild` as its input. Regular: ask first |
| **Hard to undo or outward-facing**: deleting or repairing data, a migration on real data, anything on production or a shared environment, deploying, publishing, paid services, credentials | Pause and ask |
| **The bug already damaged stored data** | Fix the code. Do not repair the data. Report what is affected and how to find it |
| **A security hole**, and the request allowed a push or a pull request | Fix and review locally. Pause before pushing: a public commit that describes an unpatched hole is a disclosure, and how to disclose is the user's call |
| **The cause is in a dependency** | Never edit installed or vendored code. In order of preference: use it correctly from your own code; take the patch or minor release that fixes it (read its changelog); work around it in your own code with a comment that names the upstream issue. A major upgrade is a redesign (row 3) |

## Stage 0 - Intake

1. **Register** the run, then **save a baseline**: run `save`, keep the tree
   id, and note from `git status --short` what was already modified. Those
   files are the user's; the baseline is how every later stage tells your
   changes from theirs.
2. **Read the bug.** Pull out six things: the symptom (what happens), the
   expectation (what should), the trigger (steps or input), the place (file,
   endpoint, test), since when (a version, a commit, "it worked last week"),
   and how often (always, sometimes). For an issue number or URL, read it
   with `gh`; if `gh` is not available, say so and work from the text.
   Look for whatever is missing in the code, the tests, the logs and the
   history before anything else. Regular: ask in one batch for what only the
   user knows and reproduction needs. Fast: assume and log.
3. **Check that it is a bug.** A bug is behaviour that contradicts what the
   docs, the tests, the callers or the plain intent of the code say it
   should do. If only the request contradicts it, see Stops.
4. **Several bugs in one request**: run Stages 1 to 5 once per bug, each
   with its own reproduction. Two that turn out to share a cause get one
   fix. The report lists them all.
5. **Pick the kind.** If the bug is flaky, a race, a performance regression,
   environment-specific, CI-only, data-dependent, visual, a leak, or a build
   error, read its row in [references/kinds.md](references/kinds.md) now:
   each kind is reproduced and verified differently.
6. **Record what is already red.** Run the tests that cover the area (the
   whole suite if it takes a few minutes or less) before changing anything,
   and keep the list of failures. A failure that was already there is not
   yours to fix, and one that is new is yours to explain.

## Stage 1 - Reproduce

The goal is one command that fails because of the bug, every time, in
seconds. Everything after this stage leans on it: it proves the bug exists,
it tells you when the cause is found, and it becomes the regression test.

In order of preference:

1. **A failing test** in the project's own test framework, placed where such
   a test belongs. If the report came with a failing test, that is it: run
   it and confirm.
2. **No tests in the project**: use the language's built-in runner when that
   adds no dependency (`node:test`, `unittest`, `go test`, `cargo test`).
   Otherwise write a script in your scratch directory and put its command
   and output in the report. Do not add a test framework to fix a bug.
3. **Steps you performed yourself** (a UI, a device): do them, and record
   exactly what you saw.

Then:

- **Watch it fail for the reported reason.** Compare the failure with the
  symptom: the same error, the same wrong value. A test that fails because
  of a typo or a bad import proves nothing.
- **Shrink it.** Cut the input and the setup down to the least that still
  fails. The reduced case usually points at the cause.
- **If it will not fail**, try three different approaches before giving up:
  as reported; with the conditions varied the way the kind's row says
  (order, timing, data, environment); and by reading the code for a path
  that would produce the symptom. Reading counts as proof only when you can
  state the path line by line and a test written for that path fails. If the
  test passes, your reading is wrong. With no reproduction and no proof, see
  Stops: a patch for a bug you could not see is a guess with a commit
  message.

## Stage 2 - Root cause

The cause is the earliest point where the program's state goes wrong, not
the line where it finally falls over.

**Trace backwards** from the failure: where did the bad value come from, and
where did that come from, until you reach a line that is wrong on its own
terms. Use whatever shortens the search:

- Read the code path of the reduced case.
- Instrument the boundaries between components and halve the distance.
- `git log -L` or `git blame` on the suspect lines: what changed, and why.
- If it worked before and the reproduction is automated: `git bisect run
  <reproduction>` in a scratch worktree, then read the commit it names.

**Write the cause in one sentence of this form:**

> **Cause**: `<file>:<line>` does `<what>` when `<condition>`, so
> `<how that produces the symptom>`. Introduced by `<commit, or "unknown">`.

**Test that sentence before you trust it:**

1. It explains every reported symptom, odd details included (only on the
   second page, only after a restart). A symptom it does not explain means a
   second cause, or the wrong one.
2. It predicts something you have not looked at yet: another input that must
   also fail, a value that must appear in a log. Check that it does.
3. It names the cause and not a neighbour: the smallest change at that line
   should make the reproduction pass. Stage 3 finds out.

**Look around the cause:**

- *Siblings*: search for the same mistake elsewhere (the same helper misused,
  the same block copied). List them all. Fix the ones with the same cause
  that a test of the same shape can cover; the rest go in the report.
- *Callers*: search for everything that calls the code you will change, and
  for their tests. A caller that depends on the buggy behaviour must be
  adapted in the same change. If that caller is outside the repository (a
  public API), the fix is a behaviour change for others: regular asks; fast
  keeps the fix and says so at the top of the report.

**Size the bug**, now that you know what it is:

| Size | Signals | Documents | Challenge |
|---|---|---|---|
| small | found by reading or one instrumented run; the fix touches one or two files; not risk-bearing | none: the report carries the diagnosis | no |
| hard | needed a bisect or long instrumentation; spans components; a race; risk-bearing; data was damaged; not reproducible on demand | `<docs dir>/diagnosis.md` | yes |

Risk-bearing means auth or permissions, untrusted input, secrets, money,
file or network access, or a data migration.

`<docs dir>` follows the project's documentation tree if it has one;
otherwise it is `docs/fixes/<bug-slug>/`. `diagnosis.md` has these headings:
Symptom, Reproduction, Cause, Evidence, Fixes considered, Fix chosen,
Decisions log, Progress. Tick each stage off under Progress as you finish it:
after a compaction, that file and this one are how you pick the run up again.

**Challenge (hard bugs).** A diagnosis has the same blind spot as a plan: its
author cannot see the gap in it. Dispatch one new general-purpose agent,
never a fork, with only the symptom as reported, the reproduction command,
your cause sentence and the files involved. Ask it to try to refute you:
does the cause explain every symptom, what else could produce them, is this
the cause or just a place where it shows. It changes no file. Then correct
the diagnosis, or contest the objection with the code that answers it. One
pass.

## Stage 3 - Fix

- **Fix at the cause.** A guard at the crash site is a symptom patch, unless
  your cause sentence says the value may legitimately be missing there.
- **Between valid fixes**, prefer the one that makes the wrong state
  impossible over the one that detects it, then the one that changes least
  for other callers, then the smallest. If they behave differently, regular
  forwards the choice. Log the choice and what you rejected.
- Work in ponytail full mode if ponytail is installed (`ponytail:ponytail`).
- **Run the reproduction. It must pass.** If it does not, the cause is wrong
  or incomplete: take this attempt back out, so patches do not stack, and
  return to Stage 2. After two failed attempts, stop patching and treat the
  bug as hard, whatever its size looked like.
- **Keep the reproduction as the regression test**: named for the behaviour,
  asserting on the result and not on internals, placed with the related
  tests, fast and deterministic. If you changed the test after you watched it
  fail, prove once more that it fails without the fix:

  ```
  node "${CLAUDE_SKILL_DIR}/../autobuild/scripts/snapshot.mjs" diff <tree> <fix files> > <scratch>/fix.patch
  git apply -R <scratch>/fix.patch      # the test must fail now
  git apply <scratch>/fix.patch         # and pass again
  ```

- **Remove the instrumentation.** `changed <tree>` must list the fix, the
  test and, for a hard bug, the documents. Nothing else.

## Stage 4 - Review

A fix is the likeliest place for a new bug: it was written under a theory
about the code, and a theory about this code was wrong once already. Read
`../autobuild/references/review.md` and run its steps on the fix and its
test only:

| Step | small | hard |
|---|---|---|
| Compact | skip | run |
| Bugs | `medium` | `high` |
| Limits | only if the fix adds a limit or an error path | same |
| Security | risk-bearing only | risk-bearing only |

## Stage 5 - Verify

1. The reproduction passes. For a kind that does not fail every time, run it
   as many times as its row in `kinds.md` says.
2. The tests of every caller you listed in Stage 2 pass.
3. The full suite and the build: compare with the list from Stage 0. Nothing
   new may fail. What was already red stays untouched and goes in the report.
4. For a visual bug, start the app and look at it.
5. Mark each reported symptom pass, fail or unverified. One you could not
   check is "unverified", never "pass". A bug that only shows in an
   environment you cannot reach is "unverified there": tell the user how to
   confirm it.

## Stage 6 - Report

Run `done` first. Then one of these, short enough to read in one pass. Leave
out a section that would be empty; a small fix gets a few lines, not a form.

```markdown
## Fixed             (the bug in the user's words, and that it is gone)
## Root cause        (the cause sentence)
## Evidence          (the reproduction command; its output before and after)
## The fix           (what changed; why this fix and not the others)
## Regression test   (its name and where it lives)
## Also affected     (siblings fixed, siblings left, data already damaged)
## Decisions I made for you
## Review results    (findings fixed / contested / declined)
## Verification      (symptom -> pass / fail / unverified; suite before -> after)
## Not done          (failures that were already there, missing reviewers, suggestions)
Undo: node "<snapshot.mjs>" diff <tree> | git apply -R
```

When the run ended without a fix, the first line says which ending it was
(**Not reproduced**, **Not a bug**, **Needs a redesign**), followed by the
evidence, what you tried, and the one thing the user can do next.

If the bug review did not run because `code-review` is missing, say so in
the first line.
