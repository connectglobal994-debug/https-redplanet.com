import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabaseUser';
import { supabaseUserRest } from '@/lib/supabaseUserRest';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const categories = new Set(['preference','project_context','learning_goal','working_style','general_fact']);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isSensitiveContent(value: string): boolean {
  return /(?:password|passcode|api[\s_-]?key|secret|access token|refresh token|private key|seed phrase|recovery phrase|credit card number|cvv|passport number|national id number|medical diagnosis|medication list|sexual orientation|religious affiliation|political affiliation|bank account number)/i.test(value);
}

function memoryKey(value: string): string {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 100);
}

export async function GET(request: NextRequest) {
  const userId = await getAuthenticatedUserId(request);
  if (!userId) return NextResponse.json({ error: 'Sign in to access your personal AI memory.' }, { status: 401 });
  try {
    const items = await supabaseUserRest<Array<Record<string, unknown>>>(
      request,
      'rp_ai_user_memory?owner_user_id=eq.' + userId
        + '&select=id,memory_key,memory_category,label,content,use_in_ai_context,status,consent_recorded_at,created_at,updated_at'
        + '&order=updated_at.desc&limit=100',
    );
    return NextResponse.json({ items }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('AI memory read failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ error: 'Personal AI memory is not available. Apply the AI workspace database migration first.' }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  const userId = await getAuthenticatedUserId(request);
  if (!userId) return NextResponse.json({ error: 'Sign in before saving personal AI memory.' }, { status: 401 });

  let body: Record<string, unknown>;
  try { body = await request.json() as Record<string, unknown>; }
  catch { return NextResponse.json({ error: 'A valid JSON body is required.' }, { status: 400 }); }

  const label = typeof body.label === 'string' ? body.label.trim().slice(0, 120) : '';
  const content = typeof body.content === 'string' ? body.content.trim().slice(0, 2000) : '';
  const category = typeof body.category === 'string' ? body.category : '';
  const suppliedKey = typeof body.memoryKey === 'string' ? body.memoryKey : label;
  const key = memoryKey(suppliedKey);
  const useInAIContext = body.useInAIContext === true;

  if (body.consentConfirmed !== true) {
    return NextResponse.json({ error: 'Confirm that you want RED PLANET to store this memory in your private account.' }, { status: 400 });
  }
  if (!categories.has(category) || label.length < 2 || content.length < 3 || !key) {
    return NextResponse.json({ error: 'Provide a label, content and a supported non-sensitive memory category.' }, { status: 400 });
  }
  if (isSensitiveContent(label + ' ' + content)) {
    return NextResponse.json({ error: 'Do not store passwords, credentials, financial identifiers or sensitive personal information in AI memory.' }, { status: 400 });
  }

  try {
    const rows = await supabaseUserRest<Array<Record<string, unknown>>>(
      request,
      'rp_ai_user_memory?on_conflict=owner_user_id,memory_key',
      {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
        body: JSON.stringify({
          owner_user_id: userId,
          memory_key: key,
          memory_category: category,
          label,
          content,
          consent_confirmed: true,
          consent_recorded_at: new Date().toISOString(),
          use_in_ai_context: useInAIContext,
          status: 'active',
          updated_at: new Date().toISOString(),
        }),
      },
    );
    return NextResponse.json({ ok: true, memory: rows[0] }, { status: 201, headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('AI memory save failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ error: 'Could not save this memory. Check the AI workspace migration and try again.' }, { status: 503 });
  }
}
