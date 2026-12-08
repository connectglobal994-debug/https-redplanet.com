import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabaseUser';
import { supabaseUserRest } from '@/lib/supabaseUserRest';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(request: NextRequest) {
  const userId = await getAuthenticatedUserId(request);
  if (!userId) return NextResponse.json({ error: 'Sign in to view pinned conversations.' }, { status: 401 });
  try {
    const pins = await supabaseUserRest<Array<Record<string, unknown>>>(
      request,
      'rp_ai_conversation_pins?owner_user_id=eq.' + userId
        + '&select=id,conversation_id,label,created_at&order=created_at.desc&limit=100',
    );
    return NextResponse.json({ pins }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('AI pin list failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ error: 'Pinned conversations are not available. Apply the AI workspace migration first.' }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  const userId = await getAuthenticatedUserId(request);
  if (!userId) return NextResponse.json({ error: 'Sign in before pinning a conversation.' }, { status: 401 });
  let body: { conversationId?: unknown; label?: unknown };
  try { body = await request.json() as typeof body; }
  catch { return NextResponse.json({ error: 'A valid JSON body is required.' }, { status: 400 }); }
  const conversationId = typeof body.conversationId === 'string' ? body.conversationId : '';
  const label = typeof body.label === 'string' ? body.label.trim().slice(0, 120) : null;
  if (!UUID.test(conversationId)) return NextResponse.json({ error: 'Invalid conversation identifier.' }, { status: 400 });

  try {
    const conversations = await supabaseUserRest<Array<{ id: string }>>(
      request,
      'rp_ai_conversations?id=eq.' + conversationId + '&owner_user_id=eq.' + userId + '&select=id&limit=1',
    );
    if (!conversations[0]) return NextResponse.json({ error: 'Conversation not found in your account.' }, { status: 404 });
    const rows = await supabaseUserRest<Array<Record<string, unknown>>>(
      request,
      'rp_ai_conversation_pins?on_conflict=owner_user_id,conversation_id',
      {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
        body: JSON.stringify({
          owner_user_id: userId,
          conversation_id: conversationId,
          label,
        }),
      },
    );
    return NextResponse.json({ ok: true, pin: rows[0] }, { status: 201, headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('AI conversation pin failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ error: 'Could not pin this conversation.' }, { status: 503 });
  }
}

export async function DELETE(request: NextRequest) {
  const userId = await getAuthenticatedUserId(request);
  if (!userId) return NextResponse.json({ error: 'Sign in before removing a pin.' }, { status: 401 });
  const id = request.nextUrl.searchParams.get('id') || '';
  if (!UUID.test(id)) return NextResponse.json({ error: 'Invalid pin identifier.' }, { status: 400 });
  try {
    await supabaseUserRest(
      request,
      'rp_ai_conversation_pins?id=eq.' + id + '&owner_user_id=eq.' + userId,
      { method: 'DELETE', headers: { Prefer: 'return=minimal' } },
    );
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('AI conversation unpin failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ error: 'Could not remove this pin.' }, { status: 503 });
  }
}
