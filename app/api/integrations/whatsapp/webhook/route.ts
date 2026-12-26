import { workflowReadiness } from '@/lib/automationReleasePolicy';
import { isN8nConfigured } from '@/lib/n8n';
import { hasSupabaseAdminConfig, supabaseAdmin } from '@/lib/supabaseAdmin';
import { receiveWhatsApp, whatsAppChallenge } from '@/lib/whatsappInbound';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function GET(request: Request) {
  return whatsAppChallenge(request.url);
}

export async function POST(request: Request) {
  const { ready } = workflowReadiness('whatsapp_inquiry_triage', 'whatsapp_cloud_api',
    process.env, isN8nConfigured(), hasSupabaseAdminConfig());
  return receiveWhatsApp(request, supabaseAdmin, ready);
}
