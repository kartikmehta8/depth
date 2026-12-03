# Frontend security rules

Organized by risk. The browser is untrusted territory: anything in the
client can be read and changed by the user. The server enforces; the client
only guides.

## Cross-site scripting (XSS) (OWASP A05 Injection)

1. Let the framework escape output. React, Vue, Svelte, and Angular escape text by default. Keep it that way.
2. Never pass user input to raw HTML sinks: `dangerouslySetInnerHTML`, `v-html`, `{@html}`, `innerHTML`, `outerHTML`, `document.write`, `insertAdjacentHTML`.
3. If rich HTML is a real requirement, sanitize it with a maintained sanitizer (DOMPurify) with a strict allow-list, on the server or right before rendering.
4. Never build code from strings: no `eval`, `new Function`, `setTimeout("string")`.
5. URLs from users: allow only `http:` and `https:` (and `mailto:` if needed). Reject `javascript:`, `data:`, and `vbscript:` in `href` and `src`.
6. Content Security Policy: no `unsafe-inline` or `unsafe-eval` for scripts where the stack allows it; use nonces or hashes; set `object-src 'none'` and `base-uri 'self'`.

## Secrets and sensitive data in the client (OWASP A04)

1. Anything in the client bundle is public. Never put API secrets, private keys, or service tokens there. Public env prefixes (`NEXT_PUBLIC_`, `VITE_`, `REACT_APP_`, `PUBLIC_`) are for public values only.
2. Session tokens live in `HttpOnly`, `Secure`, `SameSite` cookies, not `localStorage` or `sessionStorage`, where any XSS can read them.
3. Never put tokens, passwords, or personal data in URLs (they end up in logs, history, and `Referer` headers).
4. Do not send personal data or secrets to analytics, error tracking, or session replay tools. Mask inputs in replay tools.
5. Clear sensitive state on logout (caches, stores, query caches).

## Cross-site request forgery (CSRF) (OWASP A01)

1. Cookie-authenticated state changes need CSRF protection: `SameSite=Lax` or `Strict` cookies plus a CSRF token or a custom header check for anything that changes state.
2. Never change state on `GET` requests.
3. Frameworks with built-in CSRF protection (server actions, form helpers): keep it on.

## Clickjacking and framing (OWASP A02)

1. Set `frame-ancestors 'none'` (or a strict allow-list) in CSP, or `X-Frame-Options: DENY`.
2. Iframes you embed get `sandbox` with only the permissions they need, and `allow` scoped tightly.

## Redirects and cross-window messaging (OWASP A01)

1. Open redirects: `?next=` and `?returnTo=` values must be relative paths or on an allow-list of origins. Reject `//evil.com` and absolute URLs to other hosts.
2. `postMessage`: always pass an exact `targetOrigin` (never `*` for sensitive data), and check `event.origin` against an allow-list on receive.
3. Links that open new tabs to other sites use `rel="noopener noreferrer"`.

## Authentication UI (OWASP A07)

1. Same error for wrong email and wrong password.
2. Password fields: `type="password"`, `autocomplete="current-password"` or `"new-password"`, allow paste and password managers.
3. Show a strength hint, not composition rules. Allow long passphrases.
4. Hide or disable actions the user cannot perform, but remember the server check is the real one.

## Third-party code (OWASP A03, A08)

1. Every script from a CDN uses Subresource Integrity (`integrity` and `crossorigin` attributes) or is self-hosted.
2. Load as few third-party scripts as possible. Each one can read the whole page.
3. Keep dependencies patched; run the package audit.

## Client-side validation (OWASP A06)

1. Validate in the client for fast feedback, and again on the server for security. Share the schema when the stack allows.
2. Prices, totals, discounts, and permissions shown in the UI are display only. The server recomputes them.

## Errors and logging (OWASP A09, A10)

1. Show users a friendly generic message and a reference id. Never show stack traces or raw API errors.
2. No `console.log` of tokens, user objects, or API responses with personal data.
3. Failed requests leave the UI in a safe state (buttons re-enabled, no half-applied optimistic updates).

## File handling in the browser

1. Downloads of user content use `Content-Disposition: attachment` (set by the server) and safe types.
2. Previews of user files (SVG, HTML, PDF) render in a sandboxed iframe or as images, never inline as HTML.
3. Uploads show the size limit up front and check it before upload; the server enforces it again.
