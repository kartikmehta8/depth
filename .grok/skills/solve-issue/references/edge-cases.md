# Edge case checklist

Go through each group. Keep only what applies to the change. Every edge case
you keep states the input AND the expected behavior.

## 1. Input and data

- Empty, null, undefined, missing field
- Zero, one, many; the maximum allowed; one over the maximum
- Boundary values on both sides (off-by-one): 0 and -1, limit and limit + 1
- Wrong type or format (string where a number is expected, malformed JSON, bad email)
- Very long strings, unicode, emoji, right-to-left text, leading and trailing spaces
- Special characters that break things: quotes, `<script>`, SQL metacharacters, path separators (`../`)
- Duplicates (same item submitted twice)

## 2. State and lifecycle

- First use (nothing exists yet) and the empty state in the UI
- Item deleted, archived, expired, or already used
- Item changed by someone else in between (stale data)
- Partially completed earlier attempt (half-written record, interrupted flow)
- Old data created before this change (backwards compatibility, migrations)

## 3. Users and permissions

- Not logged in; session expired mid-action
- Logged in but lacks permission (each role that should be denied)
- Acting on another user's or another tenant's data (must be denied)
- User removed from the org or team mid-session

## 4. Concurrency and repeats

- Same action fired twice quickly (double click, retried request)
- Two users editing the same thing at once
- Webhooks or events delivered twice, out of order, or late (idempotency)
- Background job runs while the user is changing the same data

## 5. Failures of things you depend on

- Network error, timeout, 5xx from an external API
- Rate limited (429)
- Database unavailable or a transaction conflicts
- Third-party returns an unexpected shape or missing fields
- Partial failure: step 2 of 3 fails; what gets rolled back

## 6. Scale and performance

- Large lists: pagination, sorting, empty last page
- Large files or payloads: size limits, slow uploads
- Many concurrent users hitting the same path

## 7. Time and locale

- Timezones, daylight saving changes, end of month, leap years
- Expiry exactly at the boundary (expires at 12:00, request at 12:00:00)
- Currency and number formatting; money stored as integers (cents)
- Translations: long translated labels breaking layout

## 8. Security and privacy

- Secrets, tokens, or personal data appearing in logs, errors, or URLs
- Input used in a query, command, file path, or HTML without escaping
- Signature or token verification happens before trusting a payload
- Rate limits on anything that sends email, SMS, or costs money

## 9. UI and accessibility (only for UI changes)

- Loading, empty, error, and success states
- Keyboard-only use and focus order; screen reader labels
- Small screens (mobile width) and very wide screens
- Slow network: buttons disabled while pending, no double submit
