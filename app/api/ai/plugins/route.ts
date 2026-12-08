import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabaseUser';
import { supabaseUserRest } from '@/lib/supabaseUserRest';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const userId = await getAuthenticatedUserId(request);
  if (!userId) return NextResponse.json({ error: 'Sign in to view AI plugins.' }, { status: 401 });
  try {
    const [plugins, connections] = await Promise.all([
      supabaseUserRest<Array<Record<string, unknown>>>(
        request,
        'rp_ai_plugins?select=plugin_key,display_name,category,description,connection_type,risk_tier,permission_scopes,enabled,availability&order=category.asc,display_name.asc',
      ),
      supabaseUserRest<Array<{ plugin_key: string; connection_status: string; granted_scopes: string[]; updated_at: string }>>(
        request,
        'rp_ai_plugin_connections?owner_user_id=eq.' + userId
          + '&select=plugin_key,connection_status,granted_scopes,updated_at',
      ),
    ]);
    const states = new Map(connections.map((connection) => [connection.plugin_key, connection]));
    const items = plugins.map((plugin) => {
      const connection = states.get(String(plugin.plugin_key));
      return {
        ...plugin,
        connection: connection ? {
          status: connection.connection_status,
          grantedScopes: connection.granted_scopes,
          updatedAt: connection.updated_at,
        } : { status: 'not_connected', grantedScopes: [], updatedAt: null },
      };
    });
    return NextResponse.json({ plugins: items }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('AI plugin catalogue read failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ error: 'AI plugins are not available. Apply the AI workspace migration first.' }, { status: 503 });
  }
}
