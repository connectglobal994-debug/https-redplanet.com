import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { getAuthenticatedUserId } from '@/lib/supabaseUser';
import { isPublicSupabaseKey } from '@/lib/publicSupabaseKey';
import { AI_UUID as UUID, attachmentValid, normalizedMime, signedUploadUrl } from '@/lib/aiAttachments';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const BUCKET = 'rp-ai-private';
const baseUrl = () => process.env.SUPABASE_URL?.replace(/\/$/, '');
const publicKey = () => process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;
const tokenOf = (request: NextRequest) =>
  request.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1]
  ?? request.cookies.get('rp_access_token')?.value
  ?? null;


function encodedPath(path: string) {
  return path.split('/').map(encodeURIComponent).join('/');
}

export async function POST(request: NextRequest) {
  if(request.headers.get('sec-fetch-site')==='cross-site'||(request.headers.has('origin')&&request.headers.get('origin')!==new URL(request.url).origin))return NextResponse.json({error:'Cross-origin request rejected.'},{status:403});
  const userId = await getAuthenticatedUserId(request);
  const url = baseUrl(), key = publicKey(), token = tokenOf(request);
  if (!userId || !UUID.test(userId) || !token) return NextResponse.json({ error: 'Sign in before attaching a file.' }, { status: 401 });
  if (!url || !key || !isPublicSupabaseKey(key)) return NextResponse.json({ error: 'AI file storage is not configured.' }, { status: 503 });

  let body: { conversationId?: unknown; fileName?: unknown; contentType?: unknown; size?: unknown };
  try { body = await request.json() as typeof body; }
  catch { return NextResponse.json({ error: 'A valid JSON request is required.' }, { status: 400 }); }
  const conversationId = typeof body.conversationId === 'string' ? body.conversationId : '';
  const fileName = typeof body.fileName === 'string' ? body.fileName.trim().slice(0, 180) : '';
  const contentType = normalizedMime(body.contentType);
  const size = typeof body.size === 'number' ? body.size : Number.NaN;
  if(!UUID.test(conversationId)||!attachmentValid(fileName,contentType,size))return NextResponse.json({error:'Unsupported attachment or size. Text: 10 MB, audio: 2 MB, video: 6 MB.'},{status:400});

  try {
    const conversationResponse = await fetch(
      url + '/rest/v1/rp_ai_conversations?id=eq.' + conversationId + '&owner_user_id=eq.' + userId + '&select=id&limit=1',
      { headers: { apikey: key, Authorization: 'Bearer ' + token }, cache: 'no-store', signal: AbortSignal.timeout(8000) },
    );
    const conversations = await conversationResponse.json().catch(() => []);
    if (!conversationResponse.ok || !Array.isArray(conversations) || !conversations[0]) {
      return NextResponse.json({ error: 'Conversation not found in your account.' }, { status: 404 });
    }

    const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-100);
    const objectPath = userId + '/' + conversationId + '/' + randomUUID() + '-' + safeName;
    const signResponse = await fetch(
      url + '/storage/v1/object/upload/sign/' + BUCKET + '/' + encodedPath(objectPath),
      {
        method: 'POST',
        headers: { apikey: key, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
        cache: 'no-store',
        signal: AbortSignal.timeout(10000),
      },
    );
    const signed = await signResponse.json().catch(() => ({})) as { url?: unknown; token?: unknown };
    const signedUrl=signedUploadUrl(url,objectPath,signed);
    if(!signResponse.ok||!signedUrl)return NextResponse.json({error:'Could not prepare a private AI upload.'},{status:502});
    return NextResponse.json({
      objectPath, uploadUrl: signedUrl, contentType, size,
      expiresInSeconds: 7200,
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ error: 'AI file storage could not be reached.' }, { status: 502 });
  }
}
