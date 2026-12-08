import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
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
  if (!userId || !token) return NextResponse.json({ error: 'Sign in before attaching a file.' }, { status: 401 });
  if (!url || !key) return NextResponse.json({ error: 'AI file storage is not configured.' }, { status: 503 });

  let body: { conversationId?: unknown; fileName?: unknown; contentType?: unknown; size?: unknown };
  try { body = await request.json() as typeof body; }
  catch { return NextResponse.json({ error: 'A valid JSON request is required.' }, { status: 400 }); }
  const conversationId = typeof body.conversationId === 'string' ? body.conversationId : '';
  const fileName = typeof body.fileName === 'string' ? body.fileName.trim().slice(0, 180) : '';
  const contentType = typeof body.contentType === 'string' ? body.contentType.toLowerCase().trim() : '';
  const size = typeof body.size === 'number' ? body.size : Number.NaN;
  const extension = fileName.includes('.') ? fileName.split('.').pop()!.toLowerCase() : '';
  if (!UUID.test(conversationId) || !fileName || !ALLOWED[contentType]?.includes(extension)) {
    return NextResponse.json({ error: 'Attach a supported text file, CSV, JSON, PDF, Word, PowerPoint, Excel or JPG, PNG, WEBP or GIF image.' }, { status: 400 });
  }
  const maxBytes = contentType.startsWith('image/') ? 5 * 1024 * 1024 : 10 * 1024 * 1024;
  if (!Number.isFinite(size) || size <= 0 || size > maxBytes) {
    return NextResponse.json({ error: contentType.startsWith('image/') ? 'Images must be between 1 byte and 5 MB.' : 'Documents must be between 1 byte and 10 MB.' }, { status: 413 });
  }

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
    if (!signResponse.ok || typeof signed.url !== 'string' || typeof signed.token !== 'string') {
      return NextResponse.json({ error: 'Could not prepare a private AI upload.' }, { status: 502 });
    }
    const signedUrl = new URL(signed.url, url);
    signedUrl.searchParams.set('token', signed.token);
    return NextResponse.json({
      objectPath, uploadUrl: signedUrl.toString(), contentType, size,
      expiresInSeconds: 7200,
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ error: 'AI file storage could not be reached.' }, { status: 502 });
  }
}
