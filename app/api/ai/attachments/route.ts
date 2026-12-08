import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabaseUser';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const BUCKET = 'rp-ai-private';
const baseUrl = () => process.env.SUPABASE_URL?.replace(/\/$/, '');
const publicKey = () => process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;
const tokenOf = (request: NextRequest) =>
  request.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1]
  ?? request.cookies.get('rp_access_token')?.value
  ?? null;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ALLOWED: Record<string, string[]> = {
  'text/plain': ['txt'],
  'text/markdown': ['md','markdown'],
  'text/csv': ['csv'],
  'application/json': ['json'],
  'application/pdf': ['pdf'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['docx'],
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': ['pptx'],
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['xlsx'],
  'text/html': ['html','htm'],
  'application/xml': ['xml'],
  'text/xml': ['xml'],
  'application/rtf': ['rtf'],
  'text/rtf': ['rtf'],
  'image/jpeg': ['jpg','jpeg'],
  'image/png': ['png'],
  'image/webp': ['webp'],
  'image/gif': ['gif'],
};

function encodedPath(path: string) {
  return path.split('/').map(encodeURIComponent).join('/');
}

export async function POST(request: NextRequest) {
  const userId = await getAuthenticatedUserId(request);
  const url = baseUrl(), key = publicKey(), token = tokenOf(request);
  if (!userId || !token) return NextResponse.json({ error: 'Sign in before saving an AI attachment.' }, { status: 401 });
  if (!url || !key) return NextResponse.json({ error: 'AI file storage is not configured.' }, { status: 503 });

  let body: { conversationId?: unknown; objectPath?: unknown; fileName?: unknown; contentType?: unknown; size?: unknown };
  try { body = await request.json() as typeof body; }
  catch { return NextResponse.json({ error: 'A valid JSON request is required.' }, { status: 400 }); }
  const conversationId = typeof body.conversationId === 'string' ? body.conversationId : '';
  const objectPath = typeof body.objectPath === 'string' ? body.objectPath : '';
  const fileName = typeof body.fileName === 'string' ? body.fileName.trim().slice(0, 180) : '';
  const contentType = typeof body.contentType === 'string' ? body.contentType : '';
  const size = typeof body.size === 'number' ? body.size : Number.NaN;

  const extension = fileName.includes('.') ? fileName.split('.').pop()!.toLowerCase() : '';
  if (!UUID.test(conversationId) || !fileName || !ALLOWED[contentType]?.includes(extension)) {
    return NextResponse.json({ error: 'Unsupported attachment format.' }, { status: 400 });
  }
  const maxBytes = contentType.startsWith('image/') ? 5 * 1024 * 1024 : 10 * 1024 * 1024;
  if (!Number.isFinite(size) || size <= 0 || size > maxBytes) {
    return NextResponse.json({ error: contentType.startsWith('image/') ? 'Images must be 5 MB or smaller.' : 'Documents must be 10 MB or smaller.' }, { status: 413 });
  }
  if (!objectPath.startsWith(userId + '/' + conversationId + '/')) {
    return NextResponse.json({ error: 'Attachment path is outside your private conversation folder.' }, { status: 403 });
  }

  try {
    const infoResponse = await fetch(
      url + '/storage/v1/object/info/' + BUCKET + '/' + encodedPath(objectPath),
      { headers: { apikey: key, Authorization: 'Bearer ' + token }, cache: 'no-store', signal: AbortSignal.timeout(8000) },
    );
    if (!infoResponse.ok) return NextResponse.json({ error: 'The uploaded file was not found in private storage.' }, { status: 400 });
    const info = await infoResponse.json().catch(() => ({})) as { size?: number; mimetype?: string };
    if (Number(info.size || 0) !== size || (info.mimetype && info.mimetype !== contentType)) {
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
