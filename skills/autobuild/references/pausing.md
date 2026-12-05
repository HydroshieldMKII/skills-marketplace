# Pausing and resuming a run

Applies to standard and large runs, when the user says stop or a usage
limit cut the run (then do this on your next turn). "The board" is the task
board of Stage 3 of SKILL.md.

1. Message each running writer (SendMessage) to stop and report the files it
   touched, its state and its next step. If the user allowed commits, it
   also commits its work as WIP on its own branch.
2. On the board (before Stage 3: in the PAUSED note), set running reviews,
   searches and prep to "ready, re-run from scratch" and ignore their late
   output.
3. Above the board in `progress.md`, add a PAUSED note naming every branch,
   worktree and untracked file the run made, and what each writer reported
   (an unreachable agent: "state unknown, inspect its files").
4. Run `wait` (see "Register the run" in SKILL.md), then stop.

To resume, read that note and each branch's last commit before dispatching
anything, then delete the note. In a new session, run `set` again first.
