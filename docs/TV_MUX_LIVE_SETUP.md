# RED PLANET TV — Mux Live Broadcast Setup

This branch adds the first provider-backed live-broadcast path using Mux Live Streams.

## Architecture

1. A RED PLANET administrator creates a published `tv_channels` record in `/admin/tv`.
2. The administrator provisions a Mux Live Stream through the server-side API.
3. Mux returns an RTMPS ingest endpoint, a stream key and a playback ID.
4. RED PLANET shows the RTMPS URL and stream key once. The stream key is not stored in Postgres, browser storage or logs.
5. The broadcaster enters the ingest URL and stream key into OBS Studio.
6. Mux sends signed lifecycle webhooks to `/api/webhooks/mux`.
7. The webhook handler verifies the `mux-signature` HMAC, checks the timestamp, stores safe event metadata and updates the provider stream status.
8. The public TV API exposes the HLS playback URL only when the stream status is `active`.
9. The TV page uses HLS.js in browsers without native HLS support and native HLS where available.

## Vercel Preview environment

Set these as encrypted/sensitive Preview environment variables on branch `feature/tv-mux-live-provider`:

- `MUX_TOKEN_ID`
- `MUX_TOKEN_SECRET`
- `MUX_WEBHOOK_SIGNING_SECRET`

Keep these provider secrets server-side. Never use `NEXT_PUBLIC_` for them.

The app uses test mode by default:

- `MUX_LIVE_TEST_MODE=true` (or omit the variable; test mode is the default).
- Do not set `MUX_LIVE_PRODUCTION_ENABLED` for the first test.

Mux test streams are watermarked, limited to five minutes, and their recorded asset is removed after 24 hours. They are intended for provider integration tests rather than a public programme.

## Configure the Mux webhook

`https://<branch-preview-host>/api/webhooks/mux`

Subscribe to these lifecycle events:

- `video.live_stream.connected`
- `video.live_stream.recording`
- `video.live_stream.active`
- `video.live_stream.disconnected`
- `video.live_stream.idle`
- `video.live_stream.disabled`
- `video.live_stream.deleted`
- `video.live_stream.warning`

Mux returns the webhook signing secret only once when the webhook is created. Store that value as `MUX_WEBHOOK_SIGNING_SECRET` in Vercel. Do not paste it into GitHub, source files or chat.

The webhook handler:
- validates HMAC-SHA256 using `mux-signature`;
- rejects timestamps more than five minutes from server time;
- does not store the raw payload because provider event payloads may include the stream key;
- records only the provider event ID, event type, stream ID and safe status metadata.

## Run the first test

1. Deploy this branch preview and sign in using an authorized RED PLANET administrator session.
2. Open `/admin/tv`.
3. Create a live channel, for example `rnn-live`.
4. Select **Provision Mux stream** (test mode is the default).
5. Copy the RTMPS server URL and one-time stream key from the page.
6. In OBS Studio, open **Settings → Stream**, select **Custom**, paste the server URL and stream key, apply the settings, then start streaming.
7. Confirm the provider webhook changes the stream status to `active`.
8. Open `/tv` in another browser/device and verify the HLS player receives the broadcast.
9. Stop the broadcast and verify the stream returns to `idle` after Mux's reconnect window.

## Production gate

A production stream is intentionally double-gated:
- Set `MUX_LIVE_TEST_MODE=false`.
- Set `MUX_LIVE_PRODUCTION_ENABLED=true`.
- Explicitly select production mode and confirm the charge/stream approval in the administrator page.

Do not enable those settings until the test stream, webhook, playback and monitoring have all passed.

## Data and rollback

- Migration: `20261204130000_tv_mux_live_provider.sql`.
- Tables: `rp_tv_live_streams`, `rp_tv_live_stream_events`.
- Both tables have RLS enabled; anon/authenticated have no direct table access; service-role access is server-side only.
- Stream keys are never persisted. If a key is lost, rotate/reset it in the Mux dashboard and update the broadcaster.
- Deleting the local `rp_tv_live_streams` row does not delete a Mux resource. Remove remote provider streams through Mux before dropping local records.