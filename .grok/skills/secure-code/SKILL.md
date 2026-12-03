---
name: secure-code
description: >
  Security standard for every code change, backend and frontend, based on
  OWASP Top 10:2025, OWASP ASVS, the OWASP Cheat Sheet Series, and NIST
  guidance. Runs a threat check before coding, applies secure coding rules
  while coding, requires security tests, and runs a security review of the
  diff before commit. Use whenever code touches auth, sessions, permissions,
  user input, databases, files, URLs, webhooks, payments, secrets, crypto,
  HTML rendering, or dependencies, and always as part of solve-issue and
  create-pr. Also use when the user says "security review", "is this secure",
  "check for vulnerabilities", or "harden this".
---

# secure-code

Goal: no change ships a vulnerability. Security is part of "done", not a
later pass.

Works with: `solve-issue` (runs this at Phase 6 and Phase 9), `create-pr`
(Security section in the PR body), `clean-code` (tests and verify loop).

## Hard rules (never break these)

1. **Deny by default.** Every request is unauthenticated and unauthorized until the server proves otherwise.
2. **The server decides.** Permission checks, validation, prices, and limits run on the server. Client checks are only for user experience.
3. **Never trust input.** Request bodies, query strings, headers, cookies, file names, webhook payloads, and third-party API responses are all untrusted.
4. **No secrets in code, logs, URLs, errors, or the client bundle.** Secrets come from environment variables or a secret manager.
5. **Fail closed.** When a check errors (auth service down, signature parse fails), deny. Never fall through to "allowed".
6. **Use the platform, not your own crypto.** Well-known libraries for hashing, encryption, tokens, and sanitizing. Never hand-roll them.
7. **Found an existing vulnerability outside the task?** Do not describe it in a public issue, PR, or commit. Tell the user privately with file, line, impact, and a suggested fix.

## When this runs

| Moment | Step |
|---|---|
| Planning a change | Step 1: threat check |
| Writing code | Step 2: apply the rules |
| Writing tests | Step 3: security tests |
| Before commit and before every PR (review gate, second) | Step 4: security review |
| Opening the PR | Step 5: report |

Skip Steps 1, 3, and 5 only for changes with no code path to users or data
(docs, comments, pure styling). Step 4 always runs.

## Step 1: Threat check (about 3 minutes)

Answer these five questions in your working notes before coding:

1. **Who can reach this code?** Anonymous users, logged-in users, which roles, other tenants, internal services, webhooks.
2. **What data does it touch?** Personal data, credentials, tokens, money, files, other tenants' data.
3. **Where are the trust boundaries?** Every place input enters (HTTP, queue, file, webhook, third-party API) and every place output leaves (HTML, SQL, shell, logs, emails, redirects).
4. **What if someone abuses it?** Repeats it 1,000 times, changes an id to someone else's, sends a huge or malformed payload, replays an old request.
5. **What if it fails halfway?** Partial writes, errors that leak details, checks that fail open.

Each "yes, that could happen" becomes an edge case with a test.

## Step 2: Apply the rules

Read the reference for the area you touch:

- Backend, APIs, databases, jobs, webhooks: `references/backend.md`
- Frontend, browser, mobile web: `references/frontend.md`

Both are organized by OWASP Top 10:2025 category.

## Step 3: Security tests (required when Step 1 found risks)

Add tests next to the feature tests, using the repo's framework:

1. **Access control:** a user without the permission gets 403. A user from another tenant gets 404 or 403 (never the data). An anonymous request gets 401.
2. **Id tampering:** swapping the resource id for one the user does not own is denied.
3. **Input validation:** oversized, wrong-type, missing, and malicious inputs (`' OR 1=1 --`, `<script>alert(1)</script>`, `../../etc/passwd`) are rejected or safely handled.
4. **Webhooks and signatures:** a bad signature, a missing signature, and an old timestamp (replay) are all rejected before any processing.
5. **Rate limits and repeats:** the limit triggers; a repeated request with the same idempotency key does not double-apply.
6. **Errors:** failures return a generic message and do not include stack traces, SQL, or internal paths.
7. **Frontend:** user-supplied text containing HTML renders as text, not markup.

## Step 4: Security review of the diff

Run the repo's security tooling if it exists. Do not install new tools without asking.

| Check | Examples |
|---|---|
| Dependency vulnerabilities | `npm audit`, `pnpm audit`, `yarn npm audit`, `pip-audit`, `cargo audit`, `govulncheck ./...`, `bundle audit` |
| Secret scanning | `gitleaks detect`, `trufflehog git file://.` |
| Static analysis | `semgrep scan`, CodeQL (usually runs in CI) |

Then read the diff and tick every box:

- [ ] **A01 Access control:** every new route, action, and query checks authentication and permission on the server; queries are scoped to the user's tenant; no SSRF (outbound URLs from user input are allow-listed)
- [ ] **A02 Misconfiguration:** no debug mode, verbose errors, open CORS, default credentials, or missing security headers introduced
- [ ] **A03 Supply chain:** new dependencies are necessary, maintained, pinned in the lockfile, and pass the audit
- [ ] **A04 Crypto:** passwords hashed with Argon2id or bcrypt; tokens from a secure random source; TLS for all external calls; no weak algorithms (MD5, SHA-1 for security, ECB)
- [ ] **A05 Injection:** parameterized queries, no string-built SQL or shell commands, output encoded for its context (HTML, URL, JS)
- [ ] **A06 Insecure design:** limits on size, count, and rate; idempotency on retried operations; business rules enforced on the server
- [ ] **A07 Authentication:** sessions and tokens expire, rotate on login, and are invalidated on logout and password change; no user enumeration in messages
- [ ] **A08 Integrity:** webhook and token signatures verified before use; no unsafe deserialization; no auto-executed remote code
- [ ] **A09 Logging:** security events logged (login, permission denied, role change) without secrets or full personal data
- [ ] **A10 Exceptional conditions:** errors fail closed, are handled, and never leak internals; partial failures roll back
- [ ] No secrets, tokens, or keys in code, tests, fixtures, or git history of this branch
- [ ] Frontend: no raw HTML from user input, no secrets in the client bundle

Rate every problem with a severity:

| Level | Examples |
|---|---|
| P0 | Exploitable now: missing auth or permission check, cross-tenant data access, injection, SSRF, XSS sink with user input, webhook or token signature not verified, a check that fails open, a secret committed or logged, a high or critical vulnerability in a dependency this diff adds. |
| P1 | Missing defense for a risk the threat check found: no rate limit on a sensitive action, missing size or input limits, missing security test, weak crypto choice, errors leaking internals, missing security event logging, open CORS, token in `localStorage`. |
| P2 | Hardening beyond this change (stricter CSP, extra headers). Becomes a follow-up. |
| P3 | Informational. |

Output one line per finding, then the summary line:

```
P0 src/api/invites.ts:31: A01: invite lookup not scoped to the caller's org. Fix: add orgId to the query.
secure-code: P0 1, P1 0, P2 0, P3 0
```

Nothing found: `secure-code: P0 0, P1 0, P2 0, P3 0. Secure.`

Any box you cannot tick is a finding. Cannot fix it within the task: stop and
tell the user (Hard rule 7 for existing issues). Commit messages for security
fixes stay neutral ("scope invite lookup to the caller's org") and never
describe how to exploit the bug.

## Step 5: Report

In the PR body (the `create-pr` **Security** section), in at most 5 bullets:

1. What the change exposes (new route, new input, new data).
2. How it is protected (auth check, validation, rate limit).
3. Which security tests prove it.
4. Tool results (`pnpm audit`: 0 vulnerabilities).
5. Anything deliberately out of scope.

Never paste exploit details for unfixed issues into a public PR.

## Standards this skill follows

- OWASP Top 10:2025 (web application risks)
- OWASP API Security Top 10 (API-specific risks)
- OWASP ASVS (Application Security Verification Standard), Level 2 as the default target
- OWASP Cheat Sheet Series (implementation details per topic)
- NIST SP 800-63B (passwords and authentication)
- NIST SP 800-218 SSDF (secure software development practices)
- CWE Top 25 (most dangerous software weaknesses)
- WCAG is covered by the UI quality bar in `solve-issue`, not here
