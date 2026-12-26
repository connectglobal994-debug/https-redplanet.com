import { createHmac, timingSafeEqual } from 'node:crypto';

export type RedPlanetN8nPayload = {
  event: 'automation.approved_run';
  runId: string;
  workflowId: string;
  workflowKey: string;
  workflowName: string;
  requestedBy: string;
  triggerPayload: Record<string, unknown>;
  actionConfig: Record<string, unknown>;
  approvalRequired: true;
  callbackPath: '/api/integrations/n8n/callback';
  sentAt: string;
};

function getN8nConfig() {
  const webhookUrl = process.env.N8N_WEBHOOK_URL?.trim();
  const secret = process.env.N8N_SHARED_SECRET;
  if (!webhookUrl || !secret || secret.length < 32 || secret.trim() !== secret) return null;
  try {
    const parsed = new URL(webhookUrl);
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.hash) return null;
  } catch {
    return null;
  }
  return { webhookUrl, secret };
}

export function isN8nConfigured() {
  return getN8nConfig() !== null;
}

function signature(secret: string, timestamp: string, rawBody: string) {
  return createHmac('sha256', secret).update(timestamp + '.' + rawBody).digest('hex');
}

export async function dispatchN8nAutomation(payload: RedPlanetN8nPayload) {
  const config = getN8nConfig();
  if (!config) throw new Error('n8n is not configured. Add N8N_WEBHOOK_URL and N8N_SHARED_SECRET as server-only environment variables.');

  const rawBody = JSON.stringify(payload);
  const timestamp = String(Date.now());
  const signed = signature(config.secret, timestamp, rawBody);
  const response = await fetch(config.webhookUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Red-Planet-Timestamp': timestamp,
      'X-Red-Planet-Signature': 'sha256=' + signed,
    },
    body: rawBody,
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
  });
  const responseText = await response.text();
  if (!response.ok) {
    throw new Error('n8n webhook rejected the run (' + response.status + ').');
  }
  let data: Record<string, unknown> = {};
  try {
    const parsed = JSON.parse(responseText);
    if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
      data = parsed as Record<string, unknown>;
    }
  } catch {
    // Some n8n webhooks return an empty 200/202 response.
  }
  return {
    executionId: typeof data.executionId === 'string' ? data.executionId
      : typeof data.execution_id === 'string' ? data.execution_id
      : typeof data.id === 'string' ? data.id : null,
  };
}

export function verifyN8nCallback(rawBody: string, timestamp: string | null, suppliedSignature: string | null) {
  const config = getN8nConfig();
  if (!config || !timestamp || !suppliedSignature) return false;
  if (!/^\d{13}$/.test(timestamp)) return false;
  const age = Math.abs(Date.now() - Number(timestamp));
  if (!Number.isFinite(age) || age > 5 * 60 * 1000) return false;
  const expected = Buffer.from('sha256=' + signature(config.secret, timestamp, rawBody));
  const actual = Buffer.from(suppliedSignature);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
