# RED PLANET Trading Integration Architecture

## Decision
Use **Python for trading execution and strategy**. Use **n8n for orchestration around the trading operation**, not for price-sensitive decisions or broker order execution.

Python remains the canonical engine because the existing RED PLANET bot is already a Python/MetaTrader 5 system with persistent execution protection, duplicate-trade prevention, emergency halt, daily-loss protection, broker preflight checks, ambiguous-execution protection, stop-loss/position protection and offline fake-broker tests. Reimplementing that authority in n8n would split the safety model and make deterministic testing harder.

## Existing RED PLANET bot contract

The uploaded Mission Control V49.0 Streamlit application documents this pipeline:

AUDIT -> FEATURES -> REGIME -> STRATEGY -> RISK -> EXECUTION -> RECONCILE -> JOURNAL -> BRAIN -> MISSION CONTROL

The uploaded app explicitly says it is read-only, does not instantiate trading managers, does not connect to MT5 and does not create, modify or close orders. It reads JSON telemetry files including engine/runtime status, risk state, execution state, account snapshot, open positions, trade history, activity, market snapshot, decision log, position management and journal metrics.

Preserve this boundary. The Python engine is the only owner of risk and execution authority. The Streamlit UI remains an observability surface.

## RED PLANET website integration

The Next.js Trading section is the user-facing portal. It should consume a private backend bridge over authenticated server-to-server transport. The browser must never receive broker credentials, Deriv tokens, MT5 passwords, service-role keys or the bridge secret.

Recommended bridge capabilities, initially read-only:
- health and heartbeat
- engine version and runtime mode
- account identity, broker, server and demo/live environment
- balance, equity, margin and free margin
- open positions and closed-trade history
- pipeline stage statuses
- risk state, daily drawdown and halt reason
- market snapshots and OHLC data
- decision lineage and execution/reconciliation events
- telemetry timestamp and freshness

The bridge must bind each session to an authorized workspace/account. A user must never be able to request another user's account by changing an account ID. Staff access must be role-scoped and audited.

## Deriv is a separate trading product and adapter

Deriv Trader supports options/derivative contracts on financial markets and Derived Indices. The user workflow is: select trade type, choose asset, monitor the chart, then place the trade after reviewing the stake, duration and proposed payout. Deriv contract types and durations differ from MT5 CFDs.

The current Deriv developer API uses REST for account setup and authenticated WebSocket connections for real-time trading. The documented workflow is:
1. Authorize a user using Deriv's supported OAuth/PAT flow.
2. Request an authenticated WebSocket URL (OTP) for the selected account.
3. Connect to the demo or real WebSocket endpoint returned for that account.
4. Subscribe to active symbols and tick streams.
5. Request a contract proposal and display its price/payout details.
6. Only after explicit user action and server-side validation, submit a contract purchase.
7. Subscribe to open-contract status and portfolio updates; reconcile final results.
8. Record every request/response, account, contract ID, stake, currency, outcome and timestamp.

Do not assume a Deriv token is an MT5 password. Do not share MT5 order semantics with Deriv options. Keep each user's Deriv authorization isolated and revokeable. Start with public market data and demo account connection; real-account actions require explicit account-level opt-in, strong authentication, clear risk disclosure and a separate release review.

The current website database migration 202611210014_trading_workspace.sql only allows provider='mt5', and its user-created workspace policy forces environment='demo' and bot_enabled=false. The current schema therefore does not yet support Deriv account connections or live bot activation. Do not bypass those safeguards in the frontend. Add a reviewed migration and a dedicated Deriv authorization store only after the OAuth/token lifecycle and encryption/key-management design are settled.

## n8n responsibilities

Use n8n for trading engine offline/heartbeat alerts, daily performance and risk summaries, exception escalation and incident ticket creation, approved report delivery to staff, scheduled health checks and backups, and deployment/CI notifications.

Do not use n8n for tick-by-tick signal generation, latency-sensitive price calculations, stop-loss decisions, order sizing or risk approval, or placing/closing broker orders.

n8n should call authenticated Python/website APIs for status and use approval-gated notifications. It must not store broker passwords or user trading tokens in workflow nodes.

## Release phases

### Phase 1 — visibility only
- Keep Mission Control read-only.
- Deploy the Streamlit dashboard behind private authentication or a VPN/identity-aware gateway.
- Add a server-side website telemetry proxy; expose only the current user's authorized account.
- Validate freshness, schema version, account identity and demo/live label.
- Test stale, missing, malformed and out-of-order telemetry.

### Phase 2 — Deriv demo
- Build a distinct Deriv account connection flow and token vault.
- Implement public symbols/ticks and authenticated demo account subscriptions.
- Add proposal preview, explicit buy confirmation, open-contract monitor and reconciliation.
- Test reconnects, duplicate requests, timeouts, partial responses and token revocation.

### Phase 3 — controlled execution
- Review independent risk controls for each broker adapter.
- Add command authorization, idempotency keys, immutable audit logs, kill switches and reconciliation.
- Complete offline tests, demo soak tests and failure injection.
- Enable real accounts only after explicit release approval.

## Important limitations
- A connected dashboard does not prove a strategy is profitable.
- Deriv API support does not mean a user has a Deriv account, API token, or permission to trade.
- A Streamlit dashboard should not be exposed publicly without authentication and network controls.
- No production broker credentials, real trades, production database changes or live-trading enablement are part of this architecture change.