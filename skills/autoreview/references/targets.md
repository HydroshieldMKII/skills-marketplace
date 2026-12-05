# Review targets

How to turn what the request names into an exact diff. `SNAP` stands for the
`snapshot.mjs` command that SKILL.md gives.

## The base

The base is what the change is measured against.

1. A pull request: its own base branch.
2. Otherwise the repository's default branch on the remote:
   `git symbolic-ref -q --short refs/remotes/origin/HEAD`; if that is unset,
   `origin/main` or `origin/master`, whichever exists; with no remote, the
   local `main` or `master`.
3. If the current branch is the default branch, the base is its upstream
   (`@{u}`): the change is what has not been pushed.

Always diff from the merge base, `git merge-base <base> HEAD`, not from the
tip of the base. Otherwise everything merged into the base since the branch
started shows up as if this change had removed it.

Do not fetch just to review. If the remote-tracking ref looks old, say so
under Coverage.

## Nothing named, or the current branch

Everything the branch adds, uncommitted and untracked files included. The
snapshot is the "after" side, which is how untracked files get into the
diff:

```
MB=$(git merge-base <base> HEAD)
TREE=$(SNAP save)
git diff --stat $MB $TREE
git diff --name-status $MB $TREE
git diff $MB $TREE -- <path>          # read it file by file
```

`TREE` is also the state you return to: keep it for the undo line.

## `uncommitted`

```
TREE=$(SNAP save)
git diff --name-status HEAD $TREE
git diff HEAD $TREE -- <path>
```

In a repository with no commit yet, every file is new: list them with
`git ls-tree -r --name-only $TREE`.

## A path

Add `-- <path>` to the commands of the row that applies. Say in the report
that the review was limited to that path.

## Another branch, a commit or a range

Not editable: the run is in report mode.

```
git diff --name-status <base>...<branch>      # a branch: three dots
git diff --name-status <a>..<b>               # a range, as the user wrote it
git show --stat <commit>                      # one commit
```

To run its checks, use a scratch worktree at its head.

## A pull request

```
gh pr view <n> --json title,body,baseRefName,headRefName,headRefOid,url
gh pr diff <n>
git rev-parse HEAD
```

- The title and body are the first source of intent (Stage 1).
- If `headRefOid` equals `HEAD`, the pull request is what is checked out:
  treat it as "the current branch" with `origin/<baseRefName>` as the base.
  It is editable.
- Otherwise the run is in report mode. Never check the branch out over the
  user's work.

If `gh` is not installed or not signed in, say so. Regular mode asks for the
branch name; fast and report modes end with that as the reason.

## Handing a diff to a reviewer

`code-review` and `security-review` read the working directory's own diff.
For any target that is not exactly that, write the diff to a file in your
scratch directory and pass them the file:

```
git diff $MB $TREE > <scratch>/target.diff
```

Name the new files in the request as well: a reviewer that opens only the
files it knows about will miss them.
