# Backend security rules

Organized by OWASP Top 10:2025. Apply the sections your change touches.
Use the repo's existing helpers for auth, validation, and errors before
writing new ones.

## A01 Broken access control (includes SSRF)

1. Authenticate every non-public route at the router or middleware level, not inside each handler by memory.
2. Authorize every action: check the user's permission for this action on this specific resource.
3. Scope every query to the caller's tenant or owner: `WHERE org_id = :callerOrgId AND id = :id`. Never fetch by id alone and check afterwards in code that can be skipped.
4. Resource ids from the client are claims, not facts. Object-level checks on every read, update, and delete (OWASP API1: BOLA).
5. Mass assignment: build the update from an allow-list of fields. Never spread the request body into a model (`role`, `isAdmin`, `orgId`, `price` must not be settable).
6. Return 404 instead of 403 when revealing that a resource exists would leak information.
7. SSRF: outbound requests to URLs from user input go only to an allow-list of hosts. Block private and link-local ranges (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `127.0.0.0/8`, `169.254.0.0/16`, `::1`, `fc00::/7`), resolve DNS before checking, and disable redirects or re-check after each one.
8. Path traversal: never build file paths from user input. Map ids to paths on the server. If unavoidable, resolve the full path and confirm it stays inside the allowed directory.

## A02 Security misconfiguration

1. Production has debug mode off, stack traces off, directory listing off, and no default credentials.
2. CORS: explicit allow-list of origins. Never `*` together with credentials. Never reflect the request `Origin` blindly.
3. Security headers on responses (often set by the framework or a middleware): `Strict-Transport-Security`, `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `frame-ancestors` in CSP (or `X-Frame-Options: DENY`).
4. Config comes from environment variables validated at startup (a schema that fails fast on missing required values). Optional integrations are disabled cleanly when unset.
5. Least privilege: database users, cloud roles, and API keys get only the permissions the service needs.

## A03 Software supply chain failures

1. Add a dependency only when the standard library, the platform, and existing dependencies cannot do the job.
2. Check it is maintained (recent releases, active issues), widely used, and has a compatible license.
3. Commit the lockfile. Install with the frozen lockfile in CI (`pnpm install --frozen-lockfile`, `npm ci`, `pip install --require-hashes`).
4. Run the ecosystem's audit (`pnpm audit`, `pip-audit`, `cargo audit`, `govulncheck`) and fix high and critical findings the change introduces.
5. Pin CI actions and container base images to versions or digests, not `latest`.
6. Watch for typosquatting: confirm the exact package name and publisher.

## A04 Cryptographic failures

1. Passwords: Argon2id (preferred) or bcrypt (cost 10 or more). Never MD5, SHA-1, or unsalted SHA-256 for passwords.
2. Random tokens, ids for secrets, and reset codes come from a cryptographically secure generator (`crypto.randomBytes`, `crypto.randomUUID`, Python `secrets`, Go `crypto/rand`). Never `Math.random()` or `random`.
3. Encryption: AES-256-GCM or ChaCha20-Poly1305 through a well-known library. Never ECB. Never reuse a nonce.
4. Compare secrets, signatures, and tokens in constant time (`crypto.timingSafeEqual`, `hmac.compare_digest`).
5. TLS for every external call. Never disable certificate verification.
6. Encrypt sensitive data at rest where the platform supports it. Store only what you need (data minimization).

## A05 Injection

1. SQL: parameterized queries or the ORM's query builder. Never concatenate or template user input into SQL, including `ORDER BY` and table names (allow-list those).
2. NoSQL: reject objects where strings are expected (blocks `{"$gt": ""}` style operator injection).
3. Shell: avoid spawning shells. If required, pass arguments as an array (`execFile`, `subprocess.run([...], shell=False)`), never a string with user input.
4. Templates: use auto-escaping template engines. Never render user input as a template.
5. Validate every input with a schema at the boundary (type, length, format, range, allowed values). Reject, do not "clean", invalid input.
6. Encode output for its context: HTML, attribute, URL, JavaScript, CSV (prefix cells starting with `= + - @` to stop formula injection).
7. Logs: strip newlines from user input before logging to prevent log forging.

## A06 Insecure design

1. Limits on everything: request body size, file size, list length, page size (with a maximum), string length, and number of items per operation.
2. Rate limit by user and by IP, stricter on login, signup, password reset, OTP, and anything that sends email or SMS or costs money.
3. Idempotency: operations that can be retried (payments, credit grants, webhooks) carry an idempotency key and are safe to apply twice.
4. Money: integers in the smallest unit (cents). Prices and totals computed on the server. Balance changes in a transaction with a row lock, never below zero.
5. Race conditions: check-then-act on shared state happens inside one transaction or with a unique constraint (time-of-check to time-of-use).
6. Business rules (plan limits, seat counts, ownership) enforced in the service layer on every path, not only the main UI path.

## A07 Authentication failures

1. Use the project's identity provider or a well-known library. Do not build login, sessions, or MFA from scratch.
2. Passwords (NIST SP 800-63B): minimum 8 characters (15 or more without MFA is better), allow long passphrases (64 or more), no forced composition rules, check against known breached passwords.
3. Sessions: cookie with `HttpOnly`, `Secure`, `SameSite=Lax` (or `Strict`); regenerate the session id on login and privilege change; expire on idle and absolute timeouts; invalidate on logout and password change.
4. JWTs: verify the signature and the expected algorithm (reject `none`), check `exp`, `iss`, and `aud`, keep them short-lived, use refresh tokens with rotation.
5. Same message for "wrong email" and "wrong password", and for "account exists" on reset (no user enumeration).
6. Lock out or slow down after repeated failures. Password reset tokens are single-use, short-lived, and stored hashed.

## A08 Software or data integrity failures

1. Verify webhook signatures on the raw body BEFORE parsing or trusting the payload. Reject timestamps older than about 5 minutes (replay window). Dedupe by event id.
2. Never deserialize untrusted data into objects with native serializers (`pickle`, Java serialization, `yaml.load` without a safe loader).
3. Verify integrity of downloaded artifacts (checksums, signatures).
4. CI and deploy pipelines: protected branches, required reviews, least-privilege tokens.

## A09 Security logging and alerting failures

1. Log security events: login success and failure, logout, permission denied, role or permission change, password or MFA change, API key creation and revocation, admin actions.
2. Include who, what, when, where (user id, action, resource id, timestamp, request id, IP).
3. Never log passwords, tokens, API keys, session ids, full card numbers, or full personal data. Mask them.
4. Audit writes for mutations are best-effort and must never break the request, but a failed audit write is itself logged.

## A10 Mishandling of exceptional conditions

1. Fail closed: an exception in an auth, permission, signature, or payment check means deny.
2. Catch errors at the boundary and return a generic message with a request id. Log the details server-side.
3. Never return stack traces, SQL, file paths, or library versions to clients.
4. Partial failures roll back: wrap multi-step writes in a transaction, or use an outbox or saga with compensation.
5. Handle timeouts on every outbound call. No infinite retries; use backoff with a cap.
6. Webhook receivers return 200 after logging a handler error when the provider would otherwise retry forever, but only after the signature is verified.

## APIs (OWASP API Security Top 10 extras)

1. Return only the fields the client needs. Never return the full database row (excessive data exposure).
2. Pagination with a server-side maximum page size.
3. Version breaking changes. Deprecate before removing.
4. Inventory: no forgotten debug or test endpoints in production.

## Files and uploads

1. Allow-list file types by content (magic bytes), not only extension or `Content-Type`.
2. Enforce size limits before reading the whole file into memory.
3. Store uploads outside the web root or in object storage, with random names.
4. Serve user files with `Content-Disposition: attachment` and a safe `Content-Type`, from a separate domain when possible.
5. Scan for malware when the platform provides it.
