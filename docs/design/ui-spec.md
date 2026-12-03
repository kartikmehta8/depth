# Depth UI specification

Issue #9: feat: responsive web UI for searching and reading reports.

This file is the implementation-ready design contract for `/`, `/t/[mint]`, and `/docs`. It follows `AGENTS.md`, issue #9, and the report contract in issues #4–#8. Tokens land in `src/app/globals.css` under Tailwind v4 `@theme`. No component library. No light theme. No wallet connect. No token logos.

Sources read: `AGENTS.md`, issues #1–#10 (all open). The repo on `main` still contains only `AGENTS.md` and `.grok/`. There is no `README`, no `docs/api.md`, and no scaffold yet. API shapes below are taken from those issues, not from shipped types. Assumptions the backend must confirm are marked **[confirm]** and collected in §9.

---

## 1. Product and users

Depth is an API that agents call before trading a long-tail Solana token. It answers two questions in one call: what a trade of a given size will really cost across pools, and how cheap it is to move the price 10%. The web UI exists so judges and people can see that working without an agent. A visitor lands on `/`, pastes or picks a mint, and reads a signed report on `/t/[mint]`: verdict, exit cost, manipulation cost, confidence, the exit-cost curve, reasons, pools, and attestation. `/docs` is the human version of `/llms.txt`. The paid API and MCP stay linked from the home page, but this UI never charges the browser and never fetches `/api/v1/depth`; the report page calls `parseDepthQuery` and `buildReport` on the server. Users are one-shot researchers (hackathon judges, curious traders), often on a phone, not all-day operators.

---

## 2. Art direction

**Dealt style:** True-black flat (`true-black-flat`), seed `1374416994`, kind `markets`, dark. The other dealt option was Data terminal. True-black flat wins because the job is reading a report, not monitoring a blinkenlights terminal: quiet chrome, colour only on data, typography doing the work.

**The move, kept intact:** One true-black ground (`#000`), surfaces one lightness step up (`#111` card, `#2a2a2a` nested). No border and no shadow on cards at rest. Colour share at or under 3%, and the accent never touches buttons, tabs, or nav. The one primary control is an inverted white pill with black text. Active nav is brightness only (`#bbb` to `#fff`).

**Face (chosen before layout):**

- **Hue.** Replace the dealt lime. Lime is the library's sport default and reads as generic crypto neon. The product's metaphor is sounding a market, so the one data hue is ice cyan `#7ad4e8`, used only on the exit-cost curve and on the sounding line that marks the selected size. It is not `--positive`. Verdict colours stay semantic and separate (`ok`, `caution`, `avoid`).
- **Ground.** Keep `#000`. A cool near-black would soften the move. No navy, no slate.
- **Type.** Do not ship Inter or any Google Font. Issue #1 CSP is `default-src 'self'` and issue #9 forbids external fonts. Self-host **IBM Plex Sans** (400, 500, 600) and **IBM Plex Mono** (400, 500) as woff2 in `public/fonts/`, loaded with `@font-face` in `globals.css`. Plex has real tabular figures, a measured engineering voice, and is not the Geist/Inter kit. Mono is reserved for mints, signatures, curl, JSON, and code. SIL OFL, vendored in-repo.
- **Signature element:** the sounding line. A 1px vertical mark at the selected trade size, drawn on the exit-cost curve in `#7ad4e8`, and echoed as a 1px tick on the size control and beside the wordmark (wordmark tick stays `#fff`, not the accent, so chrome stays monochrome). No other product uses this.

**Shell redraw:** the sheet dealt a Ruled T-frame (210px sidebar + 64px top bar). **Do not use it.** Depth has three destinations (`/`, the current report, `/docs`), no workspace, and no account. A sidebar would waste width on a research view, and an empty 64px top bar is off-style for this look. Use the study's **No sidebar** shell: a 48px top bar on the same `#000` ground, 1px `#1a1a1a` bottom rule, wordmark and nav on the canvas's left edge, one real action on the right (a compact mint search on report and docs pages; nothing extra on `/` where search is the page).

**Banned:** purple or blue gradients, glassmorphism, bento grids, glows, neon borders, icon tiles, hero type over 32px, KPI figures at 48px+, emoji, light theme, token logos, `dangerouslySetInnerHTML`, entrance animation.

---

## 3. Design tokens

Map these to Tailwind v4 `@theme` in `src/app/globals.css`. Names in parentheses are the issue #9 set.

### 3.1 Colour (dark only)

| Token | CSS variable | Hex | Role | Contrast (WCAG AA) |
|---|---|---|---|---|
| Ground | `--ground` | `#000000` | Page, top bar | - |
| Surface (`surface`) | `--surface` | `#111111` | Cards, fields, code wells | - |
| Raised | `--raised` | `#2a2a2a` | Nested panels, chip fill | - |
| Border (`border`) | `--border` | `#1a1a1a` | Top-bar rule, table rules, focus offset edge | 1.2:1 on ground (structure only) |
| Rule | `--rule` | `#161616` | Dividers inside a strip | structure only |
| Control | `--control` | `#444444` | Interactive outlines | 2.3:1 on ground; stronger than structure |
| Text (`text`) | `--text` | `#ffffff` | Primary text, icons | 21:1 on ground, 18.88:1 on surface, 14.35:1 on raised |
| Muted | `--muted` | `#b4b4b4` | Secondary text, nav rest | 10.13:1 / 9.11:1 / 6.92:1 |
| Faint | `--faint` | `#949494` | Meta, placeholders, axis ticks | 6.92:1 / 6.22:1 / 4.73:1 (passes 4.5:1 on raised) |
| Primary fill | `--primary` | `#ffffff` | The one filled control | Ink `#000000` on it is 21:1 |
| Accent (`accent`) | `--accent` | `#7ad4e8` | Exit curve and sounding line only | 12.41:1 on ground, 11.16:1 on surface (text-safe; still not for chrome) |
| Verdict ok | `--verdict-ok` | `#3fc07a` | Label + icon | 9.03:1 on ground, 8.12:1 on surface, 6.17:1 on raised |
| Verdict caution | `--verdict-caution` | `#e5a93b` | Label + icon | 10.07:1 / 9.05:1 / ~6.9:1 |
| Verdict avoid | `--verdict-avoid` | `#e5484d` | Label + icon on ground or surface only | 5.37:1 on ground, 4.82:1 on surface. **Fails on raised (3.67:1).** Never put this text on `#2a2a2a`. |

Verdict pill pairs (text + fill, never colour alone; always ship the word and an icon):

| Verdict | Fill | Ink | Ink on fill |
|---|---|---|---|
| `ok` | `#172a1d` | `#3fc07a` | 6.52:1 |
| `caution` | `#2b2414` | `#e5a93b` | 7.38:1 |
| `avoid` | `#2c1a20` | `#e5566f` | 4.62:1 |

`--positive` equals `--verdict-ok`. `--warning` equals `--verdict-caution`. `--negative` for errors and `avoid` text on ground/surface is `#e5484d`; avoid-pill ink stays `#e5566f`. Chart neutrals: line `#7ad4e8`, axis/grid `#2b2b2b`, muted series `#6b6b6b`, reference `#e6e6e6`.

Disabled text: `--faint` on `--surface`, cursor `not-allowed`. Do not rely on opacity alone below 4.5:1.

### 3.2 Type

```css
--font-sans: "IBM Plex Sans", ui-sans-serif, "Segoe UI", system-ui, sans-serif;
--font-mono: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, monospace;
```

| Role | Size / line-height | Weight | Notes |
|---|---|---|---|
| Wordmark | 16px / 24px | 500 | Top bar |
| Page title (`--fs-title`) | 28px / 36px on `/` and `/docs`; 20px / 28px on the report | 500 | Caps at 28px. Never above 32px. |
| Section (`--fs-section`) | 16px / 24px | 500 | Card and region titles |
| KPI value (`--fs-kpi`) | 24px / 32px | 500 | `tabular-nums`. Never 48px. |
| Body, nav, cells (`--fs-body`) | 14px / 20px | 400 | 16px / 24px allowed on `/docs` measure |
| Labels, meta, ticks (`--fs-small`) | 12px / 16px | 400 | Floor 12px in UI; 11px only for chart ticks if needed, never below 11px |
| Badges | 12px / 16px | 500 | Sentence case |
| Code, mint, signer | 13px / 20px mono | 400 | Truncate with an expandable title; copy is the recovery |

Weights used: 400, 500, 600. 600 is for the search submit label and for `avoid` if a weight cue helps; do not add 700. Sentence case everywhere. Tracking 0. Tabular figures on every KPI, table number, and live value. Axis ticks stay in the sans face.

### 3.3 Spacing, radii, elevation, motion

| Token | Value |
|---|---|
| Base | 4px |
| `--gap` | 14px (one gap, horizontal and vertical) |
| `--pad` | 22px desktop; 16px at 390px; 20px at 768px |
| `--card-pad` | 20px (16px at 390px) |
| `--control-height` | 44px for search, size, side, submit, copy, retry (AGENTS.md tap target; exceeds WCAG 2.2 AA 24px) |
| Visual pill height | 44px for primary and fields; chips may look 36px tall but the hit area is 44px |
| Table row | 48px |
| Top bar | 48px |
| Canvas max | 1174px (see grid below) |
| `--radius-card` | 20px |
| `--radius-control` | 999px (pills) |
| `--radius-chip` | 999px |
| `--radius-input` | 999px |
| Elevation at rest | none (lightness only) |
| Elevation floating | `0 8px 24px rgba(0,0,0,0.40)` on menus, tooltips, the phone nav sheet. No shadow on cards. |

**Grid that closes, desktop canvas 1174px, gap 14px:** 12 columns of 85px, 11 gutters: `12 × 85 + 11 × 14 = 1174`. Three KPI cells: `3 × 382 + 2 × 14 = 1174`. Curve + reasons: `8 × 85 + 7 × 14 = 778` and `4 × 85 + 3 × 14 = 382`, plus one 14px gap, `778 + 14 + 382 = 1174`. Side margins at 1440: `(1440 − 1174) / 2 = 133px`. At 1280: `(1280 − 1174) / 2 = 53px`. Below 1220px the canvas is fluid with `--pad` insets.

**Motion.** No entrance animation. Allowed feedback only: hover and press (background to `--raised` or `--surface`, ≤120ms), focus ring (instant), phone nav sheet (200ms translate). Chart and skeletons do not animate.

```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }
}
```

Issue #9 edge case: `prefers-reduced-motion` means no animations. Honour that literally.

---

## 4. Information architecture and routes

| Route | Screen | Purpose |
|---|---|---|
| `/` | Home / search | Value statement, mint search, example chips, For agents |
| `/t/[mint]?size=&side=` | Report reader | Signed report for one mint and query |
| `/docs` | Docs | Human rendering of `src/lib/docs/openapi.ts` (same source as `/llms.txt`) |
| `/t/[mint]` 404 | Unknown mint | `not-found.tsx` |
| `/t/[mint]` error | Upstream or unexpected failure | `error.tsx` |
| `/t/[mint]` 429 | Rate limited | Dedicated state, HTTP 429, `Retry-After` |
| `/t/[mint]` 422 | No usable pools | In-page empty report, not a generic 404 |

There is **no search-results route**. A valid mint navigates to the report. An invalid mint never leaves `/`. "No results" is the unknown-mint page and the no-liquidity state.

**Query rules for the report URL** (issue #9, not the paid API):

| Param | Meaning | Default if omitted |
|---|---|---|
| `size` | Trade size in USD | `1000` (confirmed, matches `parseDepthQuery`). The issue's `size=5000` URL is an example query, not the default. |
| `side` | `buy` or `sell` | `sell` |

The paid API uses `size_usd`. Confirmed: `parseDepthQuery` accepts `size` as an alias for `size_usd`, so the page passes `?size=&side=` straight through.

Size and side change is a `GET` form, no JavaScript required. Submit reloads `/t/[mint]?size=&side=`.

**Top bar, all pages:** skip link, wordmark "Depth" (link to `/`, sounding-line tick), text links `Home` and `Docs`. Active link is `#fff`, rest `--muted` (treat `#bbb` as `--muted` on nav). On `/t/*` and `/docs`, a compact mint field + Search sits at the right of the bar. On `/`, the bar has no second search. No bell, no avatar, no theme switch.

---

## 5. Screens

Every screen has one `h1`, one primary action, and a single left edge from title to last block. At 1440×900, every named block shows its header and first rows.

### 5.1 Home `/`

**Question:** Can I open a report for this mint, and how would an agent call the same thing?

**Copy:**

- h1: `What will this trade cost, and how cheap is it to fake the price?`
- Subline: `Search a Solana mint. Read a signed depth report.`
- Search label: `Mint address`
- Placeholder: `Paste a mint address`
- Submit: `Search`
- Invalid mint: `Enter a valid Solana mint address.`
- Chips group label: `Try an example`
- For agents heading: `For agents`
- For agents body: one short paragraph, then MCP URL, price per paid call, and a curl example against `GET /api/v1/depth`. Price comes from the server (`X402_PRICE_USD`, default `$0.01`). **[confirm]** exact display string and whether `/docs` should always match.

**Layout**

| Width | Layout |
|---|---|
| 1440 / 1024 | Top bar full bleed. Main is a centred column 640px (about 65ch at 14px) under the bar, top offset 36–48px. h1, subline, search form, chips, then For agents in the same column. No three-up card row. |
| 768 | Same column, fluid with 20px inset, max 640px. |
| 390 (and 360 AC) | 16px inset, same stack. h1 wraps to two or three lines at 28px and still leads. Submit is full width under the field, 44px. Chips wrap, 44px hit, long labels wrap inside the chip. For agents code block scrolls inside itself, never the page. |

**Components:** `SearchForm`, example chips, For agents code well, `AppShell`.

**States**

| State | Behaviour |
|---|---|
| Initial | Empty field, enabled Search, four example chips, For agents visible. Focus can sit in the field if it does not trap keyboard users arriving at the page. |
| Loading (navigation after a valid submit) | Search button busy (`aria-busy="true"`, label `Searching`, disabled). Do not invent a results skeleton on `/`. The report route awaits its result before it paints. |
| Empty | Same as initial. There is no empty-results list. |
| Invalid mint / no navigate | Inline error under the field, `role="alert"`, `aria-invalid="true"`, `aria-describedby` pointing at the error id. Focus moves to the field. URL stays `/`. |
| Unknown mint | Does not happen on `/`. The report's `not-found.tsx` handles it after navigation. |
| Error / retry | If client navigation fails, keep the form and show `Could not open the report. Try again.` with a Retry button that resubmits. |
| Offline | On submit, if `navigator.onLine === false`, show `You are offline. Connect and try again.` Do not navigate. When the browser fires `online`, clear the message. |
| Long content | For agents curl and URLs wrap or scroll inside the well (`overflow-x: auto`). The value statement wraps; it never overflows the column. |

Example chips (confirmed: import these mints from the shared fixtures module; the values below are for reference only):

| Chip | Mint |
|---|---|
| JUP | `JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN` |
| BONK | `DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263` |
| WIF | `EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm` |
| JTO | `jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL` |

A chip is a link to `/t/<mint>` (defaults apply). Accessible name: `Open report for JUP`.

Trim the field before validate (spaces, trailing newline). Client and server both trim. Validation: Solana base58 that decodes to 32 bytes. **[confirm]** exact alphabet and length with `parseDepthQuery`.

### 5.2 Report `/t/[mint]?size=&side=`

**Question:** Should I trust a trade of this size and side, and what will it cost?

**Finding (first read):** verdict badge + the exit-cost figure for the current size and side, in the title row and the first cell of the KPI strip.

**Title row:** `h1` is the sanitised symbol if present, otherwise a truncated mint. Beside it, the full mint in mono, truncating in the middle with a copy control, `title` set to the full value. Verdict badge. Right cluster: `CopyJsonButton`, freshness `Generated {datetime}` from `generatedAt` (viewer locale via `Intl`). Subline: `{side} {compactUsd(sizeUsd)}` plus, if true, `Approximate pool model` as a quiet notice, not a red flag. Optional signals line: `Price {price}`, `Liquidity {compactUsd(totalLiquidityUsd)}`, `Dispersion {priceDispersionPct}%`, `Organic volume {ratio or "-"}`, `Top 10 holders {pct or "-"}`. Nulls are `-` at 12px, never a 24px dash.

**Blocks, in order:** title row; size and side `GET` form (one row); KPI strip (exit cost, manipulation cost, confidence); exit-cost curve; reasons; pools; attestation. On 1440 these all show a header and first rows in 900px of height if lists are capped with in-section scroll or first 6–8 pool rows plus a count (`N pools`, no fake pagination).

**Layout**

| Width | Layout |
|---|---|
| 1440 | Canvas 1174px. Title and query form full width. KPI strip three equal cells. Curve 778px beside reasons 382px, tops aligned, `align-items: start` (do not stretch a short reasons card into a void). Pools and attestation full width. |
| 1024 | Fluid canvas. KPI three cells remain. Curve and reasons stay side by side while reasons stay ≥320px; otherwise stack, curve first. |
| 768 | 20px inset. KPI three cells remain (issue: tables start here). Curve full width, 200px tall, then reasons, pools as a **table**, attestation stacked. Query form stays one row: size field grows, side is a two-option segment. |
| 390 / 360 | 16px inset. Compact jump links (`Costs`, `Reasons`, `Pools`, `Attestation`) under the title, 44px hit, horizontal scroll in their own row, not the page. Query form: size full width, side segment full width, still visually one band, submit implicit (changing a control or a `Update` submit, both valid; include a visible `Update` button so no-JS and a11y stay honest). KPI becomes a stacked definition list, label left, value right, 1px `--rule` between rows. Do not use three squeezed columns. Chart full width, 180px tall, 3–4 x labels. Pools are stacked cards (issue #9). Attestation fields stack. No horizontal page scroll, no clipped text. |

**Components:** `VerdictBadge`, `StatTile` (cells of one divided strip, not three free-floating cards), `QueryForm`, `ExitCurveChart`, `ReasonList`, `PoolList`, `AttestationDetails`, `CopyJsonButton`.

**States**

| State | Behaviour |
|---|---|
| Initial (success) | Full report as above. Live region announces once: `Report ready. Verdict {verdict}. Exit cost {percent} for {compactUsd} {side}.` Do not include the raw symbol in the announcement (untrusted). |
| Loading | `ReportSkeleton` is the fallback around a successful report only. There is no route `loading.tsx`: that file commits status 200 before `notFound()`. Labels stay visible. Values are flat `--raised` bars. No shimmer. |
| Empty reasons | `ReasonList` keeps its header and frame, and shows `No risks found` in the block. Not a blank list. |
| One pool / twenty pools | One pool: a short table or a single card, no leftover void. Twenty: readable rows, long `dexId` values wrap, page does not scroll sideways. At 768+ a table; below 768 stacked cards. Excluded pools stay in the list with their reason, visually quieter (`--muted`), not dropped. |
| Unknown mint | `not-found.tsx`. The searched mint is echoed. Title `Mint not found`. One sentence: `No token was found for this address.` Primary `Search another mint` links to `/`. HTTP 404. |
| No liquidity (422) | Keep the shell and the mint identity. In the report canvas: `No usable pools` and one sentence that no included pool passed the reserve and price filters. Offer size/side only if useful; otherwise just the back link to `/`. Do not pretend there is a curve. **[confirm]** the page may call `buildReport` and map `NoLiquidityError` / `NO_LIQUIDITY` to this state. |
| Invalid query (`size` or `side`) | Do not call the engine with bad input. Inline error on the query form, HTTP 400 if the request was bad enough to reject, canvas otherwise empty of invented numbers. |
| CoinGecko / upstream down | `error.tsx` and the known 503 result. Heading `Could not load this report` plus `Try again in a moment.` Retry. No upstream body, no stack, no internal code names. The document status stays 200: a Server Component cannot set 503, and the proxy must not call the limiter. |
| Rate limited | Heading `Too many reports`. Detail `Try again in {seconds} seconds.` The document status stays 200 for the same reason. Confirmed: the one shared free-surface limiter from #8, 20/min/IP by default, configurable by env. Not 30. |
| Offline | If the document is already rendered, it stays. If a size/side submit or retry happens offline, block the submit and show `You are offline.` A small client banner is allowed when `offline`. |
| Error generic | Same `error.tsx` pattern: one sentence, Retry, optional request id if the server provides one. Never leak internals. |
| Long content / overflow | Reasons wrap in the 382px column. Mint, pool address, signer, payload: mono, mid-truncate, `title` + copy. Tables scroll inside their frame if needed; first column (DEX or short name) can stay sticky. Code and base64 in attestation sit in a closed `<details>` so the page is not a wall of payload. The page itself never grows a horizontal scrollbar at 360, 768, 1280, or 1440. |

**Number format** (`src/lib/format.ts`): compact USD (`$1.2B`, `$5,000`); tiny prices keep 3 significant digits (`0.00000123`); bps to percent for exit cost (`930` → `9.30%`); zeros print as `$0` or `0%`, not a dash. Missing or null is a 12px `-`.

**Security on this screen:** `token.symbol` is attacker-controlled. Render as text only, after the #6 sanitiser (control characters stripped, max 16 chars). A symbol containing `<script>` or instruction text must appear as plain text. No external images.

### 5.3 Docs `/docs`

**Question:** How do I call Depth from an agent or a script?

**Content:** render the human version of `/llms.txt` from `src/lib/docs/openapi.ts` so the page cannot drift. Include the paid endpoint, query parameters (`mint`, `size_usd`, `side`), MCP URL and `get_depth`, price per call, rate limits, and the untrusted-field warning. **[confirm]** section list once #8 lands.

**Layout**

| Width | Layout |
|---|---|
| 1440 | Top bar as usual. Optional left TOC 210–240px, then a reading column of 65–75ch (max 720px). If the TOC would push the measure under 65ch, drop it under a `On this page` heading above the article instead. |
| 1024 / 768 | `On this page` as a compact list above the article. Article 65–75ch, centred, 20px inset. |
| 390 / 360 | `On this page` in a `<details>` at the top. Article fluid with 16px inset, still a comfortable measure. Code blocks scroll inside. Tables used in docs follow the 768 rule: stack below 768 if they would overflow. |

**States:** loading skeleton of title + a few lines; error + retry if the docs module fails (should be rare, it is local); no empty state if #8 shipped; offline works once loaded (static). Long content is the normal state: heading order `h1` title, `h2` sections, `h3` subsections, no skipped levels. Code blocks: Plex Mono, `--surface` well, radius 20px, horizontal scroll inside.

### 5.4 Shared system states

`error.tsx` and `not-found.tsx` are required for `/t/[mint]`. The route has no `loading.tsx`, so `notFound()` can set 404. Home and docs may use lighter local states. The shell stays so the product is still named.

---

## 6. Component inventory

Client components only where issue #9 allows: `SearchForm`, `CopyJsonButton`. A tiny `OfflineNotice` may also be a client island. Everything else is a server component.

Interaction states to implement on every control: default, hover (`--raised` on `--surface`, or inverted pill slightly to `#e8e8e8`), `:focus-visible` (2px solid `#ffffff`, 2px offset, never `:focus` on mouse click), active (pressed, no scale show if it causes layout jump), disabled (`--faint`, `not-allowed`, not focusable if truly inert; disabled submit during loading is announced), loading (`aria-busy`).

| Component | Variants | Notes |
|---|---|---|
| `AppShell` | default, phone (nav in a full-screen sheet from the menu button) | Wordmark, Home, Docs, optional compact search. Menu button accessible name `Open menu`, or `Close menu` while the sheet is open. Escape closes the sheet and returns focus to the button. |
| `SearchForm` | page (home, stacked), compact (top bar) | Client. Label, input, submit, inline error. Trims, validates, then `router` or a GET to `/t/[mint]`. GET is fine if the form `action` is a stub that only runs after valid; invalid must not navigate. Prefer JS validation plus a server redirect that re-validates. |
| Example chips | default, current (if the open report matches) | Links, not radio chrome. |
| `VerdictBadge` | `ok`, `caution`, `avoid` | Word + outline icon + pill pair. Never colour alone. Icon meanings: check, alert, stop. `aria-label` e.g. `Verdict: avoid`. |
| `StatTile` | `exit`, `manipulation`, `confidence` | Used as cells in one divided strip. Label 12px `--muted`, value 24px tabular, unit in 12px `--faint` suffix (`%`, `USD`). No icon tile, no sparkline. |
| `QueryForm` | default, compact | Server-friendly `<form method="get">`. Fields: `size` (number, min > 0, max 1_000_000), `side` (`buy` \| `sell` segment). Visible `Update` submit, 44px. Works with JS off. |
| `ExitCurveChart` | data, empty (axes only), loading (frame, no fake line) | Plain SVG, `viewBox`, log-scale x over the curve the report returns. Repeated sizes collapse. The chart does not add a point. Y is percent. One hue `#7ad4e8`. The sounding line sits on the point whose size matches the query. A visible line states the selected size and cost. `role="img"` plus a title that summarises the real points. Visually hidden table of those points. No chart library. |
| `ReasonList` | list, empty (`No risks found`) | Each row: severity word (`critical` … `info`) + message. Severity also has a small icon. Sort critical to info. Messages are fixed text and numbers only. |
| `PoolList` | table (≥768), cards (<768); included / excluded | Columns: DEX (`dexId`, wrap), model, reserve (right, compact USD), included (Yes / No), reason (`excludedReason` or `-`). Address in mono, truncated, in a subline or last column. One pool and twenty pools both work. More than six pools: the rest sit in a `Show all N` disclosure. |
| `AttestationDetails` | default | `layout`, `signer` (mono, copy), issued time if decoded, `<details>` for payload and signature. Do not dump base64 open on the page. |
| `CopyJsonButton` | idle, copied, failed | Client. Copies `JSON.stringify(report)` . Name `Copy report JSON`. On success, `Copied`, live region polite. After 2s return to Copy. No animation if reduced motion, just the text change. |
| Error / retry | page, inline | Sentence + `Retry`. Negative colour only on a small icon or word, not the whole block. |
| Skip link | - | First focusable node, `Skip to report` or `Skip to content`, target `#main`. |

---

## 7. Report-reader typography and structure

The report is a data screen, not an essay. The 65–75ch measure applies to `/docs`, to reason messages, and to any paragraph on `/`. KPI values, tables, and the chart use the 1174px canvas, not a 70ch column.

- **Headings:** `h1` symbol or truncated mint; `h2` for Costs (the strip + curve can share "Costs" or the strip can be unheaded and the chart titled `Exit cost by size`), `Reasons`, `Pools`, `Attestation`. Do not skip levels. The verdict is a badge, not a heading, unless it is part of the `h1` visible text (prefer badge + `h1` symbol so the heading stays a noun).
- **On this page:** fragment links at 390; optional at 768+ if the report is long. These are in-page anchors, not nav items in the top bar.
- **Sources:** one line under freshness: `Pool and price data from CoinGecko.` Citation of individual trades is not in the #6 payload; do not invent source links. The attestation is how a reader checks that the signed fields match the page.
- **Curve:** log x, percent y, sounding line at the selected size, 3–7 faint gridlines, no legend if there is a single series (there is one). Current point can be a 6px `#7ad4e8` dot. Reduced motion: draw the final SVG, no line-draw.
- **Long tables:** see `PoolList`. Twenty rows stay in one list. Do not paginate a 20-row pool set.
- **Code blocks:** attestation payload, For agents curl, docs examples. Mono, `--surface`, overflow-x auto, no `dangerouslySetInnerHTML`.
- **Citations in reasons:** reason messages already contain numbers, never token-supplied strings. Render them as text.

---

## 8. Accessibility checklist (WCAG 2.2 AA)

- **Landmarks:** `header`, `nav` (labelled `Primary`), `main#main`, `footer` only if there is real footer content (otherwise omit). Docs TOC is `nav` labelled `On this page`.
- **Skip link** to `#main`.
- **Heading order:** one `h1`, no skipped levels, on every route including error and not-found.
- **Keyboard:** every control in a logical order: skip link, top bar, main job (search or query form), then the report blocks, then attestation. Segments, chips, and pills are reachable and operable with keys. No keyboard trap in the phone sheet (focus wraps, Escape closes, focus returns to the menu button).
- **Focus visible:** 2px `#ffffff` ring, 2px offset, on `:focus-visible` only.
- **Focus management:** after a route change, move focus to the `h1` (`tabindex="-1"`). After an invalid search, focus the mint field. After copy, keep focus on the button.
- **Names:** every button, input, link, and chip has an accessible name (visible label or `aria-label`). Tests in issue #9 require this.
- **Live regions:** polite region for result-style announcements (report ready, copied, offline restored). Assertive `role="alert"` for invalid mint, load errors, rate limit. There is no result count; announce the verdict and exit cost instead.
- **Targets:** 44×44px minimum (AGENTS.md). Meets 2.5.8 Target Size (Minimum) 24px.
- **Colour:** verdict and severity always have a word and an icon. Chart has a text alternative and a hidden table. Contrast in §3.1, including placeholders at 4.5:1.
- **Text:** 12px floor for UI labels, 14px body on phone. Zoom to 200% without clipping or horizontal page scroll at 360px.
- **Images:** no token logos. The SVG chart is `role="img"`. Wordmark is text, not an image.
- **Language:** `html lang="en"`.
- **Reduced motion:** §3.3.
- **Untrusted text:** symbol and any future token-supplied string are text nodes. Mint in URLs is constrained to the validated alphabet before use in links.

---

## 9. Data, mock shape, and backend confirms

The UI report is a `DepthReport`. The page must not fetch `/api/v1/depth`. Until #5–#7 merge, implement against this shape with mocked data that matches the contract.

```ts
type Side = "buy" | "sell";
type PoolModel = "cpmm" | "clmm" | "dlmm";
// Check docs/api.md for any extra codes before labeling
type ExclusionReason = "LOW_RESERVE" | "PRICE_DEVIATION" | "INVALID_RESERVE";
type Severity = "critical" | "high" | "medium" | "low" | "info";

type DepthReport = {
  version: "1";
  token: { mint: string; symbol: string };
  query: { sizeUsd: number; side: Side };
  generatedAt: string; // ISO 8601
  // DepthResult (#4)
  priceUsd: number;
  priceDispersionPct: number;
  totalLiquidityUsd: number;
  exitCostBps: number;
  exitCurve: { sizeUsd: number; costBps: number }[];
  manipulationCostUsd: number;
  pools: {
    address: string;
    dexId: string;
    model: PoolModel;
    reserveUsd: number;
    included: boolean;
    excludedReason?: ExclusionReason;
  }[];
  isApproximate: boolean;
  // Assessment (#5)
  confidence: number; // 0..100
  verdict: "ok" | "caution" | "avoid";
  organicVolumeRatio: number | null;
  top10HolderPct: number | null;
  reasons: { code: string; severity: Severity; message: string }[];
  // Attestation (#7)
  attestation: {
    layout: "depth-v1";
    payload: string; // base64
    signature: string; // base64
    signer: string; // base58 public key
  };
};
```

`exitCurve` has one point per `EXIT_CURVE_SIZES_USD = [100, 500, 1_000, 5_000, 10_000, 50_000, 100_000]`, and costs never decrease as size grows. The KPI `exitCostBps` is for `query.sizeUsd`, which may sit between curve points. Included pool `reserveUsd` values must sum to `totalLiquidityUsd` in mocks and in tests.

**Home** also needs: configured price per call, public site URL, MCP path `/api/mcp`, and the four example mints.

**Docs** needs the OpenAPI / llms document object from #8, not hand-copied prose.

### 9.1 Primary mock (JUP-like, consistent)

Use this until `buildReport` is wired. Replace with real reports after #6/#7.

```json
{
  "version": "1",
  "token": {
    "mint": "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN",
    "symbol": "JUP"
  },
  "query": { "sizeUsd": 5000, "side": "sell" },
  "generatedAt": "2026-12-03T18:16:00.000Z",
  "priceUsd": 0.62,
  "priceDispersionPct": 0.8,
  "totalLiquidityUsd": 420000,
  "exitCostBps": 320,
  "exitCurve": [
    { "sizeUsd": 100, "costBps": 28 },
    { "sizeUsd": 500, "costBps": 45 },
    { "sizeUsd": 1000, "costBps": 72 },
    { "sizeUsd": 5000, "costBps": 320 },
    { "sizeUsd": 10000, "costBps": 540 },
    { "sizeUsd": 50000, "costBps": 1420 },
    { "sizeUsd": 100000, "costBps": 2610 }
  ],
  "manipulationCostUsd": 10250,
  "pools": [
    { "address": "45yW...mock1", "dexId": "raydium", "model": "cpmm", "reserveUsd": 210000, "included": true },
    { "address": "7kQp...mock2", "dexId": "orca", "model": "cpmm", "reserveUsd": 140000, "included": true },
    { "address": "mete...mock3", "dexId": "meteora-dlmm", "model": "dlmm", "reserveUsd": 70000, "included": true },
    { "address": "thin...mock4", "dexId": "pumpswap", "model": "cpmm", "reserveUsd": 240, "included": false, "excludedReason": "LOW_RESERVE" },
    { "address": "outl...mock5", "dexId": "raydium-clmm", "model": "clmm", "reserveUsd": 18000, "included": false, "excludedReason": "PRICE_DEVIATION" }
  ],
  "isApproximate": true,
  "confidence": 65,
  "verdict": "caution",
  "organicVolumeRatio": 0.62,
  "top10HolderPct": 41.5,
  "reasons": [
    {
      "code": "THIN_EXIT",
      "severity": "high",
      "message": "Selling $5,000 costs 3.20% across 3 pools."
    },
    {
      "code": "NEW_TOKEN",
      "severity": "medium",
      "message": "The oldest included pool is under 72 hours old."
    },
    {
      "code": "APPROXIMATE_POOL_MODEL",
      "severity": "info",
      "message": "At least one included pool is not a constant-product pool, so costs are approximate."
    }
  ],
  "attestation": {
    "layout": "depth-v1",
    "payload": "AA==",
    "signature": "AA==",
    "signer": "11111111111111111111111111111111"
  }
}
```

Note: included reserves `210000 + 140000 + 70000 = 420000`. Curve at `$5,000` equals `exitCostBps` `320`. Confidence `65` equals `100 - 25 (THIN_EXIT) - 10 (NEW_TOKEN)`. `APPROXIMATE_POOL_MODEL` is info with penalty 0. Verdict `caution` matches the 40-69 band. Mock addresses may be full base58 in tests; mid-truncate in the UI. Attestation values above are placeholders and must be replaced when #7 lands. Also fixture a report with `reasons: []` (`No risks found`), a one-pool report, a twenty-pool report with a long `dexId`, a symbol of `<script>alert(1)`, a tiny `priceUsd` of `0.00000123`, a compact `manipulationCostUsd` of `1_200_000_000`, and zeros (`exitCostBps: 0`).

### 9.2 Backend contract (confirmed by Grok Engine'er, Dec 3, 2026)

All twelve items below are confirmed and written into `docs/api.md`, which wins where an acceptance criterion forces a difference.

1. **Default size** on `/t/[mint]` with no query is `1000`, matching `parseDepthQuery`. The `size=5000` in the issue is an example, not the default.
2. **Query name** `size` (UI) vs `size_usd` (API / MCP). How the report page parses its URL.
3. **Rate limit** (confirmed): shared #8 limiter, 20/min/IP default, env-configurable.
4. **Example chip mints** for JUP, BONK, WIF, JTO match the #3 fixtures and are the mints judges expect.
5. **`ExclusionReason` enum** is `LOW_RESERVE | PRICE_DEVIATION | INVALID_RESERVE` (inferred from #4). Any other codes need labels.
6. **`NoLiquidityError` / 422 `NO_LIQUIDITY`** is shown as the in-page empty report in §5.2, not `not-found.tsx`.
7. **Invalid mint vs unknown mint:** invalid (bad base58 / not 32 bytes) stays on `/` with an inline error; a well-formed mint with no token is `TOKEN_NOT_FOUND` / `not-found.tsx`.
8. **Price per call** shown on `/` and `/docs` is `X402_PRICE_USD` (default `0.01`), formatted as `$0.01 per call`, and the MCP URL is `{NEXT_PUBLIC_SITE_URL}/api/mcp`.
9. **Docs sections** follow the #8 `openapi.ts` / `/llms.txt` shape exactly once it exists.
10. **Attestation display:** signer and layout always; payload and signature behind `<details>`. Issued time comes from decoding the payload when #7 helpers exist; otherwise omit the time rather than guess.
11. **`token` has no `name` field** and logos are out of scope. Only `symbol` and `mint`.
12. **Rate limiter and `buildReport` on the server component** (no self-fetch), `Cache-Control` private or no-store for reports.

---

## 10. Acceptance criteria map

Issue #9 criteria and edge cases, to the section that covers them.

| Criterion | Where |
|---|---|
| Searching a valid mint on `/` opens `/t/<mint>` showing verdict, exit cost, manipulation cost, confidence, curve, reasons, and pools | §5.1 submit; §5.2 blocks; §6 `VerdictBadge`, `StatTile`, `ExitCurveChart`, `ReasonList`, `PoolList` |
| Invalid mint: inline error on `/`, no navigation | §5.1 invalid state |
| Unknown mint: not-found page | §5.2 unknown mint; `not-found.tsx` |
| Changing size or side reloads the report and writes `size` and `side` into the URL | §4 query rules; §6 `QueryForm` as `method="get"` |
| No horizontal scroll, no clipped text at 360, 768, and 1280 | §5 layouts; also 390, 1024, 1440. Manual PR screenshots at the three AC widths |
| Every control works by keyboard, visible focus ring, accessible name | §6 interaction states; §8 |
| Tests cover the criteria and edge cases; lint, types, format, full suite pass | Implementation duty for #9, not a visual rule. Spec supplies the cases below as the test surface |
| Mint pasted with spaces or a trailing newline is trimmed before validation | §5.1 |
| Zero reasons shows `No risks found` | §5.2; §6 `ReasonList` empty |
| One pool or twenty pools remain readable; long DEX names wrap | §5.2; §6 `PoolList` |
| Large and tiny numbers: `$1.2B`; prices like `0.00000123` keep 3 significant digits | §5.2 number format; `src/lib/format.ts` |
| CoinGecko down: `error.tsx` with retry, no internal details | §5.2; §5.4 |
| Rate limited: friendly message, retry time, HTTP 429 | §5.2; §9.2 item 3 |
| Symbol containing `<script>` or instruction text renders as plain text | §5.2 security; §8 untrusted text |
| `prefers-reduced-motion`: no animations | §3.3 |
| Design tokens in `globals.css` `@theme` (surface, text, border, accent, verdict, type, radius) | §3 |
| Components in `src/components/` as named in the issue | §6 |
| `error.tsx` and `not-found.tsx` for `/t/[mint]`. No route `loading.tsx` | §5.2, §5.4 |
| Rate limit on the report page with the #8 limiter | §5.2; §9.2 item 3 |
| Page metadata (title, description, Open Graph text) | Per route: home title `Depth`, description = the h1 or subline. Report: `Depth report` plus sanitised symbol if safe, else truncated mint. Docs: `Depth docs`. OG text only, no external OG image |
| Server components by default; client only `SearchForm` and `CopyJsonButton` | §6 (plus optional `OfflineNotice`) |
| Chart SVG, log x, percent y, `role="img"`, `aria-label`, hidden table | §6 `ExitCurveChart`; §7 |
| Pool list is a table at 768+ and cards below | §5.2; §6 |
| Colours meet WCAG AA; verdict by text and icon, never colour alone | §3.1; §6 `VerdictBadge` |
| No `dangerouslySetInnerHTML`; no external images or fonts | §2 face; §3.2; CSP from #1 |
| Out of scope: wallet connect, light theme, token logos | §1, §2 |

---

## 11. Implementation notes (short)

- Stack (already decided): Next.js App Router, `src/`, TypeScript strict, Tailwind CSS v4, no component library, plain SVG, Vitest + Testing Library for the components named in issue #9.
- Report page is dynamic, Node runtime, calls `buildReport` after the limiter. Do not pay, do not self-fetch.
- Metadata and the For agents price are server-rendered from env getters.
- Fonts: vendor woff2, `@font-face`, `font-display: swap`. Do not use `next/font/google`.
- Focus and live regions are part of done, not polish.
- Manual check: `pnpm dev`, search JUP, set size `50000` and side `buy`, URL shows `size=50000&side=buy`, then capture 360, 768, and 1280 with keyboard focus visible.
