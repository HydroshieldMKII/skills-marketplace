# Bug kinds

Read the row for the kind of bug in front of you. Each one is reproduced and
verified differently, and each has a wrong fix that looks right.

## Contents

- [Flaky or intermittent](#flaky-or-intermittent)
- [Race or concurrency](#race-or-concurrency)
- [Performance regression](#performance-regression)
- [Environment-specific](#environment-specific)
- [CI-only](#ci-only)
- [Data-dependent](#data-dependent)
- [Visual or UI](#visual-or-ui)
- [Leak](#leak)
- [Build, type or lint error](#build-type-or-lint-error)
- [Crash with a stack trace](#crash-with-a-stack-trace)

## Flaky or intermittent

**Reproduce**: run it in a loop and count. The failure rate `p` is what you
measure, so write down runs and failures. To raise the rate, vary what tests
usually hold still: order (a random seed), parallelism, the clock, the time
zone and locale, leftover state from a previous test.

**Verify**: a pass proves little when the bug fails one time in ten. Run the
fixed code `m` times with `(1 - p)^m` under 1%:

| Failure rate before | Runs needed after |
|---|---|
| 50% | 7 |
| 20% | 21 |
| 10% | 44 |
| 5% | 90 |
| 1% | 459 |

If the bug is too rare to measure, runs cannot verify the fix. Treat it as
hard: the cause must be proven from the code, and the report says the fix is
"unverified by runs".

**The wrong fix**: a retry, a longer timeout, or a `sleep`. They lower the
rate and leave the bug.

## Race or concurrency

**Reproduce**: force the bad interleaving instead of waiting for it. Put a
barrier, a latch or an injected delay at the suspect point, or run on a
single-threaded scheduler you control. A reproduction that depends on
timing luck is a flaky test in waiting.

**Verify**: the forced interleaving passes, then the loop from the flaky row.

**The wrong fix**: a delay that makes the window smaller. The fix removes
the shared state or the ordering assumption, or makes the operation atomic.
The regression test must not rely on `sleep`.

## Performance regression

**Reproduce**: a measurement, not an impression. Fixed input, a warm-up, at
least five runs, the median. Measure the last known good commit the same way
in a scratch worktree: without a baseline number there is no regression to
fix.

**Root cause**: bisect with a script that exits non-zero when the median is
over a threshold between the two numbers.

**Verify**: the number is back near the baseline. Report both numbers and
the machine they came from.

**Regression test**: only one that is stable. Count what the code does (the
queries, the calls, the allocations) rather than how long it took: a
wall-clock assertion fails on a busy machine.

## Environment-specific

It works here and fails there. List the differences before theorising:
runtime and dependency versions (compare lockfiles), configuration and
environment variables, data volume and shape, time zone and locale,
case-sensitive file names, path separators and line endings, network access,
permissions, and how many things run at once.

**Reproduce**: recreate the one difference locally: set the variable, pin
the version, use the container image the other environment names. Never run
a reproduction against production.

**Verify**: in the recreated environment. If the difference cannot be
recreated, the fix is "unverified there": say how the user can confirm it.

## CI-only

Read the CI configuration and the failing job's log first (`gh run view
--log-failed` when `gh` is available). Run the exact command with the same
environment variables.

The usual causes: a clean checkout (a file that exists on your machine and
is not tracked), a cache, test order, a version the CI image pins, parallel
jobs sharing a resource. Check the clean-checkout case in a scratch
worktree: it has only tracked files.

## Data-dependent

Only some records trigger it. Find what they have in common: an empty or
null field, a length, an encoding, a duplicate, a boundary date, an old
format.

**Reproduce**: build the smallest record that triggers it. Regular mode may
ask the user for an anonymised sample; fast mode builds it from the schema
and the symptom. Never copy real user data into a test or a fixture.

**Also report**: which stored records are affected and how to find them. The
code fix does not repair them (see Stops in SKILL.md).

## Visual or UI

**Reproduce**: in a browser or on the device, with the exact viewport,
theme, zoom, input and state. Take a screenshot before.

**Verify**: look at it again, same conditions, and at the neighbouring
states (hover, focus, empty, loading, error, long text, narrow width). A fix
that moves the breakage to the next state is common.

**Regression test**: at the level the project already tests UI (component,
end to end, visual snapshot). If it tests no UI, test the state logic and
record the manual check in the report.

## Leak

Memory, file handles, connections, listeners, timers.

**Reproduce**: repeat the operation and measure the resource after each
batch. Growth that does not level off is the bug; a single high reading is
not.

**Root cause**: compare two snapshots (heap, open handles) taken some
iterations apart, and look at what accumulated.

**Verify**: the same loop, with the resource flat.

## Build, type or lint error

The command is the reproduction. If it worked before, the cause is usually a
version: diff the lockfile and the toolchain version against the last good
commit before reading any code. A dependency that changed is the dependency
row of Stops.

**The wrong fix**: silencing it (a suppression comment, a looser rule, an
`any`). That is weakening a test.

## Crash with a stack trace

Start at the deepest frame that is in the project's own code, and read
upward. The trace shows where the program died. The cause is upstream of
it: the value was already wrong when it got there.

**The wrong fix**: a null check on the line that crashed.
