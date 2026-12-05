# Rewriting commits that are already pushed

Only when the user asks for it in words: "re-author the last commit and
force-push", "remove the co-author from what I pushed". A rewrite replaces
commits other people may already have, so it is never a side effect of
shipping, and `clean` refuses it without `--allow-pushed`.

`SHIP` stands for the `ship.mjs` command that SKILL.md gives.

## Before

1. **Name what will be replaced.** List the commits (`git log --oneline
   <base>..HEAD`) and say which branch on which remote will be overwritten.
   Regular mode waits for a go; in fast mode the request is the go.
2. **The default branch** is rewritten only if the request names that
   branch. "Fix my last commit" on `main` is not enough: run `wait` and ask.
3. **Fetch first**: `git fetch origin <branch>`. If the remote has commits
   you do not have, Stop: rewriting now would discard them.
4. **Keep the old tip**: `OLD=$(git rev-parse HEAD)`. It is your check and
   the user's way back.

## Rewrite

`<base>` is the commit just before the first one to rewrite.

```
SHIP clean --author "Name <email>" --base <base> --allow-pushed
```

It changes only commits whose author or committer is an assistant, or whose
message credits one. Authors' dates are kept.

Then prove that nothing but the metadata changed. This must print nothing:

```
git diff $OLD HEAD
```

If it prints anything, Stop and report both hashes. Do not push, and do not
reset: the user decides what to do with a rewrite that changed content.

## Push

Run `preflight` again: the hook refuses a push whose `HEAD` has not passed
it. Then:

```
git push --force-with-lease=<branch>:$OLD origin <branch>
```

Never a plain `--force`. The lease makes the push fail if the remote moved
since you fetched, instead of overwriting someone's work.

If the remote refuses (a protected branch does not allow force-pushes),
Stop and quote it. Do not look for another way in.

## Report

- The old and the new hash of each rewritten commit.
- That `git diff` between the old and the new tip was empty.
- That anyone who pulled the old commits must run `git fetch` and reset
  their branch to the remote's.
- How to go back: `git push --force-with-lease=<branch>:<new tip> origin
  $OLD:<branch>`, while the old commit still exists locally.
