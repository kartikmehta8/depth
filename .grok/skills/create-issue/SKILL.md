---
name: create-issue
description: >
  Create a complete, crisp, ready-to-build issue end to end: research the
  codebase, check for duplicates, then write a description, scope, acceptance
  criteria, edge cases, testing instructions, and technical notes, get
  approval, and file it on GitHub (gh CLI) or the project's tracker. Every
  issue is written so another agent can solve it with the solve-issue skill
  without asking questions. Use when the user says "create an issue", "file a
  bug", "open a ticket", "write this up as an issue", "log this", "turn this
  into issues", or describes a bug, feature, improvement, or chore to track.
argument-hint: "<what the issue is about>"
---

# create-issue

Goal: an issue a stranger (human or agent) can pick up and finish without
asking a single question. Crisp beats long. Every line must be checkable or
useful.

Use with `i-have-adhd` for wording. Issues from this skill are the input for
`solve-issue`.

## The flow (about 5 to 10 minutes per issue)

1. Understand the request
2. Research the code
3. Check for duplicates
4. Classify and size
5. Draft with the template
6. Run the quality gate
7. Get approval
8. Create the issue
9. Report

## Step 1: Understand the request

Extract these from what the user said. Write them down for yourself:

1. **Type**: bug, feature, improvement, or chore.
2. **Problem**: what is wrong or missing, and who it hurts.
3. **Desired outcome**: what is true when this is done.
4. **Repository**: which repo it goes to. Default: the current directory's repo (`gh repo view --json nameWithOwner -q .nameWithOwner`).

If one of these is missing and you cannot infer it from the code, ask ONE
question at a time. Offer a default the user can accept with "yes":
"I'll file this as a bug in `owner/repo`, priority medium. OK?"

Never invent requirements the user did not state. Put guesses under
**Open questions** instead.

## Step 2: Research the code (skip only for non-code issues)

1. Find the code involved: search for the feature name, route, component, error message, or table.
2. Read those files. Note exact paths and function names.
3. For a bug: reproduce it or find the exact line that causes it. Note the actual vs expected behavior.
4. Find similar existing code the solution should reuse or mirror.
5. Find the existing tests for this area and the command that runs them.

This research goes into **Technical notes** so the solver starts fast.

## Step 3: Check for duplicates

```bash
gh issue list --state all --search "<2-3 key words>" --limit 20
```

- Exact duplicate is open: stop. Show the user the existing issue and offer to add a comment instead.
- Closed duplicate: mention it in **Notes** ("Regression of #123?").
- Related issue: link it in **Dependencies** or **Notes**.

## Step 4: Classify and size

| Size | Meaning |
|---|---|
| S | Under 2 hours. One file or one small area. |
| M | Half a day. A few files, one layer. |
| L | 1 to 2 days. Several layers (API + UI + DB). |
| XL | More than 2 days. **Split it.** |

Split when any of these is true: size XL, more than 7 acceptance criteria,
or the work spans independent areas that could ship separately. Each piece
becomes its own issue that ships value alone. Link them with
"Blocked by #N" in **Dependencies**.

## Step 5: Draft with the template

Title rules:

1. Starts with the type: `bug:`, `feat:`, `improvement:`, `chore:`.
2. Says the outcome, not the task: `bug: invite link 404s after org rename`, not `fix invite bug`.
3. Under 70 characters. No ticket numbers, no emoji.

Body template (copy exactly; delete a section only when the rule next to it allows):

```markdown
## Summary
<1 to 3 sentences: what is wrong or missing, who it affects, why it matters now.>

## Current behavior
<Bugs: exact steps to reproduce, what happens, error text, logs, screenshot links.
Features: what the user has to do today without this. Delete for chores.>

## Expected behavior
<What should happen instead, stated as observable behavior.>

## Scope
**In scope**
- <what this issue changes>

**Out of scope**
- <what it deliberately does not change, to stop scope creep>

## Acceptance criteria
- [ ] <observable, testable result 1>
- [ ] <observable, testable result 2>
- [ ] Tests cover the criteria above and the edge cases below
- [ ] Lint, type check, format check, and the full test suite pass

## Edge cases
- [ ] <edge case>: <expected behavior>
- [ ] <edge case>: <expected behavior>

## Testing instructions
**Automated**
- <test to add, and where; for example "unit test in `src/billing/credits.test.ts`">

**Manual**
1. <setup step>
2. <action>
3. Expected: <what you should see>

## Technical notes
- Likely files: `<path>`, `<path>`
- Reuse: `<existing helper or pattern and its path>`
- Constraints: <invariants, performance limits, backwards compatibility, migrations>
- Security: <who may do this, what data it touches, abuse to prevent. Delete for changes with no user or data path.>

## Dependencies
<Blocked by #N / Blocks #M / Related #K. Delete if none.>

## Open questions
<Anything unresolved, each with a proposed default. Delete if none.>
```

### Writing acceptance criteria

Each criterion is:

1. **Observable**: someone can see or measure it without reading the code.
2. **Testable**: a test or a manual check proves it true or false.
3. **One thing**: no "and" joining two outcomes.
4. **Behavior, not implementation**: "Expired links show 'Link expired' with a resend button", not "add an `isExpired` check".

Use Given / When / Then when the condition matters:
`Given an expired invite, when the user opens the link, then they see "Link expired" and a "Send a new link" button.`

Bad: `- [ ] Improve the invite flow`
Good: `- [ ] Opening an invite after the org is renamed lands on the join page (no 404)`

### Finding edge cases

Go through `references/edge-cases.md` and keep only the ones that apply to
this change. Each one says the input AND the expected behavior. Typical
count: 3 to 8. Zero edge cases is only valid for docs and trivial chores.

### Testing instructions

- **Automated**: name the test file (existing or new) and what each test proves. Bugs always include a regression test that fails before the fix.
- **Manual**: numbered steps someone can follow with no context, ending in "Expected: ...". Include the exact command, URL, or button.

## Step 6: Quality gate (tick every box before showing the draft)

- [ ] Title has a type prefix, says the outcome, is under 70 characters
- [ ] Summary says why, in at most 3 sentences
- [ ] Bugs have exact reproduction steps and the actual vs expected result
- [ ] Every acceptance criterion is observable, testable, and one thing
- [ ] Edge cases each state the expected behavior
- [ ] Testing instructions name the test files and end manual steps with "Expected:"
- [ ] Technical notes name real file paths you found in Step 2
- [ ] Out of scope is filled in
- [ ] No secrets, tokens, customer personal data, or internal URLs that should not be public
- [ ] Security vulnerabilities are NOT described in public issues; report them to the user privately instead
- [ ] Size is S, M, or L (XL was split)
- [ ] Plain words, no em dashes, no filler, no AI mentions

## Step 7: Get approval

Creating an issue is in the "do without asking" tier of `CLAUDE.md`, so by
default: run the quality gate, create the issue, and report the link.

Show the draft and ask "Create this issue?" first only when:

1. The user asked to review drafts first.
2. There is an open question you could not resolve with a safe default.
3. `CLAUDE.md` is not installed (then approval is the default).

## Step 8: Create the issue

1. Check which labels exist. Use only existing ones unless the user asks for new ones:
   ```bash
   gh label list --limit 100
   ```
2. Write the body to a temp file (avoids shell-quoting bugs), create the issue, then delete the file:
   ```bash
   gh issue create --repo <owner/repo> --title "<title>" --body-file /tmp/issue-body.md --label "<type-label>"
   rm /tmp/issue-body.md
   ```
3. Optional, only when the user asks or the repo convention requires: `--assignee @me`, `--milestone "<name>"`, `--project "<name>"`.
4. For split issues: create the blockers first, then put their numbers in the dependents' **Dependencies** section.

Other trackers (Linear, Jira): use the tracker's CLI or MCP tool with the
same title rules and body template. Map `bug/feat/improvement/chore` to the
tracker's labels and S/M/L to its estimate field.

## Step 9: Report

```
Created #<number>: <title>
<url>
Size: <S/M/L>. Labels: <labels>.
Next: run solve-issue <number>, or assign it.
```

For several issues, one line each, in dependency order.

## Worked example

User: "the invite link breaks if someone renames the org"

```markdown
Title: bug: invite link 404s after the org is renamed

## Summary
Invite links include the org slug. Renaming the org changes the slug, so
every pending invite 404s and invited users cannot join.

## Current behavior
1. Create org "Acme", invite bob@example.com
2. Rename the org to "Acme Inc"
3. Bob opens the invite link
4. Result: 404 page

## Expected behavior
Pending invites keep working after a rename and land on the join page.

## Scope
**In scope**
- Invite links resolve by invite token instead of org slug

**Out of scope**
- Changing the invite email design
- Redirects for other slug-based URLs

## Acceptance criteria
- [ ] An invite created before a rename opens the join page after the rename
- [ ] Links in already-sent emails keep working (old format still resolves)
- [ ] Tests cover the criteria above and the edge cases below
- [ ] Lint, type check, format check, and the full test suite pass

## Edge cases
- [ ] Org renamed twice: the invite still resolves
- [ ] Invite expired: shows "Link expired", not a 404
- [ ] Invite already accepted: shows "You're already a member"
- [ ] Unknown token: 404 with a link to the home page

## Testing instructions
**Automated**
- Regression test in `src/invites/resolve.test.ts`: rename, then resolve, expects the join page
- Tests for each edge case in the same file

**Manual**
1. Create an org and invite a test email
2. Rename the org in Settings
3. Open the invite link from the email
4. Expected: the join page for the renamed org

## Technical notes
- Likely files: `src/invites/resolve.ts`, `src/routes/join.ts`
- Reuse: `findInviteByToken()` in `src/invites/repository.ts`
- Constraints: old-format links are already in inboxes, keep them working
```
