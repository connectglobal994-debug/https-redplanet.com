// Server-only. Admin handlers authorize the caller before invoking these methods.
// The Composio project, user, auth configs and Notion destination are operator settings.
// A hosted link is only the start of consent. Every status check re-queries Composio.
import { env } from 'node:process';

export const COMPOSIO_TOOLKITS = ['notion', 'gmail', 'whatsapp'] as const;
export type ComposioToolkit = typeof COMPOSIO_TOOLKITS[number];
export type ComposioStatus = {
  toolkit: ComposioToolkit;
  configured: boolean;
  connected: boolean;
  status: 'needs_setup' | 'disconnected' | 'connected' | 'ambiguous' | 'unavailable';
  missing: string[];
};

export function isComposioToolkit(value: unknown): value is ComposioToolkit {
  return COMPOSIO_TOOLKITS.some(toolkit => toolkit === value);
}

type Settings = { toolkit: ComposioToolkit; apiKey: string; userId: string; authConfig: string; pinnedId: string };
type ObjectData = Record<string, unknown>;
const record = (v: unknown): v is ObjectData => !!v && typeof v === 'object' && !Array.isArray(v);
const api = 'https://backend.composio.dev/api/v3.1';
const connectionId = /^ca_[a-zA-Z0-9_-]+$/;

function settings(toolkit: ComposioToolkit): { missing: string[]; config: Settings | null } {
  if (!isComposioToolkit(toolkit)) throw new Error('Unsupported Composio toolkit.');
  const prefix = 'COMPOSIO_' + toolkit.toUpperCase();
  const apiKey = env.COMPOSIO_API_KEY?.trim() ?? '';
  const userId = env.COMPOSIO_WORKSPACE_USER_ID?.trim() ?? '';
  const authConfig = env[prefix + '_AUTH_CONFIG_ID']?.trim() ?? '';
  const pinnedId = env[prefix + '_CONNECTED_ACCOUNT_ID']?.trim() ?? '';
  const missing: string[] = [];
  if (!apiKey || /\s/.test(apiKey)) missing.push('COMPOSIO_API_KEY');
  if (!userId || /[\s,]/.test(userId)) missing.push('COMPOSIO_WORKSPACE_USER_ID');
  if (!/^ac_[a-zA-Z0-9_-]+$/.test(authConfig)) missing.push(prefix + '_AUTH_CONFIG_ID');
  if (pinnedId && !connectionId.test(pinnedId)) missing.push(prefix + '_CONNECTED_ACCOUNT_ID');
  return { missing, config: missing.length ? null : { toolkit, apiKey, userId, authConfig, pinnedId } };
}

// Never log or propagate provider response bodies, headers or URLs. Some contain credentials.
async function request(config: Settings, path: string, body?: ObjectData): Promise<ObjectData> {
  try {
    const response = await fetch(api + path, {
      method: body ? 'POST' : 'GET',
      headers: { 'x-api-key': config.apiKey, Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
      cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(8000),
    });
    if (response.ok) {
      const data: unknown = await response.json();
      if (record(data)) return data;
    }
  } catch {
    // Use one sanitized failure for transport, provider and response-format errors.
  }
  throw new Error('Could not verify Composio. Check the project configuration and retry.');
}

type Lookup = { status: 'connected'; id: string } | { status: 'disconnected' | 'ambiguous' };

async function activeAccount(config: Settings): Promise<Lookup> {
  const query = new URLSearchParams({
    user_ids: config.userId, auth_config_ids: config.authConfig, toolkit_slugs: config.toolkit,
    statuses: 'ACTIVE', limit: '2',
  });
  if (config.pinnedId) query.set('connected_account_ids', config.pinnedId);
  const result = await request(config, '/connected_accounts?' + query);
  if (!Array.isArray(result.items)) throw new Error('Invalid Composio account list.');
  if (result.items.length > 1 || result.next_cursor || Number(result.total_items) > 1) return { status: 'ambiguous' };
  if (!result.items.length) return { status: 'disconnected' };

  const item: unknown = result.items[0];
  if (!record(item) || typeof item.id !== 'string' || !connectionId.test(item.id)
    || (config.pinnedId && item.id !== config.pinnedId) || item.user_id !== config.userId
    || !record(item.toolkit) || item.toolkit.slug !== config.toolkit
    || !record(item.auth_config) || item.auth_config.id !== config.authConfig
    || item.auth_config.auth_scheme !== 'OAUTH2' || item.auth_config.is_disabled === true
    || (record(item.experimental) && item.experimental.account_type === 'SHARED')
    || item.is_disabled === true || item.status !== 'ACTIVE') {
    throw new Error('The Composio connection is not active for this workspace and configuration.');
  }
  return { status: 'connected', id: item.id };
}

export async function getComposioStatus(toolkit: ComposioToolkit): Promise<ComposioStatus> {
  const { config, missing } = settings(toolkit);
  const base = { toolkit, configured: !!config, connected: false, missing };
  if (!config) return { ...base, status: 'needs_setup' };
  try {
    const { status } = await activeAccount(config);
    return { ...base, status, connected: status === 'connected' };
  } catch {
    return { ...base, status: 'unavailable' };
  }
}

export async function createComposioLink(toolkit: ComposioToolkit): Promise<{ redirectUrl: string }> {
  const { config } = settings(toolkit);
  if (!config) throw new Error('Configure Composio before starting authorization.');
  if (config.pinnedId) throw new Error('Review the pinned Composio account before replacing it.');
  const [auth, current] = await Promise.all([
    request(config, '/auth_configs/' + config.authConfig),
    activeAccount(config),
  ]);
  if (current.status !== 'disconnected') throw new Error('Review the existing Composio connection first.');
  if (auth.id !== config.authConfig || auth.status !== 'ENABLED' || auth.auth_scheme !== 'OAUTH2'
    || !record(auth.toolkit) || auth.toolkit.slug !== config.toolkit) {
    throw new Error('Configure an enabled OAuth2 auth config for this toolkit.');
  }
  const link = await request(config, '/connected_accounts/link', {
    auth_config_id: config.authConfig, user_id: config.userId,
  });
  // Only the hosted Composio Connect URL can leave this module. Never forward
  // raw link tokens, provider credentials or an app-supplied callback.
  const redirectUrl = link.redirect_url;
  if (typeof redirectUrl !== 'string' || !/^https:\/\/connect\.composio\.dev\/link\/[a-zA-Z0-9_-]+\/?$/.test(redirectUrl)) {
    throw new Error('Composio did not return a valid hosted authorization link.');
  }
  return { redirectUrl };
}

function notionId(value: unknown) {
  if (typeof value !== 'string' || !/^(?:[a-f\d]{32}|[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12})$/i.test(value)) return null;
  return value.replaceAll('-', '').toLowerCase();
}

type Destination = { config: Settings; accountId: string; pageId: string };

// No external URL, identity, HTTP method or destination can be selected by a browser.
async function notionRequest({ config, accountId }: Destination, path: string, body?: ObjectData) {
  const result = await request(config, '/tools/execute/proxy', {
    connected_account_id: accountId, user_id: config.userId,
    endpoint: 'https://api.notion.com/v1/' + path,
    method: body ? 'PATCH' : 'GET',
    ...(body ? { body } : {}),
    parameters: [{ name: 'Notion-Version', in: 'header', value: '2026-12-01' }],
  });
  return result.status === 200 && record(result.data) ? result.data : null;
}

async function verifiedNotionTarget(): Promise<Destination | null> {
  const { config } = settings('notion');
  if (!config) throw new Error('Configure Composio for Notion first.');
  const pageId = notionId(env.NOTION_PAGE_ID?.trim());
  if (!pageId) throw new Error('Configure NOTION_PAGE_ID with the approved Notion page ID.');
  const account = await activeAccount(config);
  if (account.status !== 'connected') throw new Error('Verify a single active Notion account first.');
  const target = { config, accountId: account.id, pageId };
  const page = await notionRequest(target, 'pages/' + pageId);
  if (!page || page.object !== 'page' || notionId(page.id) !== pageId || page.in_trash === true || page.archived === true) return null;
  return target;
}

export async function verifyComposioNotionPage(): Promise<{ verified: boolean }> {
  return { verified: !!(await verifiedNotionTarget()) };
}

const heading = 'Red Planet workflow status';
const sentinel = heading + ' — Awaiting the first verified website sync.';
function paragraph(block: unknown, pageId: string) {
  if (!record(block) || block.object !== 'block' || block.type !== 'paragraph'
    || block.in_trash === true || block.archived === true || block.has_children === true
    || !record(block.parent) || block.parent.type !== 'page_id' || notionId(block.parent.page_id) !== pageId
    || !record(block.paragraph) || !Array.isArray(block.paragraph.rich_text)) return null;
  const id = notionId(block.id);
  if (!id) return null;
  let text = '';
  for (const fragment of block.paragraph.rich_text) {
    if (!record(fragment) || fragment.type !== 'text' || typeof fragment.plain_text !== 'string' || fragment.href) return null;
    text += fragment.plain_text;
  }
  if (text !== sentinel && text !== heading && !text.startsWith(heading + '\n')) return null;
  return { id, text };
}

// Operate only on the pre-existing status paragraph. A malformed pin, incomplete
// result set, moved block, or ambiguous marker must never fall back to a new write.
async function findStatusParagraph(target: Destination) {
  const pin = env.NOTION_STATUS_BLOCK_ID?.trim();
  if (pin) {
    const id = notionId(pin);
    if (!id) return null;
    const block = paragraph(await notionRequest(target, 'blocks/' + id), target.pageId);
    return block?.id === id ? block : null;
  }
  const list = await notionRequest(target, 'blocks/' + target.pageId + '/children?page_size=100');
  if (!list || list.object !== 'list' || list.has_more !== false || list.next_cursor || !Array.isArray(list.results)) return null;
  const matches = list.results.map(block => paragraph(block, target.pageId)).filter(Boolean);
  return matches.length === 1 ? matches[0] : null;
}

// Call only with an aggregate snapshot generated by the authorized server route.
export async function syncNotionSnapshot(text: string): Promise<{ synced: boolean }> {
  if (typeof text !== 'string' || !text.startsWith(heading + '\n') || !text.slice(heading.length).trim() || text.length > 1500) {
    throw new Error('Invalid workflow status snapshot.');
  }
  const target = await verifiedNotionTarget();
  if (!target) return { synced: false };
  const current = await findStatusParagraph(target);
  if (!current) return { synced: false };
  if (current.text === text) return { synced: true };
  const updated = await notionRequest(target, 'blocks/' + current.id, {
    paragraph: { rich_text: [{ type: 'text', text: { content: text } }] },
  });
  const saved = paragraph(updated, target.pageId);
  return { synced: saved?.id === current.id && saved.text === text };
}

// Use a WhatsApp-specific field to reject Graph IDs belonging to other object
// types. Keep the actual number and account metadata out of the returned result.
export async function verifyComposioWhatsAppNumber(): Promise<{ verified: boolean }> {
  const numberId = env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  if (!numberId || !/^[1-9][0-9]{0,30}$/.test(numberId)) throw new Error('Configure WHATSAPP_PHONE_NUMBER_ID with the business phone number ID.');
  const { config } = settings('whatsapp');
  if (!config) throw new Error('Configure Composio for WhatsApp Business first.');
  const account = await activeAccount(config);
  if (account.status !== 'connected') throw new Error('Verify a single active WhatsApp Business account first.');
  const result = await request(config, '/tools/execute/proxy', {
    connected_account_id: account.id, user_id: config.userId, method: 'GET',
    endpoint: 'https://graph.facebook.com/v27.0/' + numberId,
    parameters: [{ name: 'fields', in: 'query', value: 'id,quality_rating' }],
  });
  return { verified: result.status === 200 && record(result.data) && !result.data.error
    && result.data.id === numberId && typeof result.data.quality_rating === 'string' };
}
