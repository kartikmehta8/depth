# Doc block syntax and style guides per language

Use the style the repository already uses. If it has none, use these.

## TypeScript / JavaScript (JSDoc)

```ts
/**
 * @file Billing helpers that turn plan changes into credit grants.
 */

/**
 * Grants the credits a plan owes for the current cycle, topping up only the
 * shortfall because providers can send several events for one charge.
 *
 * @param orgId The org receiving credits.
 * @param plan The plan the org is on now.
 * @returns The number of credits granted, 0 when already topped up.
 * @throws {NotFoundError} When the org has no billing record.
 */
export async function grantCycleCredits(orgId: string, plan: Plan): Promise<number> {
```

- No types inside `@param` in TypeScript; TypeScript owns types. Plain JavaScript may include `{type}`.
- React components: document the component and its props type.
- Style guide: the repo's ESLint config; otherwise typescript-eslint recommended rules.

## Python (docstrings, PEP 257, Google style)

```python
"""Billing helpers that turn plan changes into credit grants."""


def grant_cycle_credits(org_id: str, plan: Plan) -> int:
    """Grant the credits a plan owes for the current cycle.

    Tops up only the shortfall because providers can send several events
    for one charge.

    Args:
        org_id: The org receiving credits.
        plan: The plan the org is on now.

    Returns:
        The number of credits granted, 0 when already topped up.

    Raises:
        NotFoundError: The org has no billing record.
    """
```

- Module docstring at the top of the file is the file doc block.
- Style guide: PEP 8. Formatter and linter: whatever the repo uses (often `ruff` or `black`).

## Go (doc comments)

```go
// Package billing turns plan changes into credit grants.
package billing

// GrantCycleCredits grants the credits a plan owes for the current cycle.
// It tops up only the shortfall because providers can send several events
// for one charge. It returns ErrNotFound when the org has no billing record.
func GrantCycleCredits(ctx context.Context, orgID string, plan Plan) (int, error) {
```

- Doc comments start with the name being documented.
- The package comment is the file doc block (one per package, usually in `doc.go` or the main file).
- Style guide: Effective Go and the Go Code Review Comments. Formatter: `gofmt`.

## Rust (rustdoc)

```rust
//! Billing helpers that turn plan changes into credit grants.

/// Grants the credits a plan owes for the current cycle.
///
/// Tops up only the shortfall because providers can send several events
/// for one charge.
///
/// # Errors
///
/// Returns `BillingError::NotFound` when the org has no billing record.
pub fn grant_cycle_credits(org_id: &str, plan: &Plan) -> Result<u32, BillingError> {
```

- `//!` for the file or module, `///` for items.
- Style guide: the Rust API Guidelines. Formatter: `rustfmt`. Linter: `clippy`.

## Java / Kotlin (Javadoc / KDoc)

```java
/**
 * Billing helpers that turn plan changes into credit grants.
 */
public final class CycleCredits {

    /**
     * Grants the credits a plan owes for the current cycle.
     *
     * @param orgId the org receiving credits
     * @param plan the plan the org is on now
     * @return the number of credits granted, 0 when already topped up
     * @throws NotFoundException when the org has no billing record
     */
    public int grant(String orgId, Plan plan) {
```

- Style guide: Google Java Style or the Kotlin coding conventions.

## Shell (bash)

```bash
#!/usr/bin/env bash
# Rotates the nightly database backups and keeps the last 7.

# Deletes backups older than the retention window.
# Arguments: $1 backup directory. Exits 1 when the directory is missing.
prune_backups() {
```

- The header comment after the shebang is the file doc block.
- Style guide: Google Shell Style Guide. Linter: `shellcheck`.

## SQL migrations

Start the file with a comment saying what the migration changes and why.
Generated migrations can skip it when the generator overwrites comments.
