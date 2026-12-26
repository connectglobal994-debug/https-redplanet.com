# AI and demo trading upgrade — December 26, 2026

## Legacy source audit
The original portal source is `redplanetsystem/redplanet.com`, `app/api/chat/route.ts` (blob `ced3c168d4596df0b2e57e481e8b397e754453cc`) and `app/ai/page.tsx` (blob `3f24a7af84fdd3c05627e33076a968269a00d0f0`). The old assistant routed to Anthropic Claude and Google Gemini, then returned fixed keyword-triggered canned text. It placed user messages right and assistant messages left. There is no verified separate RNN-specific model or math service in that source, and the exact separate RNN TV deployment remains unidentified. Do not restore fake operational claims, the unauthenticated chat endpoint, automatic provider fallback or obsolete model identifiers from the old implementation.

The current code retains its direct-answer behavior and explicit configured provider routing, with account authorization and quota reservation. It adds bounded deterministic arithmetic, percentage and linear equation solving (no paid model calls) and source-based Academy references. General model answers still require an approved provider configuration and usage backend. No actual provider call or mailbox verification is implied by unit tests. The desktop chat rail is left; messages are right for the user and left for the assistant. On mobile, navigation collapses; conversations remain account-scoped and pins are device-scoped. Projects link to `/research`.

## Trading
The paper trade lab calculates a hypothetical USD-quoted trade for user-entered entry, stop, target, direction, units and estimated costs. No broker lots/margin calculation, market data, positions, or external orders. The practice journal is intentionally session-only and clearly labelled. The existing demo risk preferences are account-scoped; they do not enable the bot. The actual Python bridge still needs authenticated read-only telemetry, secure deployment and stale/sequence validation before an end-to-end check against the real engine.

## Release gates
- Build, lint, typecheck, unit tests and anonymous route checks.
- Verify signed-in account chat persistence, math responses, provider access and trading preference save with an authorized test account.
- Review production schema alignment, production administrator assignment and email deliverability before changing the canonical domain assignment.
- Leave Stripe in its existing verification/test state and live trading disabled.
