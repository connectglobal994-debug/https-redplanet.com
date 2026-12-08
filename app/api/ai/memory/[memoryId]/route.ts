import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabaseUser';
import { supabaseUserRest } from '@/lib/supabaseUserRest';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const sensitive = /(?:password|passcode|api[\s_-]?key|secret|access token|refresh token|private key|seed phrase|recovery phrase|credit card number|cvv|passport number|national id number|medical diagnosis|medication list|sexual orientation|religious affiliation|political affiliation|bank account number)/i;

export async function PATCH(request: NextRequest, context: { params: Promise<{ memoryId: string }> }) {
  const userId = await getAuthenticatedUserId(request);
  if (!userId) return NextResponse.json({ error: 'Sign in to edit personal AI memory.' }, { status: 401 });
  const { memoryId } = await context.params;
  if (!UUID.test(memoryId)) return NextResponse.json({ error: 'Invalid memory identifier.' }, { status: 400 });

  let body: Record<string, unknown>;
  try { body = await request.json() as Record<string, unknown>; }
  catch { return NextResponse.json({ error: 'A valid JSON body is required.' }, { status: 400 }); }

  if (body.consentConfirmed !== true) return NextResponse.json({ error: 'Confirm the updated memory before saving it.' }, { status: 400 });
  const label = typeof body.label === 'string' ? body.label.trim().slice(0, 120) : '';
  const content = typeof body.content === 'string' ? body.content.trim().slice(0, 2000) : '';
  const useInAIContext = body.useInAIContext === true;
  if (label.length < 2 || content.length < 3 || sensitive.test(label + ' ' + content)) {
    return NextResponse.json({ error: 'Provide a valid non-sensitive memory label and content.' }, { status: 400 });
  }
  try {
    const rows = await supabaseUserRest<Array<Record<string, unknown>>>(
      request,
      'rp_ai_user_memory?id=eq.' + memoryId + '&owner_user_id=eq.' + userId,
      {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({
          label,
          content,
          use_in_ai_context: useInAIContext,
          consent_confirmed: true,
          consent_recorded_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }),
      },
    );
    if (!rows[0]) return NextResponse.json({ error: 'Memory not found.' }, { status: 404 });
    return NextResponse.json({ ok: true, memory: rows[0] }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('AI memory update failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ error: 'Could not update this memory.' }, { status: 503 });
  }
}

export async function DELETE(request: NextRequest, context: { params: Promise<{ memoryId: string }> }) {
  const userId = await getAuthenticatedUserId(request);
  if (!userId) return NextResponse.json({ error: 'Sign in to delete personal AI memory.' }, { status: 401 });
  const { memoryId } = await context.params;
  if (!UUID.test(memoryId)) return NextResponse.json({ error: 'Invalid memory identifier.' }, { status: 400 });
  try {
    await supabaseUserRest(
      request,
      'rp_ai_user_memory?id=eq.' + memoryId + '&owner_user_id=eq.' + userId,
      { method: 'DELETE', headers: { Prefer: 'return=minimal' } },
    );
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('AI memory delete failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ error: 'Could not delete this memory.' }, { status: 503 });
  }
}
