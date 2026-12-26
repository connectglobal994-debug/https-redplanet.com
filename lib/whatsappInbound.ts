import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

type Env = Readonly<Record<string, string | undefined>>;
type Admin = <T>(path: string, init?: RequestInit) => Promise<T>;
type PendingRun = {
  id: string;
  workflow_id: string;
  requested_by: string;
  trigger_payload: Record<string, unknown>;
};
type Config = { reviewer: string; phone: string; secret: string };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_BODY = 3 * 1024 * 1024;
const headers = { 'Cache-Control': 'private, no-store', 'Content-Type': 'text/plain; charset=utf-8', 'X-Content-Type-Options': 'nosniff' };
const response = (status: number, body = '') => new Response(body, { status, headers });
const isObject = (item: unknown): item is Record<string, unknown> =>
  typeof item === 'object' && item !== null && !Array.isArray(item);

function equal(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

// Meta verifies the subscription before traffic is enabled. No database access needed.
export function whatsAppChallenge(url: string, env: Env = process.env) {
  const expected = env.WHATSAPP_VERIFY_TOKEN;
  if (!expected?.trim() || expected === env.WHATSAPP_APP_SECRET) return response(503);
  const params = new URL(url).searchParams;
  const token = params.get('hub.verify_token');
  const challenge = params.get('hub.challenge');
  if (params.get('hub.mode') !== 'subscribe' || !token || !equal(token, expected)
    || !challenge || !/^\d{1,64}$/.test(challenge)) return response(403);
  return response(200, challenge);
}

function inboundConfig(env: Env): Config | null {
  const reviewer = env.WHATSAPP_REVIEWER_USER_ID?.toLowerCase();
  const phone = env.WHATSAPP_PHONE_NUMBER_ID;
  const secret = env.WHATSAPP_APP_SECRET;
  if (env.RP_WHATSAPP_INBOUND_ENABLED !== 'true' || !reviewer || !UUID.test(reviewer)
    || !phone || !/^\d{1,32}$/.test(phone) || !secret?.trim() || !env.WHATSAPP_VERIFY_TOKEN?.trim()
    || env.WHATSAPP_VERIFY_TOKEN === secret) return null;
  return { reviewer, phone, secret };
}

export function whatsAppInboundConfigured(env: Env = process.env) {
  return inboundConfig(env) !== null;
}

async function readBody(request: Request) {
  if (Number(request.headers.get('content-length')) > MAX_BODY) return null;
  const reader = request.body?.getReader();
  if (!reader) return Buffer.alloc(0);
  const chunks: Uint8Array[] = [];
  let length = 0;
  for (;;) {
    const chunk = await reader.read();
    if (chunk.done) break;
    length += chunk.value.byteLength;
    if (length > MAX_BODY) {
      await reader.cancel();
      return null;
    }
    chunks.push(chunk.value);
  }
  return Buffer.concat(chunks, length);
}

// Keep only the text required for triage. Drop contact metadata, attachments, links and
// typical contact details. Free text remains untrusted and can still contain personal data.
function reviewText(raw: string): string {
  if (raw.length > 8192 || /(?:-----BEGIN |sb_secret_|sk-(?:proj-)?[a-z\d_-]{12,}|\b(?:pass(?:word|code)|pin|otp|bearer|token|secret|api[ _-]?key)\b)/i.test(raw))
    return '[Urgent human review in WhatsApp. Message withheld.]';
  const text = Buffer.from(raw, 'utf8').toString('utf8')
    .replaceAll('\u0000', '').replace(/https?:\/\/\S+/gi, '[link]')
    .replace(/\S+/g, word => word.includes('@') ? '[email]' : word).replace(/\+?\d(?:[ \-().]*\d){6,}/g, '[number]')
    .trim();
  return text.length <= 2000 ? text : text.slice(0, 1999).replace(/[\uD800-\uDBFF]$/, '') + '…';
}

// Stable per business number and message across retries and key rotations. The UUID
// primary key is the unique constraint used by the insert below.
function messageRunId(phone: string, messageId: string) {
  const bytes = createHash('sha256').update(JSON.stringify(['rp-whatsapp-v1', phone, messageId])).digest();
  bytes[6] = (bytes[6]! & 0x0f) | 0x80;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = bytes.toString('hex', 0, 16);
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
}

function textMessages(payload: unknown, phone: string, now: number) {
  const messages = new Map<string, string>();
  if (!isObject(payload) || payload.object !== 'whatsapp_business_account' || !Array.isArray(payload.entry)) return messages;
  for (const entry of payload.entry) {
    if (!isObject(entry) || !Array.isArray(entry.changes)) continue;
    for (const change of entry.changes) {
      if (!isObject(change) || change.field !== 'messages' || !isObject(change.value)) continue;
      const value = change.value;
      if (value.messaging_product !== 'whatsapp' || !isObject(value.metadata) || value.metadata.phone_number_id !== phone
        || !Array.isArray(value.messages)) continue;
      for (const event of value.messages) {
        if (!isObject(event) || event.type !== 'text' || !isObject(event.text) || typeof event.text.body !== 'string'
          || typeof event.id !== 'string' || !event.id.trim() || event.id.length > 512
          || typeof event.timestamp !== 'string' || !/^\d{10}$/.test(event.timestamp)) continue;
        // Meta may retry for seven days. Permit five minutes of clock skew.
        const age = now - Number(event.timestamp) * 1000;
        if (age < -300_000 || age > 7 * 86_400_000 + 300_000) continue;
        const id = messageRunId(phone, event.id);
        const message = reviewText(event.text.body);
        if (message && !messages.has(id)) messages.set(id, message);
      }
    }
  }
  return messages;
}

async function reviewerAllowed(admin: Admin, reviewer: string) {
  const roles = await admin<{role: string}[]>('user_roles?user_id=eq.' + reviewer +
    '&role=in.(administrator,platform_owner)&select=role&limit=1', { signal: AbortSignal.timeout(4000) });
  return roles.some(row => row.role === 'administrator' || row.role === 'platform_owner');
}

// Authenticated users can insert their own pending runs via RLS. Bind a server-generated
// receipt to the exact run and text, and never forward the receipt to n8n. The signed
// callback replaces the temporary result after the approval has been claimed.
function receipt(config: Config, run: PendingRun) {
  return createHmac('sha256', config.secret).update('red-planet:whatsapp:pending:v1\n')
    .update(JSON.stringify([config.phone, run.id, run.workflow_id, run.requested_by,
      run.trigger_payload.source, run.trigger_payload.message])).digest('hex');
}

export async function verifiedWhatsAppRun(admin: Admin, run: PendingRun, env: Env = process.env) {
  const config = inboundConfig(env);
  const payload = run.trigger_payload;
  if (!config || !UUID.test(run.id) || !UUID.test(run.workflow_id) || run.requested_by !== config.reviewer
    || !isObject(payload) || Object.keys(payload).length !== 2 || payload.source !== 'whatsapp_cloud_api'
    || typeof payload.message !== 'string' || !payload.message.trim() || payload.message.length > 2000) return false;
  const rows = await admin<{result: {whatsappReceipt?: unknown}}[]>('rp_automation_runs?id=eq.' + run.id +
    '&status=eq.awaiting_approval&select=result&limit=1', { signal: AbortSignal.timeout(4000) });
  const proof = rows[0]?.result?.whatsappReceipt;
  return typeof proof === 'string' && equal(proof, receipt(config, run)) && await reviewerAllowed(admin, config.reviewer);
}

// The route supplies the same release and provider readiness gate used by manual runs.
// Only a successful database insert or a duplicate is acknowledged for a valid inquiry.
export async function receiveWhatsApp(request: Request, admin: Admin, ready: boolean, env: Env = process.env) {
  const config = inboundConfig(env);
  if (!config || !ready) return response(503);
  const signature = request.headers.get('x-hub-signature-256');
  if (!signature || !/^sha256=[a-f0-9]{64}$/.test(signature)) return response(401);
  let events: Map<string, string>;
  try {
    const raw = await readBody(request);
    if (!raw) return response(413);
    const expected = 'sha256=' + createHmac('sha256', config.secret).update(raw).digest('hex');
    if (!equal(signature, expected)) return response(401);
    events = textMessages(JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(raw)), config.phone, Date.now());
  } catch {
    return response(400);
  }
  if (!events.size) return response(200);
  try {
    const [reviewer, workflows] = await Promise.all([
      reviewerAllowed(admin, config.reviewer),
      admin<{id: string}[]>('rp_automation_workflows?workflow_key=eq.whatsapp_inquiry_triage' +
        '&integration_key=eq.whatsapp_cloud_api&requires_approval=eq.true&status=eq.enabled&enabled=eq.true&select=id&limit=2',
      { signal: AbortSignal.timeout(4000) }),
    ]);
    const workflow = workflows[0];
    if (!reviewer || workflows.length !== 1 || !workflow || !UUID.test(workflow.id)) return response(503);
    const rows = Array.from(events, ([id, message]) => {
      const run = {
        id, workflow_id: workflow.id, requested_by: config.reviewer,
        trigger_payload: { source: 'whatsapp_cloud_api', message },
        status: 'awaiting_approval',
      };
      return { ...run, result: { whatsappReceipt: receipt(config, run) } };
    });
    await admin('rp_automation_runs?on_conflict=id', {
      method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
      body: JSON.stringify(rows), signal: AbortSignal.timeout(6000),
    });
    return response(200);
  } catch {
    // Supabase errors may include customer content. Never reflect those details.
    return response(503);
  }
}
