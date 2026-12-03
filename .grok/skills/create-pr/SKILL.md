---
name: create-pr
description: >
  Create a GitHub pull request end to end and get it green: check the branch
  is ready, run the review gate (clean-code, then secure-code, then
  ponytail; fix every P0 and P1), gather the linked issue's acceptance criteria and edge cases,
  write a complete PR description (summary, changes, Mermaid diagrams when a
  flow or data model changed, acceptance-criteria coverage, edge cases,
  testing instructions, risk and rollback, reviewer checklist), get
  confirmation, push, open the PR, then loop on CI workflows and review
  comments until every required check passes. Use when the user says "create
  a PR", "open a pull request", "raise a PR", "write the PR description",
  "get CI green", or when solve-issue reaches its PR phase.
argument-hint: "[issue-number] [--base <branch>] [--draft]"
---

# create-pr

Goal: a PR a reviewer can understand in 2 minutes and approve with
confidence, and every required CI check green.

Works with: `solve-issue` (calls this skill for its PR phase), `i-have-adhd`
(wording), `ponytail` (REVIEW mode before opening).

## Hard rules

1. **Only the user is the author.** Never add `Co-Authored-By` trailers, "Generated with ...", robot emoji, or any mention of AI in commits, PR titles, PR bodies, or review replies.
2. **Never fake green.** Never skip, disable, or edit a workflow to avoid a failure. Never use `--no-verify`, admin merge, or "bypass branch protection".
3. **Pushing the feature branch and opening the PR need no approval** once the review gate passes (`CLAUDE.md` autonomy tiers). Without `CLAUDE.md`, ask first.
4. **Never merge** unless the user explicitly asks. Merging, force-push, and deleting branches always stop for the user.
5. Writing style: plain words, short sentences, no em dashes, no filler.

## The flow

| Step | What | Time (typical) |
|---|---|---|
| 1 | Preflight | 2 min |
| 2 | Review gate: clean-code, secure-code, ponytail | 10 to 20 min |
| 3 | Gather context | 3 min |
| 4 | Pick the template | 1 min |
| 5 | Decide on diagrams | 2 to 5 min |
| 6 | Write title and body | 5 min |
| 7 | Description check | 2 min |
| 8 | Confirm | 1 min |
| 9 | Push and open | 1 min |
| 10 | CI loop until green | varies |
| 11 | Review loop | varies |
| 12 | Report | 1 min |

Restate progress in every message: "Step 10 of 12: CI running, 3 of 5 checks green."

## Step 1: Preflight

```bash
gh auth status
git status --porcelain
git branch --show-current
gh repo view --json defaultBranchRef -q .defaultBranchRef.name
```

Stop and fix (or ask) when:

1. **On the base branch.** Create a feature branch first: `git switch -c <type>/<issue>-<slug>`.
2. **Uncommitted changes.** Ask whether they belong in this PR. Commit them or leave them out; never discard them.
3. **No commits ahead of base.** Nothing to open: `git log --oneline origin/<base>..HEAD` is empty.
4. **Behind base** (the chosen base below: target or stacked parent). `git fetch origin`, then:
   - Branch not pushed yet: `git rebase origin/<base>`.
   - Branch already pushed or shared: `git merge origin/<base>` (no force push), unless the repo says to rebase.
   - Conflicts: resolve them, rerun the checks, and mention them in **Notes**.
5. **Local checks not run since the last commit.** Run the repo's full test suite, lint, type check, format check, and build. Everything must pass with zero errors and zero warnings. The review gate (Step 2) runs next either way.
6. **A PR already exists for this branch:** `gh pr view --json url,state`. Update it (`gh pr edit`) instead of opening a second one.

Base branch, first that applies:

1. The user passed `--base`, or `solve-issue` Phase 11a decided it (target or stacked parent).
2. **Stacked branch:** HEAD contains an open PR's branch that is not yet in the target. Check each open PR in this repo:
   ```bash
   gh pr list --state open --json number,headRefName --jq '.[] | "\(.number) \(.headRefName)"'
   git merge-base --is-ancestor origin/<headRefName> HEAD && ! git merge-base --is-ancestor origin/<headRefName> origin/<target>
   ```
   Both true: base = that PR's branch, and the body starts with "Stacked on #<P>. Merge #<P> first." (see `solve-issue/references/stacking.md`).
3. The branch `CONTRIBUTING.md`, `CLAUDE.md`, `AGENTS.md`, or the PR template names as the PR target (for example `staging` or `develop`).
4. The repo default.

## Step 2: Review gate (every PR, always, automatic)

Every PR passes this gate before anything is pushed. It runs three reviews
on the full branch diff, in this order, and fixes what they find.

1. **clean-code** review mode (`clean-code` Part E)
2. **secure-code** review (`secure-code` Step 4)
3. **ponytail** REVIEW mode (`ponytail/references/review.md`)

Do not reorder. Do not skip one because the change "looks small".

Skip the whole gate only when it already passed in this session on the
current `HEAD` (for example `solve-issue` Phase 9) and nothing changed since.

### Severity (same scale for all three)

| Level | Meaning | Action |
|---|---|---|
| P0 | Broken or exploitable now | Fix now |
| P1 | Must not merge like this | Fix now |
| P2 | Should improve | Fix if in scope and under about 10 minutes; otherwise list in PR **Notes** |
| P3 | Nice to have | List in **Notes** or skip |

### The loop

1. Run review 1. Fix every P0 and P1 it found. Rerun the full check set (all tests, lint, type check, format check, build).
2. Run review 2 the same way. Then review 3.
3. If any fix was made in this round, start a new round at review 1. A fix can create a new finding.
4. The gate passes when one full round finds **zero P0 and zero P1** and every check is green.
5. At most 3 rounds. Still P0 or P1 after round 3: stop. Do not open the PR. Report the open findings and ask one question.

Rules for fixes:

1. Each fix is its own commit with a neutral message: `test: cover expired invite`, `refactor: reuse paginate helper`, `fix(invites): scope lookup to the caller's org`.
2. A fix must not break an acceptance criterion. If it would, stop and ask.
3. A skill is not installed: say which one in the report. Never skip it silently.

Record the result for the PR body:

```
Review gate: clean-code P0 0 / P1 0, secure-code P0 0 / P1 0, ponytail P0 0 / P1 0. P2 left: 2 (see Notes).
```

## Step 3: Gather context

1. **Linked issue.** From the argument, the branch name (`fix/42-...`), or commit messages (`#42`). Read it: `gh issue view <N> --comments`. Copy out every acceptance criterion, edge case, and testing instruction.
2. **Commits:** `git log --oneline origin/<base>..HEAD`
3. **Diff:** `git diff --stat origin/<base>...HEAD`, then read the full diff.
4. **Tests:** which tests were added or changed, and the commands that passed with their results.
5. **Risk signals in the diff** (these also trigger the **Security** section): migrations, changed API contracts, config or env changes, dependency changes, permission or auth code, money code, deleted files.

No linked issue: ask for one, or write the summary and criteria from the diff and mark the PR body "No linked issue".

## Step 4: Pick the template

1. Check for a repo template: `.github/pull_request_template.md`, `.github/PULL_REQUEST_TEMPLATE/*.md`, `docs/pull_request_template.md`, or `PULL_REQUEST_TEMPLATE.md` at the root.
2. Repo template exists: use its headings and order. Put the content from Step 6 under the matching headings. Keep any checkboxes it requires and tick only what is true.
3. No template: use the body in Step 6.

## Step 5: Decide on diagrams

GitHub renders Mermaid in PR bodies (a fenced code block with the `mermaid` language).

**Add a diagram when the PR changes:**

| Change | Diagram type |
|---|---|
| Calls between services, APIs, webhooks, queues | `sequenceDiagram` |
| A multi-step process, branching logic, a pipeline | `flowchart` |
| Status transitions (order, subscription, job states) | `stateDiagram-v2` |
| Tables and their relationships | `erDiagram` |

**Skip the diagram when** the change is one function, a pure refactor with no behavior change, copy or styling, a dependency bump, or docs.

Rules:

1. Show only what this PR touches. At most about 12 nodes or participants.
2. Flow changed: show the new flow. Add a "Before" diagram only when the difference matters to the reviewer.
3. Label every arrow with the action or message (`POST /invites`, `emits invite.created`).
4. Use the real names from the code (service, function, table names).
5. No colors, no styling, no clever layout.

Syntax that breaks rendering (check before publishing):

- Labels with parentheses, brackets, colons, or quotes: wrap the label in double quotes, `A["resolve(token)"]`.
- The word `end` as a flowchart node id or label breaks parsing. Use `End` or `done`.
- Participant names with spaces: `participant API as "Billing API"`.
- One statement per line. No trailing semicolons needed.
- If `npx` is available, validate: save the diagram to `/tmp/d.mmd` and run `npx -y @mermaid-js/mermaid-cli -i /tmp/d.mmd -o /tmp/d.svg`. Delete both files after.

Templates are in `references/mermaid.md`.

## Step 6: Write title and body

**Title:** Conventional Commits format, under 72 characters, describes the
change, no issue number: `fix(invites): resolve invite links by token`.

**Body** (delete a section only where the note allows it):

````markdown
<Stacked PRs only, otherwise delete these two lines:>
Stacked on #<P>. Merge #<P> first.
Target after merge: <target-branch>.

## Summary
<2 to 4 sentences: what changed, why, and the user-visible effect.>

Closes #<N>

## Changes
- <one bullet per meaningful change, max 5, most important first>

## How it works
<Only when a flow, state machine, or data model changed. Otherwise delete.>

```mermaid
sequenceDiagram
    participant U as User
    participant API
    U->>API: GET /join/:token
    API-->>U: join page
```

## Acceptance criteria
| Criterion | How it is met | Test |
|---|---|---|
| <from the issue> | <file or behavior> | `<test name>` |

## Edge cases covered
- <case>: <behavior> (`<test name>`)

## Testing
**Automated**
- `<command>`: <result, for example "212 passed">
- New tests: `<file>` (<count>)

**Manual**
1. <setup>
2. <action>
3. Expected: <what the reviewer should see>

**Review gate**
- clean-code, secure-code, ponytail: 0 P0, 0 P1. P2 left: <n> (see Notes).

## Risk and rollback
- Risk: <low / medium / high>, because <reason>
- Migrations: <none, or what runs and whether it is reversible>
- Breaking changes: <none, or who is affected and what they must do>
- Rollback: <revert the PR / turn off flag X / run down migration>

## Security
<Required when the diff touches auth, permissions, user input, data access, files, URLs, webhooks, payments, secrets, or dependencies. Otherwise delete. At most 5 bullets, from `secure-code` Step 5.>
- Exposes: <new route, input, or data>
- Protected by: <auth check, validation, rate limit>
- Tests: `<security test names>`
- Tools: <`pnpm audit`: 0 vulnerabilities; secret scan clean>

## Screenshots
<UI changes only: before and after. Otherwise delete.>

## Reviewer checklist
- [x] Review gate passed: clean-code, secure-code, ponytail with 0 P0 and 0 P1
- [x] Tests added for every acceptance criterion and edge case
- [x] Full test suite, lint, type check, format check, and build pass locally
- [x] Code is clean, consistent with the codebase, formatted, and linted
- [x] UI changes checked at phone, tablet, and desktop widths (screenshots above)
- [x] Docs, types, and config examples updated where behavior changed
- [x] Security review done (`secure-code`): server-side auth checks, validated input, no secrets in code, logs, or client
- [x] No unrelated changes in the diff

## Notes
<Pre-existing failures, follow-up issues, decisions the reviewer should know. Delete if none.>
````

Rules for the body:

1. `Closes #<N>` is required when there is an issue. It links the PR and closes the issue on merge. Cross-repo: `Closes owner/repo#<N>`. Several issues: one `Closes` line each.
2. Tick a checklist box only if it is true. Unticked boxes get a one-line reason in **Notes**.
3. Every acceptance criterion from the issue appears in the table. One not met: say so in the row and explain in **Notes**. Never drop it silently.
4. Testing results are real output from commands you ran, not predictions.
5. Plain words. No em dashes. No "This PR...". No AI mentions.

## Step 7: Description check (tick every box)

- [ ] Title follows Conventional Commits, under 72 characters, no issue number
- [ ] Summary says what, why, and the user-visible effect
- [ ] `Closes #<N>` present (or "No linked issue" stated)
- [ ] Base is right: target branch, or the parent PR's branch with "Stacked on #P" at the top
- [ ] Every acceptance criterion from the issue is in the table
- [ ] Every edge case from the issue is listed with its test
- [ ] Diagram added if a flow, state, or data model changed, and its syntax checked
- [ ] Manual testing steps end with "Expected:"
- [ ] Risk and rollback filled in
- [ ] Security section filled in when the diff touches auth, input, data, files, webhooks, payments, secrets, or dependencies
- [ ] No unfixed vulnerability details in the public PR body
- [ ] Review gate passed on the latest commit and its result is in the body
- [ ] No `Co-Authored-By`, no AI mentions, no em dashes

## Step 8: Confirm

By default (autonomy tiers in `CLAUDE.md`): no question. Continue to Step 9
and include the title and body in the final report.

Ask "Push and open the PR?" first, showing branch, base, commit list, diff
stat, title, and body, only when:

1. The user asked to review PRs before they open.
2. The branch would push to the default or a protected branch.
3. `CLAUDE.md` is not installed.

## Step 9: Push and open

```bash
git push -u origin <branch>
gh pr create --base <base> --head <branch> --title "<title>" --body-file /tmp/pr-body.md --assignee @me
rm /tmp/pr-body.md
```

- `--draft` when the user asked for a draft or the work is not finished.
- `--label <label>` only with labels that exist (`gh label list`).
- `--reviewer <user>` only when the user or the repo's CODEOWNERS says who.
- `--assignee @me` fails without repo permission: retry without it.

## Step 10: CI loop until green

```bash
gh pr checks <pr> --watch
```

1. **No checks reported** after 2 minutes: the repo may have no workflows for this branch. Check `.github/workflows/`. Report "No CI configured" and continue.
2. **A check fails:**
   ```bash
   gh run list --branch <branch> --limit 5
   gh run view <run-id> --log-failed
   ```
   Read the failure. Reproduce it locally with the same command the workflow runs. Fix the cause, rerun the full local checks, commit (`fix(ci): <what>` or a normal fix commit), push. Watch again.
3. **Looks flaky** (passes locally, unrelated to the diff): rerun once with `gh run rerun <run-id> --failed`. Still failing: treat it as a real failure or report it as flaky with the test name. Never rerun until it passes by luck.
4. **Fails on the base branch too:** prove it (`gh run list --branch <base> --limit 3`). Report it as pre-existing in **Notes**. Do not hide it.
5. **Same failure 3 times:** stop. Report what fails, what you tried, and one question.
6. **Needs secrets or approval you do not have** (for example workflows from forks): report exactly which check is blocked and why.

Done when every required check passes: `gh pr checks <pr> --required`.
Optional checks that fail get a line in **Notes**.

## Step 11: Review loop

```bash
gh pr view <pr> --comments
gh api repos/{owner}/{repo}/pulls/<pr>/comments
```

1. Handle each comment: fix it in its own commit, or reply with a reason if you disagree.
2. Reply on the thread with what changed and the commit sha.
3. Out-of-scope requests: reply, and offer a follow-up issue (`create-issue`).
4. Push, then return to Step 10 (CI loop). Changes made for review comments go through the review gate (Step 2) again first.
5. Keep the PR body true. When commits change the behavior or tests, update it: `gh pr edit <pr> --body-file /tmp/pr-body.md`.

## Merge (only when the user asks)

1. Every required check green and required approvals present. Stacked PR: its parent is merged first.
2. Use the repo's merge method (squash, merge, or rebase; check `CONTRIBUTING.md` or recent merged PRs).
3. `gh pr merge <pr> --squash --delete-branch` (or the repo's method).
4. Confirm the issue closed: `gh issue view <N> --json state`.
5. If the repo deploys on merge, watch that workflow and report its result.

## Step 12: Report (i-have-adhd format)

```
PR #<pr>: <title>
<url>
CI: <N of N> required checks green. Closes #<issue>.
Covered: <K> acceptance criteria, <M> edge cases, <T> new tests.
Next: review the PR (about <X> minutes, <Y> files).
```

Blocked:

```
PR #<pr> blocked at step <S>: <reason in one line>.
Tried: <1 to 3 bullets>.
Need from you: <one question or action>.
```
