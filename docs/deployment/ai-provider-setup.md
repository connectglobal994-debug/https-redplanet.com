# RED PLANET AI provider setup

This guide records the provider configuration and release prerequisites for the RED PLANET AI workspace. Environment-variable presence does not prove that a provider key is valid, funded, or successfully called. The provider implementation is on the engineering branch; Production application rollout remains separately gated.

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

For Claude, the current model ID is `claude-sonnet-5-5`. For Qwen it is `qwen4-max`; for DeepSeek it is `deepseek-flash`.

## Provider secrets

The Vercel project is **redplanet-preview**. Provider keys must be stored as encrypted/sensitive environment variables. The verified environment inventory on 13 December 2026 is:

| Environment variable | Preview: `feat/red-planet-careers-experience` | Production |
| --- | --- | --- |
| `OPENAI_API_KEY` | Present | Present |
| `ANTHROPIC_API_KEY` | Present | Present |
| `GEMINI_API_KEY` | Present | Present |
| `DEEPSEEK_API_KEY` | Present | Present |
| `DASHSCOPE_API_KEY` | Not configured yet | Not configured yet |
| `DASHSCOPE_BASE_URL` | Not configured yet | Not configured yet |

This table records variable names and scopes only. Secret values were not retrieved or copied into source control, and key validity, provider billing/balance and successful API calls have not yet been verified. Qwen is intentionally deferred until its key and matching endpoint are supplied.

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
| `ANTHROPIC_MODEL` | `claude-sonnet-5-5` |
| `GEMINI_MODEL` | `gemini-3.8-flash` |
| `DASHSCOPE_MODEL` | `qwen4-max` |
| `DEEPSEEK_MODEL` | `deepseek-flash` |

Use provider-issued keys only. Do not commit key values, paste them into GitHub, expose them in browser JavaScript, or prefix them with `NEXT_PUBLIC_`. Do not retrieve or display a decrypted value during routine environment audits.

After saving or changing a Preview variable, redeploy the Preview branch so the server runtime receives it. The signed-in `GET /api/chat/status` endpoint reports provider availability as boolean flags and model labels; it must never return secret values.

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

1. Sign in with a dedicated QA member account on the Preview deployment.
2. Open `/api/chat/status` while signed in and confirm the intended providers report `configured: true`.
3. Open `/ai`, select Model mode and choose a configured provider.
4. Send a short text prompt. Confirm text streams, the final answer is saved in conversation history, and the provider/source metadata is shown.
5. Repeat in a new conversation. Test an image/PDF only with OpenAI configured.
6. Confirm the same account's usage limit is enforced and an account without an active AI Chat entitlement cannot use live model mode.
7. Record provider-specific results without copying API keys into logs, screenshots or issue comments.

## Current verified release status — 13 December 2026

- The four Vercel provider variables listed above are present in both Production and the Preview branch `feat/red-planet-careers-experience`. A fresh Preview deployment of engineering commit `06d6a33fd3af09e7d99ce52d578146339537f02d` reached `READY` at `https://redplanet-preview-6g3xoln7r-connectglobal994-debug.vercel.app` after the variables were added.
- The deployment being READY confirms the build completed; it does not verify that the provider credentials work. A signed-in browser/API test is still required. The status endpoint intentionally requires authentication and only reports configuration booleans.
- Qwen remains unconfigured and is deferred.
- Production currently runs the separate `nextjs-portal-migration` release branch, not the newer provider implementation from the stacked AI/Music/Careers engineering PRs. Environment variables alone do not deploy provider code.
- The AI Chat entitlement migration creates `rp_product_subscriptions` on Development, but this table is not yet present in Production. Consequently, the live-model entitlement gate must remain fail-closed until the Production schema is reconciled, backed up, tested and released through the approved deployment process.
- No secret values belong in this guide or source control. Do not represent environment-variable presence as a successful provider call.

## AI Teacher is a separate Supabase runtime

The Vercel Next.js AI Chat route and the Supabase `ai-teacher` Edge Function have separate environment-variable stores.

- The Vercel values in the provider table above configure the Next.js route only. They are not automatically available inside Supabase Edge Functions.
- The Production Supabase project has `ai-teacher` ACTIVE at version 5 with JWT verification enabled. The Development project has version 12, also with JWT verification enabled.
- The function source reads `OPENAI_API_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `SUPABASE_ANON_KEY` or `SUPABASE_PUBLISHABLE_KEY` from Supabase Edge Function secrets. Add or confirm these independently under the correct Supabase project's Edge Function secrets. Never paste them into GitHub or this guide.
- The Supabase tooling used for this audit does not expose Edge Function secret-presence metadata. The existence or validity of the Production and Development OpenAI function secrets is therefore not verified.
- Development version 12 additionally reads and writes `rp_ai_teacher_interactions` and retrieves published `rp_ai_knowledge`. The learning-history table is created by `20261209001700_ai_teacher_learning_history.sql`; that table is absent in Production. Do not deploy version 12 to Production until its migration has been reviewed and applied through the controlled database release.
- Production currently has 5 `rp_training_materials` rows and the older version 5 function reads those materials. The Production function is active, but no `ai-teacher` invocation was found in the current Supabase function-log window. This is not evidence of a successful authenticated model request.

A Vercel provider key is not a substitute for the Supabase Edge Function secret. Test the Edge Function only with a signed-in QA member after confirming the Supabase secrets, quota control and required schema are ready.

## Production branch behavior — 13 December 2026

The Vercel Production variables are now present, but the currently deployed application is still built from `nextjs-portal-migration` commit `2a9677d153d33d9e43574c98fc673a6df1186687`.

- The current Production `GET /api/chat/status` exposes only Anthropic and Gemini. The deployed `POST /api/chat` reads `ANTHROPIC_API_KEY` and `GEMINI_API_KEY`; it does not read `OPENAI_API_KEY` or `DEEPSEEK_API_KEY`. Those two newly added Vercel variables are not used by the current Production chat route.
- The current Production chat route requires a signed-in user and calls `rp_ai_consume_quota` before it sends a request to an external model. The Production quota function enforces a maximum of 12 requests per user per minute and 150 per user per day, raising an error when a limit is reached.
- The current Production route does not check a separate `ai_chat` subscription. The newer PR #51 route adds this entitlement gate, but Production needs `rp_product_subscriptions` before that route can be released safely.
- The old Production route uses non-streaming model responses and its Claude model default is `claude-sonnet-5-5-5`; the newer PR #51 provider implementation uses the updated provider selection and model configuration documented above.
- Do not treat the new Production environment variables as proof that all four providers are active. The current live code path supports only Anthropic and Gemini. OpenAI and DeepSeek support is present in the newer engineering branch, not the currently deployed Production source.


