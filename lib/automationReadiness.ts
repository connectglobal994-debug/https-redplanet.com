import { isN8nConfigured } from '@/lib/n8n';

export type WorkflowReadiness = {
  ready: boolean;
  missing: string[];
  reason: string;
};

const AI_PROVIDER_KEYS = ['OPENAI_API_KEY', 'ANTHROPIC_API_KEY', 'GEMINI_API_KEY'] as const;
const SUPABASE_ADMIN_KEYS = ['SUPABASE_SECRET_KEY', 'SUPABASE_SERVICE_ROLE_KEY'] as const;

function hasValue(name: string): boolean {
  return Boolean(process.env[name]?.trim());
}

function hasAny(names: readonly string[]): boolean {
  return names.some(hasValue);
}

function addMissingAny(missing: string[], label: string, names: readonly string[]) {
  if (!hasAny(names)) missing.push(label + ': ' + names.join(' or '));
}

function addMissing(missing: string[], names: readonly string[]) {
  for (const name of names) if (!hasValue(name)) missing.push(name);
}

/**
 * Readiness is evaluated on the server using presence-only checks.
 * Never return credential values to the client. n8n is the transport for this
 * pilot; provider credentials remain isolated server-side in Vercel.
 */
export function getWorkflowReadiness(integrationKey: string, workflowKey?: string): WorkflowReadiness {
  const missing: string[] = [];

  if (!isN8nConfigured()) {
    addMissing(missing, ['N8N_WEBHOOK_URL', 'N8N_SHARED_SECRET']);
  }

  // The shared heartbeat endpoint is transport-only. A business workflow must be
  // individually allow-listed only after its n8n implementation and tests exist.
  const approvedWorkflowKeys = (process.env.N8N_APPROVED_WORKFLOW_KEYS || '')
    .split(',')
    .map((key) => key.trim())
    .filter(Boolean);
  if (!workflowKey || !approvedWorkflowKeys.includes(workflowKey)) {
    missing.push(
      workflowKey
        ? 'Operational n8n workflow approval: add ' + workflowKey + ' to N8N_APPROVED_WORKFLOW_KEYS only after its workflow is implemented and tested'
        : 'N8N_APPROVED_WORKFLOW_KEYS (workflow-specific implementation approval)',
    );
  }

  switch (integrationKey) {
    case 'official_analytics_apis':
      addMissing(missing, [
        'META_ACCESS_TOKEN',
        'INSTAGRAM_BUSINESS_ACCOUNT_ID',
        'GOOGLE_ANALYTICS_PROPERTY_ID',
      ]);
      addMissingAny(missing, 'Google Analytics service identity', [
        'GOOGLE_SERVICE_ACCOUNT_JSON',
        'GOOGLE_SERVICE_ACCOUNT_EMAIL',
      ]);
      addMissing(missing, ['SPOTIFY_CLIENT_ID', 'SPOTIFY_CLIENT_SECRET']);
      break;

    case 'whatsapp_cloud_api':
      addMissing(missing, [
        'WHATSAPP_ACCESS_TOKEN',
        'WHATSAPP_PHONE_NUMBER_ID',
        'WHATSAPP_VERIFY_TOKEN',
        'WHATSAPP_APP_SECRET',
      ]);
      break;

    case 'supabase_ai_knowledge':
      addMissingAny(missing, 'Supabase server key', SUPABASE_ADMIN_KEYS);
      addMissingAny(missing, 'AI model provider key', AI_PROVIDER_KEYS);
      break;

    case 'n8n':
      addMissingAny(missing, 'AI model provider key', AI_PROVIDER_KEYS);
      break;

    case 'n8n_telegram':
      addMissing(missing, ['TELEGRAM_BOT_TOKEN', 'TELEGRAM_CHAT_ID']);
      break;

    case 'vercel_supabase':
      addMissing(missing, ['VERCEL_API_TOKEN']);
      addMissingAny(missing, 'Supabase server key', SUPABASE_ADMIN_KEYS);
      break;

    case 'meta_graph_api':
      addMissing(missing, [
        'META_ACCESS_TOKEN',
        'META_APP_SECRET',
        'INSTAGRAM_BUSINESS_ACCOUNT_ID',
      ]);
      break;

    case 'red_planet_trading_api':
      addMissing(missing, ['RP_TRADING_API_URL', 'RP_TRADING_API_SECRET']);
      break;

    default:
      missing.push('No readiness policy is registered for integration: ' + integrationKey);
      break;
  }

  const uniqueMissing = [...new Set(missing)];
  return {
    ready: uniqueMissing.length === 0,
    missing: uniqueMissing,
    reason: uniqueMissing.length === 0 ? 'All required connections are present.' : 'Missing: ' + uniqueMissing.join(', '),
  };
}
