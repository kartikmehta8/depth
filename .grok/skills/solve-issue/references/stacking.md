# Stacked PRs: how to create, check, and retarget them

A stacked PR is based on another open PR's branch (the parent) instead of
the target branch. Use it only when the issue needs code that exists only in
that parent. Never force-push to make a stack work.

## Find the parent's branch

```bash
gh pr view <parent-pr> --json number,state,isDraft,headRefName,baseRefName,headRepositoryOwner,updatedAt,mergeable
```

Stack only when all of these are true:

1. `state` is `OPEN`.
2. `headRepositoryOwner` is this repo's owner (not a fork, not another repo).
3. `updatedAt` is within the last 14 days, or the user confirmed it is still active.
4. `baseRefName` is the target branch, or itself a parent that is at most 1 level deep (stack depth at most 2).

## Create the stacked branch

```bash
git fetch origin
git switch -c <type>/<N>-<short-slug> origin/<parent-head-branch>
```

## Open the stacked PR

- `gh pr create --base <parent-head-branch> ...`, so the diff shows only this issue's changes.
- The PR body starts with two lines above the Summary:
  ```
  Stacked on #<parent-pr>. Merge #<parent-pr> first.
  Target after merge: <target-branch>.
  ```
- Keep `Closes #<N>` as usual. The issue closes when this PR reaches the target branch.

## Late discovery (found the dependency after branching from the target)

The branch is not pushed yet, so moving it is safe:

```bash
git fetch origin
git rebase --onto origin/<parent-head-branch> origin/<target> <branch>
```

Rerun the full check set and the review gate after the move. Already pushed:
stop and ask; moving a pushed branch needs a force-push, which always needs
the user's approval.

## Parent changed while this PR is open

| Parent state | Do this |
|---|---|
| New commits pushed | `git fetch origin && git merge origin/<parent-head-branch>`, rerun checks, push. |
| Merged into the target | GitHub usually retargets this PR to the target automatically when the parent branch is deleted. If not: `gh pr edit <pr> --base <target>`. Then `git fetch origin && git merge origin/<target>`, resolve conflicts, rerun checks and the review gate, push. Remove the "Stacked on" lines from the PR body. |
| Closed without merging | Stop and ask. Options: rebuild on the target with the needed parts, or wait. |
| Squash-merged | Same as merged. Merging `origin/<target>` into this branch clears the duplicate commits from the diff without a force-push. |

## Never

- Stack on a PR from a fork or another repository.
- Stack just to avoid merge conflicts. Overlapping files without a code dependency means: base on the target and mention the overlap in the PR **Notes**.
- Merge a stacked PR before its parent.
- Force-push to retarget. Use `git merge`, or ask first.
