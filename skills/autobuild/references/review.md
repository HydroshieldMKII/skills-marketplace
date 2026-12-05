# Code review

Shared by autobuild (Stage 4), autofix (Stage 4) and autoreview (Stages 2 to
4). The skill that sent you here says which steps run and how deep; this
file says how each one is done.

Run the steps in the order below. Compaction comes first, because hunting
bugs in code that compaction deletes is wasted work. Security comes last, so
it reads the code that will ship.

## What "the change" is

Reviewers judge what you hand them, so scope it exactly:

- **The run saved a baseline snapshot at intake**: the change is what
  `snapshot.mjs changed <tree>` lists (your SKILL.md gives the command). It
  leaves out whatever the user had already modified before the run started.
- **No baseline**: `git status --short`, plus the plan's `Files:` lines.
- **A commit range** (autoreview): `git diff --name-status <base>...<head>`.

Name every new file in each reviewer request: a diff does not show untracked
files.

Leave lockfiles, generated code, vendored code, minified files, binaries and
test snapshots out of line-by-line review, and say in the report that you
did. A lockfile that gained a dependency still gets one line: name the new
package.

**Risk-bearing** means the change touches auth or permissions, untrusted
input, secrets, money, file or network access, or a data migration.

## Compact

`ponytail:ponytail-review` on the change. Apply its "not needed" findings
(delete, merge, inline) and fix the correctness and safety findings it
raises. Then search for existing files the change left with no references (a
module the new code replaced, with its tests and fixtures) and delete them: a
review of the diff does not look for them. Re-run the checks.

Compaction stays inside the change. It never rewrites code the change did
not touch: that is a refactor nobody asked for.

*Ponytail missing*: `simplify` compacts instead. It starts several review
agents, so for a change of a few dozen lines read the change for dead and
duplicated code yourself instead. *Both missing*: skip this step.

## Bugs

The built-in `code-review` on the compacted change, at the effort your skill
names: `low`, `medium` or `high`. Never `max`: it starts many reviewers and
only the user may ask for it. Ponytail judges what is not needed; this one
hunts what is wrong. Fix what it confirms and re-run the checks.

*`code-review` missing*: skip this step and open the report with "no bug
review ran".

## Limits

For each limit and error path the change adds, try it once with a realistic
input well past the boundary, not one unit over. A review reads the code and
cannot see how the runtime really behaves.

## Security

Risk-bearing changes only: `security-review` on the reviewed change; fix what
it confirms. It reads the diff of the session's working directory, so if that
is not the project, or the change is a commit range, write the diff to a
file and hand it that. Name the untracked files to it as well. Other changes
skip it, because the bug review already covers ordinary safety.

*`security-review` missing, or unable to start*: skip it and say so in the
report. It needs the remote's default branch (`origin/HEAD`), so it cannot
start in a repository without a remote, and a diff file does not get around
that.

## Findings

A finding is worth acting on only with evidence: the file and line, and a
concrete scenario (this input, in this state, gives this wrong result). A
finding without a scenario is a guess. Go and get the scenario, or drop it.

- **Confirmed**: you reproduced it, or the code proves it on reading. Fix it.
- **Plausible**: it might be real and you could not show it. Report it and
  leave the code alone: a fix for a bug that is not there is a new bug.

**Apply defects, suggest taste.** Fix what is wrong: bugs, accessibility
failures, broken states, dropped frames, dead code. Collect what is a matter
of taste or widens the scope as suggestions for the report and leave it
unapplied. A run that restyles on a reviewer's whim drifts away from what
the user asked for.

One fix round, then the checks again. Review a second time only where the
fixes were substantial.

**Never imitate a missing reviewer.** A review written from memory in the
reviewer's name gives the user confidence nothing earned. Skip the step and
say it was skipped.
