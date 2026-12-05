# RED PLANET Trading Center — Engineering Specification

## Product naming and scope
The product is **RED PLANET Trading Center**. It is not branded as, or named after, any example broker. External platforms are reference examples only; RED PLANET owns the customer experience, bot, subscriptions, account workspace and monitoring.

## Existing Python bot
The uploaded Mission Control V49.0 Streamlit app is a read-only operations dashboard. Its documented pipeline is:
AUDIT -> FEATURES -> REGIME -> STRATEGY -> RISK -> EXECUTION -> RECONCILE -> JOURNAL -> BRAIN -> MISSION CONTROL

It reads runtime, risk, execution, account, positions, history, activity, market, decision, position-management and journal telemetry. It explicitly does not connect to MT5 or place/modify/close orders. Keep this UI read-only. Python remains the authoritative engine for strategy, risk, execution and broker reconciliation.

Existing bot protections to preserve and test include persistent execution, duplicate-trade prevention, emergency halt, daily-loss limits, broker preflight, ambiguous-execution protection, position/stop-loss controls and offline fake-broker tests.

## Product modes: Demo and Live
The product must support both demo and live account modes in its architecture and account UX. Each broker account has an explicit environment and independently stored authorization.
- Demo: first integration target, safe acceptance testing, simulated or broker-provided demo funds.
- Live: real-money trading. It remains locked by default until account-owner opt-in, identity/permission verification, risk configuration, clear warnings, independent approval, and successful demo soak tests.
- Never silently convert a demo account into live.
- Never allow a browser request to flip the live flag or bot_enabled field.
- Store broker credentials/tokens only in a dedicated encrypted server-side secret store. Never return them to the browser or put them in n8n workflow data.
- Every account has independent max daily loss, risk per trade, maximum positions, allowed instruments, trading hours, kill switch and audit trail.
- Account ownership and plan entitlement must be checked server-side on every request.

## Bot distribution and commercial access
Support these commercial access models:
1. Subscription to use the hosted RED PLANET bot on a managed account.
2. Licensed bot access for a customer's own supported broker account, subject to compatible deployment and license checks.
3. Team/enterprise seats with assigned accounts, roles and usage limits.

Required backend domains: plans, entitlements, subscriptions, invoices/payments, license keys or signed entitlements, account bindings, device/session limits, renewals/cancellations, usage metering, support status and immutable audit events. Billing state alone must never grant broker permissions. Payment webhooks must be signature-verified, idempotent and reconciled.

## Python service bridge
Expose a private, authenticated, versioned read-only API first:
- /health (liveness only; no secrets)
- /v1/telemetry (schema version, generated_at, account binding, engine status, pipeline stages)
- /v1/account (mode, broker/server identity, balances and margin)
- /v1/positions and /v1/history
- /v1/risk (limits, current drawdown, halt state/reason)
- /v1/events (decisions, order lifecycle, reconciliation)

Validate payload schema, account ownership, timestamp freshness, monotonic event sequence, and mode. Reject stale, malformed, replayed or cross-account data. Website server calls Python over authenticated private transport. Dashboard is read-only; execution commands are out-of-scope until separate authorization, idempotency, approval and failure-injection tests pass.

## Broker adapters
Use a common internal interface for market data, account metadata, positions, order/contract proposal, submit, cancel/close and reconciliation, but keep each broker's semantics in a separate adapter. Never assume all brokers use MT5 order types, lot sizing, symbols, stop rules or execution lifecycle.

## n8n and automation
Use n8n for heartbeat and offline alerts, daily risk/performance summaries, deployment notifications, incident ticketing, approved account onboarding, billing lifecycle events and staff notifications. Do not use it for tick-level signals, strategy calculation, risk approval or broker order execution. Workflows must use scoped credentials, webhook signature validation, idempotency keys, retry/backoff, dead-letter handling, approval gates and audit logs.

## AI and self-healing boundaries
AI tools (OpenAI/ChatGPT, Gemini and Claude where configured and licensed) are providers behind a server-side model gateway. Build provider adapters, model registry, per-department assistants, retrieval with source citations, evaluations, rate/cost limits, access control and audit logs. No provider API key belongs in browser code.
Self-healing means safe diagnosis and bounded recovery: detect health failures, collect redacted diagnostics, restart only approved stateless workers, retry idempotent jobs, roll back a failed preview deployment where authorized, open an incident and notify an owner. It must not edit production code, alter database schemas, deploy to production, change trading risk, or resume a halted bot without a human-approved change and auditable tests.

## Release phases
1. Read-only Python telemetry bridge, authenticated Mission Control, health/freshness tests.
2. Demo broker adapter, account isolation, monitoring, execution simulation and soak tests.
3. Bot subscriptions/licensing and payment sandbox, webhook verification, entitlement tests.
4. Live-mode controls and broker execution only after legal/provider checks, independent risk review and explicit release approval.
