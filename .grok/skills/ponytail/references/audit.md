# Ponytail AUDIT mode: over-engineering audit of the whole repository

REVIEW mode, repo-wide. Scan the whole tree instead of a diff. Rank findings
biggest cut first.

## Steps

1. List tracked source files: `git ls-files`. Skip generated code, vendored code, lockfiles, build output, and migrations.
2. Read the dependency manifest (`package.json`, `pyproject.toml`, `go.mod`, `Cargo.toml`, ...). For each dependency, grep how often it is imported.
3. Walk the source tree module by module. Read files fully before judging them.
4. Write findings in the format below, biggest cut first.
5. Stop after the top 30 findings. Say how many more exist if you stopped early.

## Tags

Same as REVIEW mode:

- `delete:` dead code, unused flexibility, speculative feature. Replacement: nothing.
- `reuse:` two or more copies of the same helper. Name the one to keep.
- `stdlib:` hand-rolled thing the standard library ships. Name the function.
- `native:` dependency or code doing what the platform already does. Name the feature.
- `yagni:` abstraction with one implementation, config nobody sets, layer with one caller.
- `shrink:` same logic, fewer lines. Show the shorter form.

## Hunt list

1. Dependencies the stdlib or platform already ships, or that are imported once for something trivial.
2. Single-implementation interfaces and factories with one product.
3. Wrappers that only delegate.
4. Duplicate helpers living in different folders.
5. Dead exports, dead feature flags, config values nobody sets.

## Output

One line per finding, ranked: `<tag> <what to cut>. <replacement>. [path]`.
End with `net: -<N> lines, -<M> deps possible.` Nothing to cut: `Lean already. Ship.`

## Boundaries

Scope: over-engineering and complexity only. Correctness bugs, security holes,
and performance are out of scope; route them to a normal review pass.
Lists findings, applies nothing. One-shot. If the user wants fixes, each
accepted finding becomes its own change (or its own issue via `create-issue`).
