// Presence checks are not connectivity tests. Only reviewed, individually tested
// workflows may enter the existing atomic approval/dispatch path.
const WORKFLOWS = {
  daily_news_digest: 'n8n',
  instagram_approved_publish: 'meta_graph_api',
  instagram_content_drafts: 'meta_graph_api',
  knowledge_catalog_refresh: 'supabase_ai_knowledge',
  music_upload_alert: 'n8n_telegram',
  performance_signals: 'official_analytics_apis',
  platform_health_monitor: 'vercel_supabase',
  trading_risk_monitor: 'red_planet_trading_api',
  whatsapp_inquiry_triage: 'whatsapp_cloud_api',
} as const;
type Environment = Readonly<Record<string, string | undefined>>;
export function automationReleaseEnabled(env: Environment): boolean {
  return env.RP_AUTOMATION_EXECUTION_ENABLED === 'true';
}
export function workflowReadiness(key: string, integration: string, env: Environment, transport: boolean, storage: boolean) {
  const missing: string[] = [];
  const has = (name: string) => Boolean(env[name]?.trim());
  const require = (...names: string[]) => { for (const name of names) if (!has(name)) missing.push(name); };
  const any = (label: string, ...names: string[]) => { if (!names.some(has)) missing.push(label); };
  if (!automationReleaseEnabled(env)) missing.push('Owner release switch is paused');
  if (!transport) missing.push('Valid HTTPS n8n transport and signing secret');
  if (!storage) missing.push('Verified server storage configuration');
  if (!Object.hasOwn(WORKFLOWS, key) || WORKFLOWS[key as keyof typeof WORKFLOWS] !== integration) {
    missing.push('Unknown workflow or mismatched integration');
  }
  if (!(env.N8N_APPROVED_WORKFLOW_KEYS || '').split(',').map(x => x.trim()).includes(key) || !key) {
    missing.push('Individual workflow implementation and acceptance approval');
  }
  const model = () => any('Model provider configuration', 'OPENAI_API_KEY','ANTHROPIC_API_KEY','GEMINI_API_KEY');
  switch (integration) {
    case 'n8n': case 'supabase_ai_knowledge': model(); break;
    case 'meta_graph_api': require('META_ACCESS_TOKEN','META_APP_SECRET','INSTAGRAM_BUSINESS_ACCOUNT_ID'); break;
    case 'n8n_telegram': require('TELEGRAM_BOT_TOKEN','TELEGRAM_CHAT_ID'); break;
    case 'official_analytics_apis':
      require('META_ACCESS_TOKEN','INSTAGRAM_BUSINESS_ACCOUNT_ID','GOOGLE_ANALYTICS_PROPERTY_ID','SPOTIFY_CLIENT_ID','SPOTIFY_CLIENT_SECRET');
      require('GOOGLE_SERVICE_ACCOUNT_JSON');
      break;
    case 'vercel_supabase': require('VERCEL_API_TOKEN'); break;
    case 'red_planet_trading_api':
      require('RP_TRADING_API_URL','RP_TRADING_API_SECRET');
      if (env.RP_TRADING_MONITOR_MODE !== 'demo_read_only') missing.push('Explicit demo read-only trading monitor');
      break;
    case 'whatsapp_cloud_api':
      require('WHATSAPP_PHONE_NUMBER_ID','WHATSAPP_VERIFY_TOKEN','WHATSAPP_APP_SECRET','WHATSAPP_REVIEWER_USER_ID',
        'COMPOSIO_API_KEY','COMPOSIO_WORKSPACE_USER_ID','COMPOSIO_WHATSAPP_AUTH_CONFIG_ID');
      if(env.RP_WHATSAPP_INBOUND_ENABLED!=='true')missing.push('WhatsApp inbox is paused');
      break;
    default: missing.push('No integration readiness policy'); break;
  }
  return { ready: missing.length === 0, missing };
}

// The caller must still enforce workflow-specific schemas. This prevents common
// credential fields, oversized payloads, and malformed input from crossing the
// signed automation boundary. User content remains untrusted data.
export function safeAutomationPayload(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  let serialized: string;
  try { serialized = JSON.stringify(value); } catch { return false; }
  if (!serialized || serialized.length > 16000) return false;
  function inspect(item: unknown, depth: number): boolean {
    if (depth > 8) return false;
    if (typeof item === 'string') return !/(?:-----BEGIN (?:[A-Z ]+ )?PRIVATE KEY-----|(?:sb_secret_|sk-(?:proj-)?)[A-Za-z0-9_-]{12,})/.test(item);
    if (!item || typeof item !== 'object') return true;
    return Object.entries(item).every(([key, child]) => {
      const normalized = key.replace(/[^a-z0-9]/gi, '').toLowerCase();
      return !/(password|passphrase|apikey|accesstoken|refreshtoken|clientsecret|sharedsecret|privatekey|authorization|service(role)?key|credential|bottoken)/.test(normalized) && inspect(child, depth + 1);
    });
  }
  return inspect(value, 0);
}

// Reject cross-site browser mutations. Server-to-server callbacks have a separate HMAC endpoint.
export function automationSameOrigin(request: {headers:Headers;url:string}):boolean {
  return request.headers.get('sec-fetch-site')!=='cross-site' && request.headers.get('origin')===new URL(request.url).origin;
}
// Live run requests accept only the fixed dashboard envelope. Workflow-specific
// values must be reviewed and supplied by authorized configuration, not clients.
export function safeAutomationRunRequest(value: unknown): boolean {
  if(!safeAutomationPayload(value))return false;
  return Object.keys(value).length===1 && Object.hasOwn(value,'source') && value.source==='red-planet-automations-dashboard';
}
