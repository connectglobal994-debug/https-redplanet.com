# Approved WhatsApp inquiry triage

[Import the inactive n8n workflow](../../integrations/n8n/whatsapp-inquiry-triage.json) into the Red Planet development workspace. This workflow classifies an approved inquiry for a person to review. Its only HTTP request returns a signed result to Red Planet. It has no WhatsApp send action, messaging credential or generative model.

## Setup

1. In n8n, use **Import from File**. Confirm that your installation supports the Crypto v2 node, the JavaScript Code node with the built-in `crypto` module, and binary webhook bodies. Keep raw body enabled. The workflow disables saving success, error and manual execution data. Restrict editor and log access because approved incoming text enters this system.
2. Create a private **Crypto** credential with the same HMAC secret as the website's server-only `N8N_SHARED_SECRET`. Use a random value of at least 32 characters in a separate credential per environment. Select it for **Calculate dispatch signature** and **Sign classification**. Keep secrets out of workflow JSON and test payloads.
3. In **Store result on Red Planet**, replace `https://red-planet-callback.invalid` with the fixed HTTPS origin of the corresponding Red Planet deployment. Keep the path `/api/integrations/n8n/callback`, raw JSON and redirects disabled. Confirm that the deployment accepts the signed server request and returns JSON, without a sign-in redirect. Never use a callback host supplied by an incoming event.
4. In the isolated development environment, point the website's `N8N_WEBHOOK_URL` at this workflow's test URL while **Listen for test event** is active. This URL accepts only `whatsapp_inquiry_triage`. Keep any existing multi-workflow gateway intact and route this key to this workflow with original signed bytes and headers. The Meta webhook belongs on the website. It must never point directly to this approval receiver.
5. Complete the website's WhatsApp provider configuration and administrator preflight. For a development trial, allowlist only `whatsapp_inquiry_triage` in `N8N_APPROVED_WORKFLOW_KEYS`, turn on `RP_AUTOMATION_EXECUTION_ENABLED` in that isolated environment and enable the workflow there. Request and approve a dashboard run. Confirm the stored result has `synthetic: true`, `queue: "sales"`, `requiresHumanReview: true` and `outboundSent: false`. A local rehearsal alone cannot verify this path.
6. Use an authorized WhatsApp test account and fictional text to verify the website's incoming queue and approval flow. Check that the returned classification has `synthetic: false` and no message text or phone number. Repeat deliveries should leave a single final run. For continuous use, publish the workflow in the intended n8n environment and use its production webhook URL with the corresponding website environment. Do not mix development and production credentials.

## Behavior and recovery

- The website supplies a signed `automation.approved_run` event. The exact dashboard source uses a built-in synthetic inquiry. The exact `whatsapp_cloud_api` source requires a single additional field, `message`, containing 1–2,000 characters. The receiver ignores action configuration and never treats inquiry text as instructions.
- English and Swahili keyword rules suggest human escalation, support, sales or general review. The classification always needs human review. The website run ID maps to a stable integration ID, `wa:<runId>`, for replay handling.
- Both directions use timestamped HMAC-SHA256 over `timestamp.rawBody`. Clock skew beyond five minutes, altered bodies, unapproved messages and unexpected workflow keys stop processing. The webhook acknowledges delivery only after the website confirms the matching result. On timeout, reconcile the original run ID before requesting a new one.
- To pause, disable this workflow on the website and unpublish its n8n receiver. Check in-flight executions separately.

Run `node --experimental-strip-types --test tests/n8n-integration-whatsapp.test.mjs` to exercise the exported Code scripts with mocked n8n built-ins and the site's actual signing routines. A real n8n import and provider round trip remain separate acceptance steps.

[Webhook settings](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.webhook/) · [Crypto credentials](https://docs.n8n.io/integrations/builtin/credentials/crypto/) · [Binary data in Code nodes](https://docs.n8n.io/code/cookbook/code-node/get-binary-data-buffer/)
