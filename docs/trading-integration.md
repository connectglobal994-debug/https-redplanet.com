# RED PLANET Trading Integration — Delivery Plan

**Audit date:** 13 December 2026  
**Release baseline:** `nextjs-portal-migration`  
**Current state:** Trading workspace schema exists; authenticated workspace preferences API exists; the MT5 execution bridge is not connected.

## Verified current state

- Production has `trading_workspaces`, `trading_connection_requests` and `trading_activity`.
- Production contains one workspace row. It is a demo workspace with `bot_enabled=false`.
- Production has zero broker connection requests, zero trading activity rows, zero requests marked connected and zero live requests.
- Development has the same tables but currently has zero rows in all three.
- Workspace RLS restricts each member to their own workspace. Member-created/updated workspace values are constrained to `environment='demo'` and `bot_enabled=false`.
- Connection requests are inserted as pending. Staff review is role-gated, and only administrators can set a request to `connected`.
- The Trading Center page previously displayed a “Bridge pending” state and did not call a broker API. The existing `/api/trading/workspace` route reads and writes demo risk preferences only and explicitly returns `executionAvailable=false`.
- The connected GitHub repository does not contain the Python bot source tree. The supplied bot handoff/log file shows the engine and MT5 adapter starting in a Windows environment on 10 December 2026, but the captured process output also showed duplicate watchdog/engine processes. The supplied log excerpt did not show a passed audit or confirmed order execution. That is historical evidence, not a current health check.
- No production MT5 bridge URL, webhook signing secret or telemetry credentials are configured in the Vercel project inventory.

Do not label a broker connected because a member submitted a request or an administrator changed its review status. The bridge must separately verify a real authenticated MT5 session and account mode.

## Incremental delivery

### Stage 1 — Safe member workspace

Implemented on the feature branch associated with this document:

- Connect the Trading Center to the existing authenticated `/api/trading/workspace` endpoint.
- Keep risk preferences constrained by the existing server validation and database checks.
- Add authenticated `/api/trading/connection-requests` GET/POST endpoints.
- Derive the member ID from the verified RED PLANET session, never from the request body.
- Accept only broker name, optional MT5 server label and non-sensitive notes.
- Force new requests to `provider='mt5'`, `requested_environment='demo'` and `status='pending'`.
- Reject unexpected fields, including passwords, investor passwords, tokens, API keys, status, user ID and staff review fields.
- Limit each member to three pending/in-review/action-required requests.
- Display saved workspace preferences and actual request records. Do not invent account balance, open positions, heartbeat or execution data.
- No order placement, order modification, bot activation, live-account approval or credential storage is added.

#### Existing Mission Control V49 telemetry file contract

The available V49 Streamlit source is explicitly read-only: it does not create signals, connect to MT5, or place/modify/close orders. It reads local JSON telemetry from these paths relative to the bot directory:

- Engine status: `engine_status.json`, `runtime_status.json`, `state_manager_status.json`, `brain_status.json`, `ghost_status.json`, `trade_manager_status.json`, `dashboard_status.json`.
- Risk and execution: `data/risk_state.json`, `execution_status.json`, `data/audit_telemetry.json`, `data/position_management.json`.
- Pipeline and decisions: `data/pipeline_contract.json`, `data/decision_log.json`, `data/engine_runtime.json`, `telemetry.json`.
- Account and market: `data/account_snapshot.json`, `data/open_positions.json`, `data/trade_history.json`, `data/market_snapshot.json`, `data/stations.json`.
- Activity and journal: `data/activity_log.json`, `data/journal_metrics.json`.

V49 treats missing, unreadable or stale files as unavailable rather than creating replacement values. The first bridge adapter should read an allow-listed subset of these files, validate their schema and timestamps, and send a compact signed payload. Do not publish the local JSON directory as a public static folder or upload raw logs/account snapshots wholesale.

## Stage 2 — Private Python/MT5 telemetry bridge

The Python worker remains the only service allowed to communicate with the installed MT5 terminal and submit broker orders. The website must not call MT5 directly from the browser.

Recommended boundary:

1. Run one supervised Python worker beside an installed MT5 terminal on a secured Windows VPS or dedicated host. Verify the terminal account and server from the terminal API and assert that the first accepted account is explicitly a demo account.
2. The worker sends signed HTTPS heartbeats, account snapshots, positions, risk state and execution/reconciliation events to a server endpoint. Use an HMAC signature over timestamp, nonce and raw request body. The endpoint verifies signature, clock skew, nonce replay, account-to-member mapping and payload schema before accepting telemetry.
3. Never accept a member-supplied `user_id` or account owner inside a trusted bridge payload. Resolve the member through a server-side bridge registration for that specific broker account.
4. Store telemetry with account/tenant scoping and received timestamps. Ignore stale snapshots; the UI shows stale/unavailable rather than zero.
5. Start with read-only account and market telemetry. No website order endpoints are introduced during this stage.

The production bridge URL and signing secret are not configured. The Python bot source and a fresh, sanitized process/log report are required before implementing the exact worker-side contract.

### Stage 3 — Demo execution acceptance

Only after Stage 2:

- Confirm broker account number internally, broker server, currency, leverage and explicit `trade_mode=demo`. Keep these details out of browser responses except the minimum safe display fields.
- Verify one worker per account and one active supervisor. Detect duplicate workers and fail closed.
- Run integration tests against a dedicated demo broker account.
- Confirm risk checks, daily-loss protection, maximum positions, SL/TP validation, duplicate-order protection, ambiguous execution handling, broker preflight checks, idempotency and reconciliation from broker history.
- Verify the emergency halt blocks new entries and does not falsely report that existing positions were closed.
- Record request, decision, risk authorization, broker result, fill/partial-fill/rejection and reconciliation events in an immutable audit trail.
- The website remains read-only for execution controls until these tests pass.

### Stage 4 — Separate live-trading approval

Live trading is not part of the current implementation. It requires account-owner opt-in, verified live-account identity, independent security/risk review, legal and broker permission review, a separate credential boundary, per-account financial limits, emergency controls, monitoring, incident response and an explicit release approval. Do not enable live mode by changing a Vercel environment variable or a browser setting.

## Required evidence before the next bridge implementation

1. The Python bot repository URL or a current ZIP of `D:\RED_PLANET_BOT`, including `main.py`, watchdog, configuration, MT5 connector/executor and tests. Exclude `.env`, passwords, tokens, account numbers and terminal secrets.
2. A fresh read-only Windows process listing for `main.py`, `red_planet_watchdog.py` and any other launcher. The 10 December capture showed duplicate processes and cannot prove today's process state.
3. A fresh sanitized log excerpt showing current `dry_run`, `live_trading`, MT5 connection, account mode (demo/live only), heartbeat, risk status, audit results and order/reconciliation events. Remove account numbers, broker login, IPs, credentials and personal data.
4. Confirmation that the connected MT5 terminal is a DEMO account. The historical `configured_account=terminal-default` label is insufficient to identify demo versus real.

## Release boundary

The Stage 1 feature branch must pass CI and Preview acceptance before review. The changes do not modify Production data, add a Production bridge secret, deploy the Python worker or enable order execution. Production database migrations are not required for Stage 1 because the base tables already exist there.

## Latest bot-workstream evidence — 12 December 2026

Reviewed from the latest available Windows audit transcript and log excerpts on 13 December:

- The PowerShell environment snapshot showed `RED_PLANET_DRY_RUN=false` and `RED_PLANET_LIVE_TRADING=true` in the process environment; both were also recorded at Windows User scope. This confirms the intended execution flags were set for that shell, not the broker's real/demo account type.
- The inspected process tree contained multiple copies of `main.py`, `red_planet_watchdog.py` and `run_expert_sniper_pro_v2.py`. More than one launcher/engine chain was active. A one-worker-per-terminal/account invariant has not yet been demonstrated.
- Latest captured engine cycles reached `#76`, repeatedly reporting `status=NO_TRADE`, `evaluated=5`, `executable=0`. The market auditor reported zero approved setups.
- `EURUSDm`, `GBPUSDm`, `XAUUSDm` and `USDJPYm` were repeatedly rejected as `STALE_OR_UNTIMED_TICK`; `MBTUSDm` was rejected as `NO_DIRECTIONAL_SETUP`.
- The log showed repeated `PIPELINE_COMMUNICATION_PARTIAL` results with `delivered=3 attempted=9 failed=6`.
- The inspected evidence did not include `account_info.trade_mode`, `ACCOUNT_TRADE_MODE_REAL`, a confirmed real-account server identity, an order ticket, a broker fill/deal record or reconciliation proof. The older `configured_account=terminal-default` label does not prove account mode.
- Therefore, these logs do **not** establish that the bot was connected to a real-money account, submitted a live order, received a broker fill or produced a completed live trade. They also do not establish the process state on 13 December; the last provided engine evidence is dated 12 December.

### Required verification before live integration

1. Confirm account type directly from the active MT5 terminal's `account_info().trade_mode`: `ACCOUNT_TRADE_MODE_REAL` is the real-account value; demo and contest are distinct values. Never infer this from environment flags, terminal labels or balances.
2. Fix duplicate launch paths and prove a single supervised engine instance for each broker terminal/account, with a durable lock and watchdog ownership.
3. Resolve stale/untimed quote rejection and failed pipeline delivery before any live execution acceptance test. Do not relax audit or risk filters to force a trade.
4. Review the actual current Python source and tests, then produce a read-only telemetry integration test.
5. Complete demo execution/reconciliation acceptance and independent risk/security review before one explicitly owner-approved live acceptance test with capped exposure and verified protective controls.

