# Mermaid templates for PR descriptions

GitHub renders these inside a fenced code block tagged `mermaid`. Copy one,
replace the names with the real ones from the code, and delete what the PR
does not touch.

## Sequence: calls between services

```mermaid
sequenceDiagram
    participant U as User
    participant Web
    participant API
    participant DB as Postgres
    U->>Web: clicks "Accept invite"
    Web->>API: POST /invites/:token/accept
    API->>DB: find invite by token
    alt invite valid
        API->>DB: add member
        API-->>Web: 200 member
    else invite expired
        API-->>Web: 410 expired
    end
    Web-->>U: join page or "Link expired"
```

Here `alt` / `else` / `end` are block keywords, which is fine. Only a node or
label named `end` in a flowchart breaks.

## Flowchart: steps and branches

```mermaid
flowchart LR
    A["Webhook received"] --> B{"Signature valid?"}
    B -- no --> C["Return 401"]
    B -- yes --> D{"Already processed?"}
    D -- yes --> E["Return 200, skip"]
    D -- no --> F["Apply change"]
    F --> G["Record event id"]
    G --> H["Return 200"]
```

Use `LR` (left to right) for pipelines and `TD` (top down) for decision trees.

## State diagram: status transitions

```mermaid
stateDiagram-v2
    [*] --> pending
    pending --> active: payment succeeded
    pending --> failed: payment failed
    active --> on_hold: payment retry
    on_hold --> active: retry succeeded
    active --> cancelled: user cancels
    cancelled --> [*]
```

## Entity relationship: tables

```mermaid
erDiagram
    ORGANIZATION ||--o{ MEMBER : has
    ORGANIZATION ||--o{ INVITE : sends
    INVITE {
        uuid id
        text token
        timestamp expires_at
    }
```

## Before and after (only when the difference matters)

```mermaid
flowchart LR
    subgraph Before
        A1["Link with org slug"] --> B1["Lookup by slug"] --> C1["404 after rename"]
    end
    subgraph After
        A2["Link with token"] --> B2["Lookup by token"] --> C2["Join page"]
    end
```

## Checks before publishing

1. Labels with `( ) [ ] { } : "` are wrapped in double quotes.
2. No flowchart node id or label is exactly `end`.
3. At most about 12 nodes or participants.
4. Every arrow has a label unless the meaning is obvious.
5. It renders: validate with `npx -y @mermaid-js/mermaid-cli -i /tmp/d.mmd -o /tmp/d.svg`, or preview it in the GitHub PR "Preview" tab.
