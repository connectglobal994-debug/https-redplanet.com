import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabaseUser';
import { supabaseUserRest } from '@/lib/supabaseUserRest';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const TYPES = new Set(['chart','table','note','document','code','dataset']);

export async function GET(request: NextRequest) {
  const userId = await getAuthenticatedUserId(request);
  if (!userId) return NextResponse.json({ error: 'Sign in to view saved AI artifacts.' }, { status: 401 });
  try {
    const items = await supabaseUserRest<Array<Record<string, unknown>>>(
      request,
      'rp_ai_artifacts?owner_user_id=eq.' + userId
        + '&select=id,conversation_id,artifact_type,title,payload,created_at,updated_at'
        + '&order=updated_at.desc&limit=100',
    );
    return NextResponse.json({ items }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('AI artifact list failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ error: 'Saved AI artifacts are not available. Apply the AI workspace migration first.' }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  const userId = await getAuthenticatedUserId(request);
  if (!userId) return NextResponse.json({ error: 'Sign in before saving an AI artifact.' }, { status: 401 });
  let body: { conversationId?: unknown; artifactType?: unknown; title?: unknown; payload?: unknown };
  try { body = await request.json() as typeof body; }
  catch { return NextResponse.json({ error: 'A valid JSON body is required.' }, { status: 400 }); }

  const type = typeof body.artifactType === 'string' ? body.artifactType : '';
  const title = typeof body.title === 'string' ? body.title.trim().slice(0, 180) : '';
  const conversationId = typeof body.conversationId === 'string' ? body.conversationId : null;
  const payload = body.payload;
  if (!TYPES.has(type) || title.length < 2 || !payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return NextResponse.json({ error: 'Provide a supported artifact type, title and structured payload.' }, { status: 400 });
  }
  if (conversationId && !UUID.test(conversationId)) return NextResponse.json({ error: 'Invalid conversation identifier.' }, { status: 400 });
  const serialized = JSON.stringify(payload);
  if (serialized.length > 100000) return NextResponse.json({ error: 'Artifact payloads are limited to 100 KB.' }, { status: 413 });

  try {
    if (conversationId) {
      const conversations = await supabaseUserRest<Array<{ id: string }>>(
        request,
        'rp_ai_conversations?id=eq.' + conversationId + '&owner_user_id=eq.' + userId + '&select=id&limit=1',
      );
      if (!conversations[0]) return NextResponse.json({ error: 'Conversation not found in your account.' }, { status: 404 });
    }
    const rows = await supabaseUserRest<Array<Record<string, unknown>>>(
      request,
      'rp_ai_artifacts',
      {
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({
          owner_user_id: userId,
          conversation_id: conversationId,
          artifact_type: type,
          title,
          payload,
        }),
      },
    );
    return NextResponse.json({ ok: true, artifact: rows[0] }, { status: 201 });
  } catch (error) {
    console.error('AI artifact save failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ error: 'Could not save this AI artifact.' }, { status: 503 });
  }
}

export async function DELETE(request: NextRequest) {
  const userId = await getAuthenticatedUserId(request);
  if (!userId) return NextResponse.json({ error: 'Sign in to delete an AI artifact.' }, { status: 401 });
  const id = request.nextUrl.searchParams.get('id') || '';
  if (!UUID.test(id)) return NextResponse.json({ error: 'Invalid artifact identifier.' }, { status: 400 });
  try {
    await supabaseUserRest(request, 'rp_ai_artifacts?id=eq.' + id + '&owner_user_id=eq.' + userId, {
      method: 'DELETE',
      headers: { Prefer: 'return=minimal' },
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('AI artifact delete failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ error: 'Could not delete this AI artifact.' }, { status: 503 });
  }
}
