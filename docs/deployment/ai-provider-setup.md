# RED PLANET AI provider setup

This guide configures live model access for the RED PLANET AI workspace. It does not enable billing, grant account roles, or change Production.

## Provider account setup

Create keys from the providers' official consoles. Use a separate project/key for RED PLANET so usage can be isolated and monitored.

| Provider | Key creation page | Vercel variable |
| --- | --- | --- |
| OpenAI | https://platform.openai.com/api-keys | `OPENAI_API_KEY` |
| Anthropic Claude | https://console.anthropic.com/settings/keys | `ANTHROPIC_API_KEY` |
| Google Gemini | https://aistudio.google.com/app/apikey | `GEMINI_API_KEY` |
| Alibaba Cloud Model Studio / Qwen | https://bailian.console.alibabacloud.com/ | `DASHSCOPE_API_KEY` and `DASHSCOPE_BASE_URL` |
| DeepSeek | https://platform.deepseek.com/api_keys | `DEEPSEEK_API_KEY` |

For OpenAI, select the RED PLANET API project, create a project API key and set project usage limits before enabling calls. A ChatGPT subscription does not include API usage billing.

For Alibaba, create an API key in the Singapore Model Studio region and copy the matching Singapore OpenAI-compatible base URL. A pay-as-you-go key can use `https://dashscope-intl.aliyuncs.com/compatible-mode/v1`; a workspace-dedicated URL is also supported. Token Plan and Coding Plan keys must use their plan-specific endpoint. Do not pair a key from one region or plan with a different region or plan endpoint.

For DeepSeek, create a platform key and ensure the account has API balance. The model is `deepseek-flash`; the API base URL is fixed by the server integration.

For Claude, the current model ID is `claude-sonnet-5`. For Qwen it is `qwen4-max`; for DeepSeek it is `deepseek-flash`.

## Provider secrets

Add one or more provider keys to the Vercel project **redplanet-preview** as encrypted/sensitive environment variables, scoped to Preview and the branch:

`feat/red-planet-careers-experience`

| Environment variable | Purpose |
| --- | --- |
| `OPENAI_API_KEY` | OpenAI Responses API |
| `ANTHROPIC_API_KEY` | Anthropic Messages API |
| `GEMINI_API_KEY` | Google Gemini API |
| `DASHSCOPE_API_KEY` | Alibaba Cloud Model Studio / Qwen |
| `DASHSCOPE_BASE_URL` | Qwen endpoint ending in `/compatible-mode/v1`. For Singapore pay-as-you-go use `https://dashscope-intl.aliyuncs.com/compatible-mode/v1`, or use the workspace-specific endpoint displayed in Model Studio. Match the endpoint to the key's region and plan. |
| `DEEPSEEK_API_KEY` | DeepSeek Chat Completions API |

Optional model selectors:

| Environment variable | Default used by the current server route |
| --- | --- |
| `OPENAI_MODEL` | `gpt-6.2-sol` |
| `ANTHROPIC_MODEL` | `claude-sonnet-5` |
| `GEMINI_MODEL` | `gemini-3.8-flash` |
| `DASHSCOPE_MODEL` | `qwen4-max` |
| `DEEPSEEK_MODEL` | `deepseek-flash` |

Use provider-issued keys only. Do not commit key values, paste them into GitHub, expose them in browser JavaScript, or prefix them with `NEXT_PUBLIC_`. Do not copy a Production key into Preview unless the provider owner has explicitly approved that use.

After saving a Preview variable, redeploy the Preview branch so the server runtime receives it. The signed-in `GET /api/chat/status` endpoint reports provider availability as boolean flags and model labels; it must never return the secret values.

## Chat behavior

- Reference mode retrieves approved RED PLANET training material and does not call a paid model.
- Model mode streams text deltas to the chat feed from the configured provider. The server persists the completed response to the authenticated user's conversation.
- Provider order in Auto mode is OpenAI, Anthropic, Gemini, Qwen, then DeepSeek. A provider is selected only when its server-side key is configured; Qwen also requires a valid HTTPS DashScope base URL from the same Alibaba region and plan as its key.
- Gemini model streaming uses Google's Interactions REST endpoint (`/v1beta/interactions`) and consumes text from `step.delta` events.
- Qwen and DeepSeek use their OpenAI-compatible Chat Completions streaming endpoints. They remain behind the same authenticated subscription and quota checks as the other providers.
- Qwen workspace endpoints are restricted to Alibaba Cloud Model Studio hostnames and the `/compatible-mode/v1` path. DeepSeek uses the fixed official API host.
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

As of 12 December 2026, Vercel has a sensitive `GEMINI_API_KEY` configured for the `feat/red-planet-careers-experience` Preview branch and for the Production environment. The following Preview entries were absent at the time of review: `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `DASHSCOPE_API_KEY`, `DASHSCOPE_BASE_URL`, and `DEEPSEEK_API_KEY`. The public account runtime configuration endpoint does return an HTTP 200 response with the Supabase URL and public key configured, but no signed-in browser session was supplied to this audit. Gemini is configured by environment-variable presence, but a successful signed-in model call has not yet been verified. OpenAI, Qwen, DeepSeek and optional Claude Preview calls remain pending until their keys are configured. A dedicated QA session with active AI Chat entitlement is required for end-to-end testing. Production deployment remains separately gated. Add API keys only as encrypted Preview environment variables; never place values in this guide or in source control.

Production remains separate and unchanged.
