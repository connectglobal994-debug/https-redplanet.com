import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabaseUser';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const baseUrl = () => process.env.SUPABASE_URL?.replace(/\/$/, '');
const publicKey = () => process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;
const tokenOf = (request: NextRequest) =>
  request.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1]
  ?? request.cookies.get('rp_access_token')?.value
  ?? null;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ conversationId: string }> },
) {
  const userId = await getAuthenticatedUserId(request);
  const url = baseUrl(), key = publicKey(), token = tokenOf(request);
  if (!userId || !token) return NextResponse.json({ error: 'Sign in to load chat history.' }, { status: 401 });
  if (!url || !key) return NextResponse.json({ error: 'AI conversation storage is not configured.' }, { status: 503 });
  const { conversationId } = await context.params;
  if (!UUID.test(conversationId)) return NextResponse.json({ error: 'Invalid conversation identifier.' }, { status: 400 });

  try {
    const ownership=await fetch(url+'/rest/v1/rp_ai_conversations?id=eq.'+conversationId+'&owner_user_id=eq.'+userId+'&select=id&limit=1',{headers:{apikey:key,Authorization:'Bearer '+token},cache:'no-store',signal:AbortSignal.timeout(8000)});
    if(!ownership.ok)return NextResponse.json({error:'Conversation storage unavailable.'},{status:503,headers:{'Cache-Control':'private, no-store'}});
    const owned=await ownership.json();
    if(!Array.isArray(owned)||!owned.length)return NextResponse.json({error:'Conversation not found.'},{status:404,headers:{'Cache-Control':'private, no-store'}});
    const response = await fetch(
      url + '/rest/v1/rp_ai_messages?conversation_id=eq.' + conversationId + '&owner_user_id=eq.' + userId + '&select=id,role,content,provider,metadata,created_at&order=created_at.desc,id.desc&limit=100',
      { headers: { apikey: key, Authorization: 'Bearer ' + token }, cache: 'no-store', signal: AbortSignal.timeout(8000) },
    );
    if (!response.ok) return NextResponse.json({ error: 'Could not load saved chat messages.' }, { status: 503 });
    return NextResponse.json({ messages: (await response.json()).reverse() }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return NextResponse.json({ error: 'AI message storage is temporarily unavailable.' }, { status: 503 });
  }
}
