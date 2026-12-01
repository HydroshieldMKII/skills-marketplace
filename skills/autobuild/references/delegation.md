# Delegation

Applies only when the user turned delegation on at Stage 0 of SKILL.md.
"The board" is the task board of Stage 3.

## Who does the work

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

## Model tiering

Give each delegated task the cheapest tier that can do it well, and pass
`model` and `effort` on the Agent call:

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

**Sonnet is the default.** A task that fits no row goes to sonnet. Pick
opus up front only when the task matches an opus row, and write the
reason in its board row; otherwise opus comes only through escalation.

Judge each task on its own difficulty, not its stage: a one-file phase in
a large project is still a sonnet task. Haiku fits only work with no
decisions in it; if the brief would have to say "figure out", "decide" or
"investigate", it is a sonnet task at least. Escalate one tier (haiku,
sonnet, opus) when an agent fails its check twice, rather than retrying it
a third time; a debugging agent escalates after one failure, because it
already follows a failed fix. When opus also fails, or a debugging pass
finds no cause, mark the task failed on the board, carry on with what
does not depend on it, and report it (in regular mode, ask the user).

## Split blocked work

A task is rarely blocked as a whole. When you add one to the board,
split off the parts that can start before its blocker clears, each as its
own row:

- **Check runs**: test suites, builds and benchmarks on code no writer is
  still changing. Run them yourself in the background: committed code from
  a separate checkout, uncommitted code in the shared tree while no writer
  is touching those files. Only the setup the tier table names goes to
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

## The loop

Run this before anything else in Stage 3, and again each time an agent
finishes:

1. **Update the board** from the result: mark tasks done or failed, add the
   tasks the result created, and unblock what it cleared.
2. **Dispatch every ready task**, up to 3 agents that write code and 5 in
   total. Reviewers, searchers, check runs and prep only read, so they
   share the remaining slots; check runs you start yourself take none.
   Pick each agent's tier from the tier table. Never wait for a whole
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

## Brief

An agent starts with no context, so every brief contains:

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
