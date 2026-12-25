# Changelog

## Unreleased

### Upstream
- **Client identity matches Kiro CLI 3.14.0 on the wire** (live capture of a CLI session): the user agent is
  `KiroCLI/3.14.0 KAS/0.66.182 os/<platform> md/appVersion-3.14.0 app/AmazonQ-For-CLI acp-client/kiro-cli`
  for every login kind, with the real platform and OS release (no machine id); the AWS SDK user agents carry
  the same tail and `os/<platform>#<release>`.
- **Transport**: every Kiro call is HTTP/1.1 with `Connection: close`, as the official client sends it; HTTP/2
  is no longer negotiated. TLS session resumption keeps the per-request handshake cheap.
- **Control plane**: every login kind uses the CLI's AWS JSON 1.0 calls (`ListAvailableModels`,
  `GetUsageLimits`, `GetFeatureConfiguration`) with the captured bodies and attempt counts; Builder ID and
  IAM Identity Center accounts send their profile ARN in the body and no `TokenType` header.
- **Usage refresh is demand-driven**. An account's usage is refreshed when it is used (at most every 4 hours,
  `KIRO_USAGE_REFRESH_MINUTES` to change) or after 12 hours idle, instead of every 10-15 minutes around the
  clock; the credits each response reports keep the routing estimate current in between.
- `/v1/responses` input items use the official key order (`role` before `content`); the content is unchanged.
- **Cache efficiency on Analytics** (`cacheEfficiency` in `GET /admin/api/analytics`): what Kiro's prompt cache
  actually saved, per model, measured from the credits each request reports. For each model with at least 20
  successful requests in the window: the credits of its cheapest tenth (prompt served from cache), median and
  dearest tenth, the share of a cold request's credits the cache removes, the credits saved, and how many
  requests paid the cached price. Unlike the `cacheReadTokens` figures, which predict what a client's cache
  markers would hit, these are outcomes; a model whose requests all cost the same reports no saving. The
  Analytics page shows them as a **Prompt cache** card (credits saved, how much cheaper
  a cached request is, cache hits, and one row per model).

### Console
- **The console is redesigned, page by page.** One visual system: warm neutrals, solid ink buttons for the main
  action, a blue accent, Geist for headings and large figures, flat panels with hairlines, and one shape for
  tabs, toggles and filters. The rules are in `frontend/DESIGN.md`.
  - *Overview* opens with the state of the pool and the last 24 hours; the skyline behind it is drawn from the
    gateway's own requests.
  - *Analytics* opens with one panel whose figures (requests, success rate, cost, tokens) choose the chart.
  - *Accounts* has one band for pool credits and filters, and offers the fix next to a problem account.
  - *Models* is a table with aligned prices and a credit-rate scale; the Aliases tab shows the path of a request.
  - *Playground* leads with the conversation, and keeps it while you visit another page.
  - *API & Keys* puts the keys first and combines client setup in one place.
  - *Request logs* has one toolbar, fits the screen, and keeps its tab, search and filters in the address.
  - *Settings* shows one section at a time and offers Save only when something changed.
  - Tables become lists on phones. ⌘K also finds settings sections and matches plain words.
- Copy buttons work over plain HTTP, also inside dialogs, and say so when a copy fails. Before, the one-time API
  key could be reported as copied when it was not.
- Unsaved edits are not lost silently: leaving a page, closing an account or signing out asks first. After a
  session ends, signing in returns to the page you were on.
- Bulk delete and disable name the accounts they affect. The key dialog masks account emails like other pages.
- Cancelled requests count neither as success nor as failure in Overview and Request logs, and suspended
  accounts no longer count toward the pool's remaining credits.
- **Cost**: every request is priced at the model vendor's API list price (models.dev). Analytics shows list
  price, Kiro cost (credits × the credit price in Settings → Budgets & alerts, default $0.02) and the savings,
  with a cost trend and a list-price column in the breakdown and its CSV. The Models catalog shows list
  prices; request details, conversations and the key usage page show cost. `KIRO_PRICING=off` turns it off.
- Request logs → **Conversations**: requests grouped by their Kiro conversation id, with a timeline per
  conversation; a request's detail links to its conversation.
- **Open in Playground** from a request with a captured body (model, system prompt and text messages).
- **CSV export** of the filtered request log (server-side, up to 100,000 rows, no bodies) and of the
  Analytics breakdown, with spreadsheet formula injection guarded.
- **Public pages** that need no sign-in: a home page (`/admin/welcome`), the served models (`/admin/catalog`) and
  a setup guide (`/admin/setup`), sharing one header with the key usage page. They show only what the gateway
  already answers without the admin password. A browser opening `/` now gets the home page; every other client
  still gets the health JSON there.
- The sidebar collapses to its icons with the button in the header or ⌘B / Ctrl+B, and stays that way.
- **Key usage page** at `/admin/usage` for key holders (no admin sign-in), linked from API & Keys.

### API
- `GET /v1/usage`: usage and limits of the API key that sends it.
- Per-key routing rules: `accountIds` pins a key to a set of accounts and `modelMap` maps client model names to
  other models (admin API and the key dialog's *Routing* section).

### Gateway
- One upstream executor owns account selection, the upstream call, failover, model fallback and usage
  accounting for all six chat paths (`proxy/upstream_executor.go`); `proxy/handler.go` is split by concern.
- Faster request path with byte-identical upstream requests (golden test): the payload is serialized once,
  debug dumps are built only at debug level, token estimation and prompt-cache fingerprints allocate a
  fraction of before, and streaming encodes the per-token SSE events directly. A large coding-agent request
  through the handler: about half the allocations and memory.
- Upstream connections: one shared transport per proxy for streaming and REST calls, TLS session resumption,
  bounded dial and TLS handshake, and HTTP/2 health pings that drop dead connections.
- `GET /admin/api/conversations`, `GET /admin/api/conversations/{id}`, `GET /admin/api/requests/export.csv`.

### Storage
- Request logs record the upstream conversation id (`conversation_id`, added on start with indexes on
  `(conversation_id, ts)` and `(api_key_id, ts)`; no numbered migration).

### Project
- Release automation: tagging `vX.Y.Z` publishes a GitHub Release with the matching CHANGELOG section as notes
  and archives (binary + `web/` console + README, LICENSE) for linux/amd64, linux/arm64, darwin/arm64 and
  windows/amd64. Dependabot keeps Go modules, npm packages and GitHub Actions up to date weekly.

### Upstream
- Kiro API-key accounts make the Kiro CLI's control-plane calls (from the wire capture): `ListAvailableModels`
  and `GetUsageLimits` as AWS JSON on `management.{region}.kiro.dev`, and `GetFeatureConfiguration` on the
  runtime host at most every 15 minutes per account, in the background (result cached, not acted on). OAuth
  accounts are unchanged.

### Alerts
- Account health alerts alongside the budget alerts (console banner, `GET /admin/api/alerts`, webhook, once per
  day and level): token expiring within 24 h without a successful refresh, 3+ failed refreshes in a row,
  banned or suspended account, account cooling down or parked for more than an hour, and no account available.

### Security
- API keys are stored as SHA-256 hashes with a display hint (`sk-ab12…9f3c`) and shown only once, when created
  or regenerated (new *Regenerate key* action). Existing plaintext or encrypted keys are hashed on the first
  start and saved, in `config.json` and PostgreSQL alike; `kiro-gateway export` writes hashes. The admin API
  returns `keyHint` instead of `keyMasked`. See [docs/upgrading.md](docs/upgrading.md#api-keys-are-hashed).

### Fixed
- Extended thinking now works for Kiro API-key accounts. The gateway sends the model's native
  `additionalModelRequestFields` (`thinking.type: adaptive` and the effort level) in the request body and the
  `default-v2` agent mode, as Kiro CLI does; previously the 5.5 models returned no reasoning. Adaptive
  thinking lets the model skip reasoning on trivial prompts, especially at low effort.
- API-key accounts identify as Kiro CLI 3.6.0 (KAS 0.66.127), the current release, with the SDK user-agent
  flags (`m/N,E`) it sends on every call.
- Claude Code's default model names (`claude-haiku-4-5-20251001`, `claude-sonnet-4-5-20250929`, …) work again on
  accounts that only offer the newer generation: snapshot dates are dropped and a Claude model no account
  offers is served by the newest offered model of the same family. Model mappings and disabled models are
  respected.
- Kiro refusals (`CONTENT_FILTERED`) are returned as `stop_reason: "refusal"` / `finish_reason:
  "content_filter"` instead of being retried and failing with HTTP 500.
- Lower cost for long conversations: when history must be truncated, old turns are dropped at fixed points so
  Kiro's prompt cache keeps hitting (a cached prefix costs about 12% of an uncached one) instead of missing on
  every turn.
- An unknown model now returns 404 (`not_found_error` / `model_not_found`) instead of 529 "No available
  accounts", so clients stop retrying it.

## 2.1.0 — Kiro Gateway

The project is now **Kiro Gateway** ([springmusk026/Kiro-Gateway](https://github.com/springmusk026/Kiro-Gateway)).
Data and settings carry over; see [docs/upgrading.md](docs/upgrading.md) for the renamed image, compose service
and binary.

### Project
- Renamed to Kiro Gateway: image `ghcr.io/springmusk026/kiro-gateway`, compose service and binary
  `kiro-gateway`, Go module `github.com/springmusk026/Kiro-Gateway`, response header
  `x-kiro-gateway-fallback-model`. Environment variables are unchanged.
- New README with screenshots, installation, upgrading and troubleshooting guides, contributing guide,
  security policy, code of conduct and support page; CI runs formatting, vet, tests (with PostgreSQL), race
  tests and the console build on every push.

### Console
- Analytics page: KPIs with change vs the previous period, trends, breakdowns by model, account, key, client,
  endpoint, protocol and status, error classes, activity heatmap and slowest requests.
- Every table and list is paginated; request logs page through the history on the server with a total count.
- Models page with Catalog, Aliases (including fallbacks) and Thinking tabs.
- Migration prompt for moving `config.json` into PostgreSQL.

### Upstream
- Requests aligned with a wire capture of the official Kiro CLI 3.5.0 (API-key accounts use the runtime
  service's own operation and headers; `/v1/responses` headers, metadata and conversation ids match).
- `response.incomplete`, refusals and in-stream error events are handled.

### APIs
- Documents: Anthropic `document` blocks (base64, `text`, `content` and `url` sources, also inside
  `tool_result`), OpenAI Chat `file` parts and Responses `input_file` items are forwarded to Kiro as documents
  (pdf, csv, doc, docx, html, md, txt, xls, xlsx). Unsupported formats, files over 4.5 MB and more than 5
  documents in one message are rejected with a clear 400 instead of being dropped; across a conversation the
  5 newest documents are sent and older ones are replaced by a note.
- Image URLs: `http(s)` images (Anthropic `url` sources, OpenAI `image_url`, Responses `input_image`) are
  downloaded by the gateway with SSRF protection (https only, public addresses only on every redirect, 10 s,
  5 MB, image types checked by header and bytes, outbound proxy honoured). `KIRO_FETCH_IMAGE_URLS=0` turns
  this off; `KIRO_FETCH_ALLOW_HTTP=1` allows plain http.
- Responses: `reasoning` output items with the official `reasoning_summary_*` stream events, in the final
  and stored response, and `usage.output_tokens_details.reasoning_tokens`; replayed `reasoning` input items
  and `include: ["reasoning.encrypted_content"]` are accepted.
- Anthropic: thinking blocks carry a `signature` (`signature_delta` in streams). It is an opaque marker,
  not a verifiable signature.
- OpenAI Chat: `usage.completion_tokens_details.reasoning_tokens` when reasoning is returned.
- Responses echo the model name the client sent (Anthropic, OpenAI and Responses bodies, stream events and
  stored responses); request logs keep the resolved Kiro model id.
- Inline images and documents no longer count against the text payload budget, so a large attachment no
  longer truncates the conversation history.

### Security and operations
- API keys can be restricted to a list of models (exact ids or `prefix-*`, matched after alias resolution),
  a requests-per-minute limit and an expiry date. Expired keys get 401, other models 403
  (`permission_error` / `model_not_allowed`), RPM overruns 429 with `retry-after`; `/v1/models` lists only
  the models a presented key may use. Set in the key dialog; badges in the keys list.
- `KIRO_ENCRYPTION_KEY` encrypts account tokens, client secrets, Kiro API keys, proxy URLs, API key values
  and the admin password at rest (AES-256-GCM) in `config.json` and PostgreSQL. Plaintext data is encrypted on
  the first start with a key; a missing or wrong key stops the start-up instead of losing accounts.
  `kiro-gateway export` keeps encrypted values unless `--decrypt` is given.
- `config.json` is always written `0600` and a symlinked config file is refused.
- The console signs in with HttpOnly, SameSite=Strict session cookies (`/admin/api/session`) instead of
  sending the admin password with every call and keeping it in browser storage. Sessions expire after 12 h
  idle / 7 days (30 days with *keep me signed in*), survive restarts with PostgreSQL and end when the admin
  password changes. The `X-Admin-Password` header still works for scripts.
- Prometheus metrics at `/metrics` (`KIRO_METRICS=1`, optional `KIRO_METRICS_TOKEN`).
- Optional nightly `pg_dump` backups: `docker compose --profile backup up -d` (`BACKUP_KEEP`, default 14).

### Cost and reliability
- **Usage-aware routing**: accounts close to their usage limit (default 97 %, `usageRoutingThreshold` /
  `KIRO_USAGE_THRESHOLD`) are used only when nothing else is available, lower usage is preferred, and a
  conversation moves off its account once it crosses the threshold. Usage is refreshed per account every
  10–15 minutes in the background and after quota errors. The Accounts page shows credits left per account
  and for the pool.
- **Model fallback**: per-model fallback lists (Models → Aliases). A request whose model is unavailable or
  overloaded is retried once on the first fallback before anything is streamed, within the attempt budget;
  reported in `x-kiro-gateway-fallback-model` and the request log (schema migration 3 adds
  `kiro_request_logs.fallback_model`).
- **Budgets**: a global and a per-key daily credit cap, reset at midnight in a configurable time zone;
  requests over a cap get `429` (`rate_limit_error` / `insufficient_quota`) without reaching Kiro.
- **Alerts** at 80 % / 100 % of daily caps and key limits and at 90 % of the pool's account limits, shown in
  the console and posted once per day to an optional webhook (Slack/Discord-compatible `text`).
- **Prompt-cache points** (experimental, off by default, `KIRO_CACHE_POINTS=1`): cache points on
  `generateAssistantResponse` requests for models that support prompt caching. Unverified against Kiro.

## 2.0.0 — independent project

Kiro Gateway began as a fork of [Quorinex/Kiro-Go](https://github.com/Quorinex/Kiro-Go) at version 1.1.5. Since
then the gateway, its storage and its console have been rebuilt, so it is now maintained as its own project.
Configuration from the original (`data/config.json`) is still read and can be migrated into PostgreSQL from
the console.

### APIs
- Upstream errors mapped to the official status codes and types: "prompt is too long" (Claude Code
  auto-compaction), `context_length_exceeded` (Codex), `model_not_found`, `rate_limit_exceeded`,
  `insufficient_quota`, `overloaded_error` with `retry-after`; client errors are no longer retried on other
  accounts.
- SSE heartbeats (`ping` / `: keep-alive`) so proxies don't cut long requests.
- OpenAI Chat: `role` in the first chunk, `tool_choice`, `parallel_tool_calls`, `stop`,
  `max_completion_tokens`, `stream_options.include_usage`, `n > 1` rejected, text kept next to tool calls.
- Anthropic: `stop_sequences`, `tool_result.is_error`.
- Responses: official event sequence with `sequence_number` and `.done` events, full response objects
  (including on `response.failed` with `error.code`), `GET` / `DELETE /v1/responses/{id}`, Codex multi-agent
  tools, `additional_tools` and namespaces.
- `/v1/models` with `created`, Anthropic fields and `GET /v1/models/{id}`; request ids on every response;
  CORS for browser SDKs; JSON 404/405 and 413 errors.
- Long tool names shortened for Kiro and restored in responses on every API.

### Thinking
- Thinking follows the request (Anthropic `thinking` / `output_config.effort`, OpenAI `reasoning_effort`,
  Responses `reasoning`) instead of requiring a `-thinking` model; the suffix still works.
- Effort forwarded natively to models that declare it, clamped to their supported levels.
- *When to think* policy (follow request / always / never) and a configurable default thinking length.

### Upstream and accounts
- `/v1/responses` transport alongside `generateAssistantResponse`, chosen per account with fallback.
- Request shapes, headers and conversation ids aligned with the official Kiro CLI.
- Per-request upstream attempt budget, Kiro `retry-after` hints honoured, exponential back-off, throttle
  cooldowns, quota parking, forced token refresh before marking an account unhealthy, optional per-account
  concurrency limit.
- Conversation affinity for prompt-cache reuse, real cache-token accounting, Claude Code start-up probe
  answered locally.
- Live model catalogue from Kiro with enable/disable per model and configurable aliases.

### Storage and logging
- PostgreSQL backend for settings, accounts, keys and stored responses, with automatic schema migrations.
- Automatic first-start import of `config.json` and a console prompt to verify the transfer and delete the
  file; `kiro-gateway migrate` / `kiro-gateway export` commands.
- Full request history (timing, routing, tokens, cache, credits, attempts, optional bodies) and an admin
  audit log, written asynchronously so inference is never slowed down.

### Console
- New admin console (TanStack Start + shadcn/ui): Overview with traffic and usage breakdowns, Accounts,
  Models, Playground, API & Keys with client setup snippets, Request logs, Settings; English, 中文, Tiếng
  Việt; light/dark; mobile layouts.

### Security
- Generated admin password instead of a default, login rate limiting, constant-time comparisons, security
  headers, request size limits, validated upstream URLs, atomic config writes.

## 1.1.5 and earlier

See the history of [Quorinex/Kiro-Go](https://github.com/Quorinex/Kiro-Go).
