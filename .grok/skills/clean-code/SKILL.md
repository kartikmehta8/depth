---
name: clean-code
description: >
  Coding and testing standard for every code change, in any language. Every
  file gets a file-level doc block, every function, method, and class gets a
  doc block, and there are NO inline comments; the code explains itself
  through names and structure. Every change ships with tests, and the agent
  loops (write test, run, fix, rerun) until the full suite, linter, type
  checker, and formatter all pass with zero errors and zero warnings. Use
  whenever writing, editing, refactoring, or reviewing code, fixing a bug,
  adding a feature, or writing tests. Its review mode (Part E) runs first in
  the review gate before every PR (solve-issue Phase 9, create-pr Step 2).
---

# clean-code

Code is read far more than it is written. Write it so the next agent or
human understands it without asking you.

## Priority order (when rules conflict)

1. The repository's own rules win: `CLAUDE.md`, `AGENTS.md`, `CONTRIBUTING.md`, lint config, formatter config, `.editorconfig`.
2. Then this skill.
3. Then the language's community style guide (listed in `references/languages.md`).

Never disable a lint rule, skip a test, or weaken a type to make a check pass.
Fix the code instead.

## Step 0: learn the project's rules (about 2 minutes)

Before the first edit:

1. Read `CLAUDE.md`, `AGENTS.md`, `CONTRIBUTING.md`, and `README.md` if they exist.
2. Find the check commands. Look in `package.json` scripts, `Makefile`, `justfile`, `pyproject.toml`, `Cargo.toml`, `go.mod`, or CI workflow files (`.github/workflows/*.yml`). Note the exact commands for: test, lint, type check, format check, build.
3. Open 2 or 3 existing files near the code you will change. Copy their naming, file layout, import style, and doc-block style.

## Part A: comments and documentation

### A1. Every file starts with a file doc block

It says what the file is for and why it exists, in 1 to 3 sentences.
Skip it only where the format has no comments (JSON) or the file is
generated.

### A2. Every function, method, and class gets a doc block

- Exported, public, and private ones alike. Tests are the exception: the test name is the documentation.
- First line: what it does, as a verb phrase ("Returns the unpaid invoices for an org.").
- Document every parameter, the return value, and every error or exception it can throw.
- Explain *why* when the reason is not obvious: a business rule, a workaround, a performance trade-off, an ordering constraint.
- In typed languages, do not repeat types in the doc block. The type system owns types. (TypeScript: `@param orgId The org to bill`, not `@param {string} orgId`.)

Syntax per language is in `references/languages.md`.

### A3. No inline comments

- No comments inside function bodies.
- No end-of-line comments.
- No commented-out code. Delete it; version control remembers.
- No `TODO` without a linked issue. Prefer creating the issue.

If you feel the need for an inline comment, the code is not clear enough yet.
Fix the code:

| Urge | Fix |
|---|---|
| "// check if user can edit" | Extract `canEdit(user, doc)` |
| "// 86400 = one day" | Name it `SECONDS_PER_DAY` |
| "// handle the empty case" | Guard clause with an early return |
| "// step 2: normalize" | Extract `normalize()`; the call site reads as the steps |
| "// this is a hack because X" | Move the reason into the function's doc block |

Allowed exceptions, kept to one line each: tool directives the tool requires
(`// @ts-expect-error <reason>`, `# type: ignore[code]`, `// eslint-disable-next-line <rule> -- <reason>`
only when the repo already permits it), license headers, and shebangs.

### A4. Comments explain why, never what

Bad: `Increments the counter.` on a function named `incrementCounter`.
Good: `Counts retries separately from attempts because the provider bills per attempt.`

### A5. Doc blocks are crisp

Doc blocks follow the `i-have-adhd` writing rules:

1. Plain natural language. Short sentences. No em dashes.
2. First line under about 80 characters. Add more lines only for a real "why".
3. No filler ("This function is used to...", "Basically..."). Start with the verb.
4. No restating the name, the types, or the obvious.

Bad: `This helper function is basically used in order to fetch the user's invoices — it returns them.`
Good: `Returns the unpaid invoices for an org, oldest first.`

## Part B: writing the code

### B1. Names do the explaining

1. Functions are verbs: `fetchInvoices`, `isExpired`, `applyDiscount`.
2. Booleans read as questions: `isActive`, `hasAccess`, `shouldRetry`.
3. No abbreviations except universal ones (`id`, `url`, `db`, `http`).
4. Units in names when a number has a unit: `timeoutMs`, `priceCents`, `sizeBytes`.
5. One word per concept across the codebase. Do not mix `fetch`, `get`, and `load` for the same thing.

### B2. Small units

1. A function does one thing. If its doc block needs "and", split it.
2. Aim for functions under 30 lines and at most 3 or 4 parameters. More parameters: pass an options object or a struct.
3. Files stay under 250 lines (blank lines and comments excluded) unless the repo sets another limit. Split by domain, not by type (`billing/invoices.ts`, not `utils2.ts`).
4. Nesting depth at most 3. Use guard clauses and early returns.

### B3. Structure

1. No magic numbers or strings. Name them as constants next to where they are used.
2. Pure functions where you can. Keep side effects (I/O, network, time, randomness) at the edges so the core logic is easy to test.
3. Prefer immutable data. Do not mutate function arguments.
4. Validate input at trust boundaries (HTTP handlers, CLI args, webhook payloads, file input). Trust it inside.
5. Rule of three: duplicate once, extract on the third copy. Before writing a helper, search the codebase for one that already exists.

### B4. Errors

1. Never swallow an error. Handle it, or let it propagate with context.
2. Error messages say what failed and with which input: `Invoice inv_123 not found for org org_9`.
3. Throw or return typed errors the caller can act on. Do not return `null` for three different failure reasons.
4. Never log secrets, tokens, passwords, or full personal data.

### B5. Imports and hygiene

1. Use the project's path aliases instead of long `../../..` chains, if the project defines aliases.
2. Import types as types where the language supports it (TypeScript `import { type Foo }`).
3. No debug output left behind (`console.log`, `print`, `dbg!`, `fmt.Println` used for debugging). Use the project's logger.
4. The formatter owns formatting. Run it; never hand-align.
5. Throwaway experiments go in files named `*.local.*` (or the repo's equivalent) and are deleted before you finish.

## Part C: tests (mandatory for every change)

Every behavior you add or change gets a test. Every bug fix starts with a
test that reproduces the bug and fails.

### C1. What to test

For each change, cover:

1. **Happy path**: the main behavior works.
2. **Edge cases**: empty, zero, one, many, maximum, boundary values (off-by-one on both sides), unicode, very long input.
3. **Error paths**: invalid input, missing data, permission denied, dependency failure (network error, timeout, 5xx).
4. **Regression**: for a bug, the exact input that broke it.
5. **Acceptance criteria**: at least one test per criterion when one exists.

### C2. How to write a test

1. **One behavior per test.** Several asserts are fine if they check that one behavior.
2. **Arrange, Act, Assert.** Set up, do the one thing, check the result. Separate the three with a blank line.
3. **Name says the behavior and the condition**: `returns 402 when the balance is short`, `test_rejects_expired_token`. Never `test1` or `works`.
4. **Test behavior, not implementation.** Assert on outputs and observable effects, not private internals or call order, unless the call itself is the behavior (for example "sends exactly one email").
5. **Deterministic.** No real network, no real clock, no unseeded randomness, no sleeps. Use fake timers, fixed seeds, and local fakes.
6. **Independent.** Tests run in any order and in parallel. Each test creates its own data and cleans up.
7. **Mock only at boundaries you do not own** (HTTP APIs, payment providers, email). Prefer real implementations inside your own code.
8. **Small fixtures.** Build test data with a factory function that sets only the fields the test cares about.
9. **Match the repo.** Same framework, same folder layout, same naming as the existing tests. Do not add a second test framework.

### C3. Where tests go

Follow the existing pattern (`*.test.ts` next to the source, `tests/` folder,
`test_*.py`, `*_test.go`). Unit tests for pure logic. Integration tests for
database, queue, and API boundaries, if the repo has an integration setup.

## Part D: the verify loop (do not skip)

Run this loop after every meaningful change and before you say "done".

1. Run the tests for the files you touched. Fast feedback first.
2. Fix every failure. Read the full error. Fix the code, not the test, unless the test itself is wrong (then say why in your report).
3. Rerun. Repeat until green.
4. Run the full check set: full test suite, linter, type checker, format check, build. Use the repo's commands from Step 0.
5. Everything must pass with **zero errors and zero warnings**. A new warning counts as a failure.
6. Loop back to 1 if anything fails.

Guard rails:

- **Same failure 3 times in a row:** stop changing code. Write down the assumption that might be wrong, check it (read the code path, add a temporary log in a `*.local.*` file, or inspect data), then continue.
- **A test was already failing before your change:** confirm it on a clean checkout of the base branch (`git stash`, run, `git stash pop`). Report it as pre-existing. Do not "fix" unrelated failures inside this change.
- **Checks need something you do not have** (Docker, a database, credentials): run everything you can, then report exactly which command could not run and why.
- **Never** skip, delete, or `.only` a test to get green. Never use `--no-verify`. Never loosen an assertion to make it pass.

## Part E: review mode (runs in the review gate before every PR)

Review the whole branch diff against Parts A to D and the quality bar below.

1. Get the diff: `git diff origin/<base>...HEAD` plus `git diff` for uncommitted work. Read each changed file in full.
2. Check every item below. Each problem becomes one finding with a severity.
3. Output one line per finding, then the summary line.

Quality bar (the finished code must be):

1. **Clean:** Parts A and B followed (doc blocks, no inline comments, clear names, small functions, no dead code).
2. **Consistent:** same naming, structure, patterns, error handling, and response shapes as neighboring code. No second copy of an existing helper. Docs, types, schemas, and README match the new behavior.
3. **Formatted and linted:** formatter run on every touched file; lint, type check, and format check pass with zero errors and zero warnings.
4. **Tested:** Part C followed for every changed behavior.
5. **Responsive** (UI): works at phone (about 375px), tablet (about 768px), and desktop (1280px and up), with no horizontal scroll, no cut-off text, and tap targets of about 44px.
6. **Accessible** (UI): keyboard reachable, visible focus, labels on inputs and icon buttons, readable contrast.
7. **Complete states** (UI): loading, empty, error, and success handled; buttons disabled while pending.
8. **Quiet at runtime:** no new errors or warnings in the browser console or server logs.
9. **Fast enough:** no N+1 queries, no unbounded lists, no blocking work on the request path or UI thread.
10. **Compatible:** existing callers, stored data, and old links keep working, or the break is documented.

Severity:

| Level | Examples |
|---|---|
| P0 | A check fails or warns (tests, lint, types, format, build). An acceptance criterion is not met. Risk of data loss. |
| P1 | Changed behavior without a test. Missing edge-case or error-path tests. Missing file or function doc block. Inline comments, commented-out code, debug output. Em dashes or AI mentions in comments. Inconsistent with codebase patterns. UI not responsive, not keyboard accessible, or missing loading or error states. New console errors. N+1 query or unbounded list. Undocumented breaking change. |
| P2 | Unclear name. Function or file over the size limit. Magic number. Wordy doc block. |
| P3 | Nit with no effect on readers or behavior. |

Output:

```
P1 src/invites/resolve.ts:42: C1: expired-invite path has no test. Fix: add "shows link expired for an expired invite".
P2 src/invites/resolve.ts:10: B3: magic number 86400. Fix: SECONDS_PER_DAY.
clean-code: P0 0, P1 1, P2 1, P3 0
```

Nothing found: `clean-code: P0 0, P1 0, P2 0, P3 0. Clean.`

## Definition of done

Tick every box before reporting done:

- [ ] Every new or changed file has a file doc block
- [ ] Every function, method, and class has a doc block that explains why where needed
- [ ] Doc blocks are crisp: plain words, no em dashes, no filler
- [ ] No inline comments, no commented-out code, no debug output
- [ ] Tests cover happy path, edge cases, error paths (and the regression, for bugs)
- [ ] Full test suite, lint, type check, format check, and build pass with zero errors and zero warnings
- [ ] Code is consistent with the codebase: naming, structure, patterns, error handling
- [ ] Formatter run on every touched file; lint and type check clean
- [ ] UI changes: responsive at phone, tablet, and desktop widths; keyboard accessible; loading, empty, and error states handled
- [ ] No new errors or warnings in the browser console or server logs
- [ ] No unrelated changes in the diff (`git diff --stat` shows only intended files)
- [ ] No `*.local.*` experiment files left

## Report (use the i-have-adhd format)

```
Done: <what now works, one line>.
Tests: <N added>, <suite result>. Lint/types/format: clean.
Files: <short list>.
Next: <one action for the reader>.
```
