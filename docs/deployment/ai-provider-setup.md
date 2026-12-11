# RED PLANET AI provider setup

This guide configures live model access for the RED PLANET AI workspace. It does not enable billing, grant account roles, or change Production.

## Provider secrets

Add one or more provider keys to the Vercel project **redplanet-preview** as encrypted/sensitive environment variables, scoped to Preview and the branch:

`feat/red-planet-careers-experience`

| Environment variable | Purpose |
| --- | --- |
| `OPENAI_API_KEY` | OpenAI Responses API |
| `ANTHROPIC_API_KEY` | Anthropic Messages API |
| `GEMINI_API_KEY` | Google Gemini API |

Optional model selectors:

| Environment variable | Default used by the current server route |
| --- | --- |
| `OPENAI_MODEL` | `gpt-6.2-sol` |
| `ANTHROPIC_MODEL` | `claude-sonnet-5-5` |
| `GEMINI_MODEL` | `gemini-3.6-flash` |

Use provider-issued keys only. Do not commit key values, paste them into GitHub, expose them in browser JavaScript, or prefix them with `NEXT_PUBLIC_`. Do not copy a Production key into Preview unless the provider owner has explicitly approved that use.

After saving a Preview variable, redeploy the Preview branch so the server runtime receives it. The signed-in `GET /api/chat/status` endpoint reports provider availability as boolean flags and model labels; it must never return the secret values.

## Chat behavior

- Reference mode retrieves approved RED PLANET training material and does not call a paid model.
- Model mode streams text deltas to the chat feed from the configured provider. The server persists the completed response to the authenticated user's conversation.
- Provider order in Auto mode is OpenAI, Anthropic, then Gemini. A provider is selected only when its server-side key is configured.
- Gemini model streaming uses Google's Interactions REST endpoint (`/v1beta/interactions`) and consumes text from `step.delta` events.
- Image and PDF attachment analysis is restricted to the OpenAI Responses path in this release.
- Live model requests require an active `ai_chat` product subscription and a successful server-side quota check. Adding a provider key does not bypass either gate.
- API keys may incur provider charges. Confirm provider billing limits and monitoring before enabling a key.

## Acceptance checklist

1. Add one Preview-only key and redeploy the Preview branch.
2. Sign in with a dedicated QA member account.
3. Open `/api/chat/status` while signed in and confirm the intended provider reports `configured: true`.
4. Open `/ai`, select Model mode and choose that provider.
5. Send a short text prompt. Confirm text appears incrementally, the final answer is saved in conversation history, and the provider/source metadata is shown.
6. Repeat in a new conversation. Test an image/PDF only with OpenAI configured.
7. Confirm the same account's usage limit is enforced and an account without an active AI Chat entitlement cannot use live model mode.

## Current verified blocker

As of 10 December 2026, the Vercel project environment listing contains no `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, or `GEMINI_API_KEY` Preview variables. The public account runtime configuration endpoint does return an HTTP 200 response with the Supabase URL and public key configured, but no signed-in browser session was supplied to this audit. Live provider calls and authenticated conversation tests therefore remain pending until a provider key and a dedicated QA session are available.

Production remains separate and unchanged.
