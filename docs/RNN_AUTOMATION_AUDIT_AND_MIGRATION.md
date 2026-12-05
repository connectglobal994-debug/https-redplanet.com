# RNN legacy automation audit and migration plan

Audit date: 2026-12-05

Legacy source repository: https://github.com/redplanetsystem/redplanet.com

## What the legacy README describes

The README describes a target autonomous news and broadcasting engine, market tickers, AI, and a syndication engine for social publishing and video distribution. It also lists a development roadmap in which the news fetcher and market aggregator are Phase 6 work.

Those README statements describe the intended product direction. They are not proof that the features were implemented.

## What the checked source tree actually contains

The recursive GitHub tree contains 80 entries. The automation-related implementation is limited to two scripts:

### `scripts/automation/news-fetcher.py`

- Requests NASA's Astronomy Picture of the Day endpoint with `count=5`.
- Maps each returned item into a title, explanation, category and current timestamp.
- Prints `Published N news items`.
- Does not insert records into a database, call a CMS API, publish to any social platform, persist source URLs, schedule itself, or maintain a publication queue.
- The script calls the result "Mars news", although the endpoint is a NASA APOD feed rather than a general Mars or breaking-news feed.

### `scripts/automation/market-aggregator.py`

- Calls Alpha Vantage's `GLOBAL_QUOTE` function for TSLA, AAPL, MSFT and NVDA.
- Includes a Forex exchange-rate helper, but the `main()` function does not call it.
- Prints the returned data.
- Does not persist market data, expose a production API, schedule itself, or create a performance/alert workflow.

## Social publishing and provenance

The checked tree has no implemented Instagram, YouTube, WhatsApp or Telegram publishing pipeline, no post approval queue and no scheduled syndication worker. A "Syndication Engine" is described in the README, but no corresponding posting implementation was found in the source tree.

Both automation scripts first appear in commit `705d346a6e` (July 25, 2026), authored by the repository account `redplanetsite001` / `redplanetsystem`. This identifies the GitHub account recorded on the source commit, not a verified individual identity.

## What Red Planet is carrying forward

The current Red Planet implementation now has nine persisted workflow definitions in `rp_automation_workflows`:

1. Daily news digest
2. New music upload alert
3. Instagram content planner
4. Approved Instagram publishing
5. WhatsApp inquiry triage
6. Read-only trading and risk monitor
7. Platform health and safe recovery
8. Cross-platform performance signals
9. Knowledge and catalogue refresh

The definitions are approval-gated and currently disabled with `needs_setup`. The n8n bridge is server-side, timestamp-signed, and has a signed callback for execution results. It cannot run until the n8n webhook URL and shared secret are configured.

## Migration plan

- Replace console-only NASA fetching with source-attributed ingestion: source URL, provider, fetched time, event time, publication time, category, rights metadata and duplicate detection.
- Keep unverified material as research leads; do not turn summaries or allegations into published facts.
- Persist drafts to the editorial queue and require an authorized human to approve public posts.
- Use official Meta, WhatsApp Business, YouTube and Telegram APIs with account-level authorization; do not use anti-detect browser automation or bypass platform controls.
- Persist execution IDs, retry outcomes, rate-limit responses, approvals and error details in the workflow run ledger.
- Keep market aggregation read-only. Market data alerts must not place, close or modify broker positions.
- Restrict automatic recovery to safe checks and bounded retries. Deployment, code changes, role grants and production configuration changes remain human-approved operations.

## Current activation blockers

- n8n instance URL and a unique shared webhook secret
- Authorized Meta/Instagram Business connection for the WIN channel
- Authorized WhatsApp Business Cloud API connection
- Approved YouTube channel and API authorization for video publishing
- Provider credentials and quotas for live Claude/Gemini responses
- A real signed-in small-file Music upload smoke test

No public social posts, WhatsApp messages, broker orders or production code deployments are triggered by these definitions.
