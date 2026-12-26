import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabaseUser';
import { isPublicSupabaseKey } from '@/lib/publicSupabaseKey';
import { AI_UUID as UUID, attachmentValid, normalizedMime, ownedAttachmentPath, metadataMatches } from '@/lib/aiAttachments';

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
  if (!userId || !UUID.test(userId) || !token) return NextResponse.json({ error: 'Sign in before saving an AI attachment.' }, { status: 401 });
  if (!url || !key || !isPublicSupabaseKey(key)) return NextResponse.json({ error: 'AI file storage is not configured.' }, { status: 503 });

  let body: { conversationId?: unknown; objectPath?: unknown; fileName?: unknown; contentType?: unknown; size?: unknown };
  try { body = await request.json() as typeof body; }
  catch { return NextResponse.json({ error: 'A valid JSON request is required.' }, { status: 400 }); }
  const conversationId = typeof body.conversationId === 'string' ? body.conversationId : '';
  const objectPath = typeof body.objectPath === 'string' ? body.objectPath : '';
  const fileName = typeof body.fileName === 'string' ? body.fileName.trim().slice(0, 180) : '';
  const contentType = normalizedMime(body.contentType);
  const size = typeof body.size === 'number' ? body.size : Number.NaN;

  if (!UUID.test(conversationId) || !attachmentValid(fileName,contentType,size)) {
    return NextResponse.json({ error: 'Invalid attachment metadata.' }, { status: 400 });
  }
  if (!ownedAttachmentPath(objectPath,userId,conversationId)) {
    return NextResponse.json({ error: 'Attachment path is outside your private conversation folder.' }, { status: 403 });
  }

  try {
    const infoResponse = await fetch(
      url + '/storage/v1/object/info/' + BUCKET + '/' + encodedPath(objectPath),
      { headers: { apikey: key, Authorization: 'Bearer ' + token }, cache: 'no-store', signal: AbortSignal.timeout(8000) },
    );
    if (!infoResponse.ok) return NextResponse.json({ error: 'The uploaded file was not found in private storage.' }, { status: 400 });
    const info:unknown = await infoResponse.json().catch(() => ({}));
    if (!metadataMatches(info,contentType,size)) {
      return NextResponse.json({ error: 'Uploaded file details do not match the stored object.' }, { status: 400 });
    }

    const response = await fetch(url + '/rest/v1/rp_ai_attachments', {
      method: 'POST',
      headers: {
        apikey: key, Authorization: 'Bearer ' + token,
        'Content-Type': 'application/json', Prefer: 'return=representation',
      },
      body: JSON.stringify({
        conversation_id: conversationId,
        owner_user_id: userId,
        object_path: objectPath,
        original_filename: fileName,
        mime_type: contentType,
        byte_size: size,
        extraction_status: 'stored',
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return NextResponse.json({ error: 'Could not save the attachment record.' }, { status: 503 });
    const rows = await response.json();
    return NextResponse.json({ attachment: rows[0] }, { status: 201, headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ error: 'Could not finalize the private attachment.' }, { status: 503 });
  }
}
