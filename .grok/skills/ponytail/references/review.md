# Ponytail REVIEW mode: over-engineering review of a diff

Review a diff for unnecessary complexity. One line per finding: location,
what to cut, what replaces it. The diff's best outcome is getting shorter.

## Get the diff

Pick the first that applies:

1. A PR number was given: `gh pr diff <number>`
2. A branch was given: `git diff <default-branch>...<branch>`
3. Nothing was given: `git diff <default-branch>...HEAD` plus `git diff` for uncommitted work

Find the default branch with `git symbolic-ref refs/remotes/origin/HEAD` (strip `refs/remotes/origin/`).

Read each changed file in full, not just the hunks. Reuse findings ("this
already exists in `utils/x.ts`") need the surrounding code.

## Format

`L<line>: <tag> <what>. <replacement>.`, or `<file>:L<line>: ...` for
multi-file diffs.

Tags:

- `delete:` dead code, unused flexibility, speculative feature. Replacement: nothing.
- `reuse:` re-implements a helper, util, or type that already exists in this codebase. Name the existing one and its path.
- `stdlib:` hand-rolled thing the standard library ships. Name the function.
- `native:` dependency or code doing what the platform already does. Name the feature.
- `yagni:` abstraction with one implementation, config nobody sets, layer with one caller.
- `shrink:` same logic, fewer lines. Show the shorter form.

## Examples

Bad: "This EmailValidator class might be more complex than necessary, have you
considered whether all these validation rules are needed at this stage?"

Good: `L12-38: stdlib: 27-line validator class. "@" in email, 1 line, real validation is the confirmation mail.`

Good: `L4: native: moment.js imported for one format call. Intl.DateTimeFormat, 0 deps.`

Good: `repo.py:L88: yagni: AbstractRepository with one implementation. Inline it until a second one exists.`

Good: `L52-71: delete: retry wrapper around an idempotent local call. Nothing replaces it.`

Good: `L30-44: shrink: manual loop builds dict. dict(zip(keys, values)), 1 line.`

Good: `api/users.ts:L20-35: reuse: hand-rolled pagination. paginate() in lib/pagination.ts does this.`

## Severity (used by the review gate before every PR)

Put the severity first on each finding: `P1 L12-38: reuse: ...`.

| Level | Findings |
|---|---|
| P0 | None. Complexity alone is never an emergency. |
| P1 | `reuse:` duplicates a helper that already exists. `native:` or `stdlib:` where the diff adds a new dependency for it. `delete:` dead code or a speculative feature added in this diff. `yagni:` abstraction added in this diff with one implementation or one caller. |
| P2 | `shrink:` and `stdlib:` on code that works but is longer than needed. |
| P3 | Shrinks of 3 lines or fewer. |

End with the summary line: `ponytail: P0 0, P1 <n>, P2 <n>, P3 <n>. net: -<N> lines possible.`

## Scoring

End with the only metric that matters: `net: -<N> lines possible.`

If there is nothing to cut, say `Lean already. Ship.` and stop.

## Boundaries

Scope: over-engineering and complexity only. Correctness bugs, security holes,
and performance are explicitly out of scope; route them to a normal review
pass. A smoke test, a regression test, or a test required by an acceptance
criterion is the minimum, not bloat; never flag it for deletion. Doc blocks
required by the `clean-code` skill are not bloat either.

Lists findings only. Applies nothing. When run inside the review gate
(`create-pr` Step 2), the gate applies the P0 and P1 fixes.
